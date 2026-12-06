import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, Map as MapIcon, Maximize2, Route } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { mapCoverageFor, parseMapPoint, parseOsrmGeometry, pointAlong, type LatLng } from '../app/mapModel';
import 'leaflet/dist/leaflet.css';

export interface MapPoint {
  lat: number;
  lng: number;
  label: string;
}

type LeafletModule = typeof import('leaflet');

// Successful OSRM geometries only: failures are never cached so a later
// visit or retry can recover when the routing service is back.
const routeCache = new Map<string, Array<[number, number]>>();

// Build-time tile configuration (documented in .env.example). Defaults are the
// compliant low-volume OpenStreetMap standard tiles with full attribution.
const TILE_URL = import.meta.env.VITE_MAP_TILES_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = import.meta.env.VITE_MAP_TILES_ATTRIBUTION
  || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OSRM_TIMEOUT_MS = 8000;

async function fetchRoadRoute(origin: LatLng, dest: LatLng, signal: AbortSignal): Promise<{ coords: Array<[number, number]>; road: boolean }> {
  const key = `${origin.lat},${origin.lng}->${dest.lat},${dest.lng}`;
  const cached = routeCache.get(key);
  if (cached) return { coords: cached, road: true };
  const fallback = { coords: [[origin.lat, origin.lng], [dest.lat, dest.lng]] as Array<[number, number]>, road: false };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
  const onAbort = (): void => controller.abort();
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`route ${res.status}`);
    const coords = parseOsrmGeometry(await res.json());
    if (!coords) throw new Error('no geometry');
    routeCache.set(key, coords);
    return { coords, road: true };
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

function dotIcon(color: string, glyph: string): string {
  return `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${color};color:#fff;font-weight:800;font-size:14px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${glyph}</div>`;
}

/**
 * Real geographic tracking map (OpenStreetMap tiles). Restaurant/destination
 * markers and optional OSRM road geometry are real; the courier marker and
 * its progress along the route are an explicitly labelled simulation driven
 * deterministically by the order status fraction.
 *
 * Failure states are independent: a missing point, a routing outage or a
 * tile outage degrades only its own layer, never the whole map.
 */
export function DeliveryMap({ origin, destination, frac, failed, courierLabel }: {
  origin: MapPoint | null;
  destination: MapPoint | null;
  frac: number;
  failed: boolean;
  courierLabel: string;
}) {
  const { t } = useTranslation();
  // Defensive parse: malformed API payloads degrade to a missing point,
  // never to a marker at NaN or a crashed map.
  const parsedOrigin = parseMapPoint(origin);
  const parsedDest = parseMapPoint(destination);
  const o = parsedOrigin && origin ? { ...parsedOrigin, label: origin.label } : null;
  const d = parsedDest && destination ? { ...parsedDest, label: destination.label } : null;
  const coverage = mapCoverageFor(parsedOrigin, parsedDest);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileRef = useRef<import('leaflet').TileLayer | null>(null);
  const layersRef = useRef<import('leaflet').Layer[]>([]);
  const fittedRef = useRef<string>('');
  const [L, setL] = useState<LeafletModule | null>(null);
  const [leafletFailed, setLeafletFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [route, setRoute] = useState<{ coords: Array<[number, number]>; road: boolean } | null>(null);
  const [tilesDown, setTilesDown] = useState(false);

  useEffect(() => {
    let alive = true;
    import('leaflet').then((mod) => {
      if (alive) { setL(mod.default ?? mod); setLeafletFailed(false); }
    }).catch(() => {
      if (alive) setLeafletFailed(true);
    });
    return () => { alive = false; };
  }, [loadAttempt]);

  const oLat = o?.lat; const oLng = o?.lng; const dLat = d?.lat; const dLng = d?.lng;
  useEffect(() => {
    if (coverage !== 'full' || oLat === undefined || oLng === undefined || dLat === undefined || dLng === undefined) {
      setRoute(null);
      return;
    }
    const controller = new AbortController();
    fetchRoadRoute({ lat: oLat, lng: oLng }, { lat: dLat, lng: dLng }, controller.signal)
      .then(setRoute).catch(() => {});
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverage, oLat, oLng, dLat, dLng]);

  const oLabel = o?.label; const dLabel = d?.label;
  useEffect(() => {
    if (!L || !containerRef.current || coverage === 'none') return;
    if (!mapRef.current) {
      const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true });
      tileRef.current = L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: TILE_ATTRIBUTION,
      }).on('tileerror', () => setTilesDown(true));
      tileRef.current.addTo(map);
      mapRef.current = map;
      // The container may still be settling its layout; sync the map size.
      window.setTimeout(() => map.invalidateSize(), 0);
    }
    const map = mapRef.current;
    for (const layer of layersRef.current) map.removeLayer(layer);
    layersRef.current = [];
    const add = (layer: import('leaflet').Layer): void => {
      layer.addTo(map);
      layersRef.current.push(layer);
    };
    if (oLat !== undefined && oLng !== undefined) {
      add(L.marker([oLat, oLng], { icon: L.divIcon({ html: dotIcon('#171A29', '◈'), className: '', iconSize: [30, 30], iconAnchor: [15, 15] }) }).bindTooltip(oLabel || ''));
    }
    if (dLat !== undefined && dLng !== undefined) {
      add(L.marker([dLat, dLng], { icon: L.divIcon({ html: dotIcon('#0E9F6E', '◎'), className: '', iconSize: [30, 30], iconAnchor: [15, 15] }) }).bindTooltip(dLabel || ''));
    }
    const coords = coverage === 'full'
      ? (route?.coords || [[oLat, oLng], [dLat, dLng]] as Array<[number, number]>)
      : null;
    if (coords) {
      add(L.polyline(coords, {
        color: '#FC8019', weight: 5, opacity: 0.9, dashArray: route?.road === false ? '4 8' : undefined,
      }));
      if (!failed) {
        const [cLat, cLng] = pointAlong(coords, frac);
        add(L.marker([cLat, cLng], {
          icon: L.divIcon({ html: dotIcon('#FC8019', '➤'), className: '', iconSize: [30, 30], iconAnchor: [15, 15] }),
          zIndexOffset: 100,
        }).bindTooltip(courierLabel));
      }
    }
    // Fit only when the points or geometry change, not on status polling.
    const fitKey = `${oLat},${oLng}|${dLat},${dLng}|${coords ? coords.length : 0}`;
    if (fittedRef.current !== fitKey) {
      fittedRef.current = fitKey;
      if (coords) map.fitBounds(L.latLngBounds(coords).pad(0.25));
      else if (oLat !== undefined && oLng !== undefined && dLat === undefined) map.setView([oLat, oLng], 15);
      else if (dLat !== undefined && dLng !== undefined) map.setView([dLat, dLng], 15);
    }
    return () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, coverage, oLat, oLng, dLat, dLng, oLabel, dLabel, route, frac, failed, courierLabel]);

  // Keep the map sized to its container across layout changes and fullscreen.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => { mapRef.current?.invalidateSize(); });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
    tileRef.current = null;
    fittedRef.current = '';
  }, []);

  if (coverage === 'none') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-[#F5F6F8] p-8 text-center space-y-2" role="img" aria-label={t('track.mapUnavailable')}>
        <MapIcon className="w-10 h-10 mx-auto text-[#B6BAC2]" aria-hidden />
        <p className="text-sm font-bold text-[#171A29]">{t('track.mapUnavailable')}</p>
      </div>
    );
  }

  if (leafletFailed) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center space-y-3" role="alert">
        <MapIcon className="w-10 h-10 mx-auto text-red-400" aria-hidden />
        <p className="text-sm font-bold text-red-900">{t('track.mapInitFailed')}</p>
        <button
          type="button"
          onClick={() => setLoadAttempt((n) => n + 1)}
          className="inline-flex items-center justify-center rounded-xl bg-[#171A29] px-4 py-2 text-sm font-bold text-white hover:bg-black transition-colors cursor-pointer min-h-[40px]"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  const fitRoute = (): void => {
    const map = mapRef.current;
    if (!map) return;
    if (route) map.fitBounds(L!.latLngBounds(route.coords).pad(0.25));
    else if (oLat !== undefined && oLng !== undefined && dLat !== undefined && dLng !== undefined) {
      map.fitBounds(L!.latLngBounds([[oLat, oLng], [dLat, dLng]]).pad(0.25));
    } else if (oLat !== undefined && oLng !== undefined) map.setView([oLat, oLng], 15);
    else if (dLat !== undefined && dLng !== undefined) map.setView([dLat, dLng], 15);
  };
  const recenter = (): void => {
    const map = mapRef.current;
    if (!map) return;
    if (route && coverage === 'full' && !failed) {
      const [cLat, cLng] = pointAlong(route.coords, frac);
      map.setView([cLat, cLng], Math.max(map.getZoom(), 15));
    } else if (oLat !== undefined && oLng !== undefined) map.setView([oLat, oLng], Math.max(map.getZoom(), 15));
    else if (dLat !== undefined && dLng !== undefined) map.setView([dLat, dLng], Math.max(map.getZoom(), 15));
  };
  const toggleFull = (): void => {
    const el = containerRef.current?.parentElement;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };
  const retryTiles = (): void => {
    setTilesDown(false);
    tileRef.current?.redraw();
  };

  return (
    <div className="space-y-2">
      <div className="relative rounded-2xl overflow-hidden border border-slate-200">
        <div ref={containerRef} role="application" aria-label={t('track.mapLabel')} className="w-full h-[320px] sm:h-[380px] z-0" />
        {!L && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#F5F6F8] text-sm font-semibold text-[#535665]">
            {t('track.mapLoading')}
          </div>
        )}
        <div className="absolute top-3 right-3 z-[500] flex flex-col gap-2">
          <button type="button" onClick={fitRoute} aria-label={t('track.fitRoute')} title={t('track.fitRoute')} className="w-10 h-10 rounded-xl bg-white shadow-md border border-slate-200 flex items-center justify-center text-[#171A29] hover:text-[#FC8019] cursor-pointer">
            <Route className="w-5 h-5" aria-hidden />
          </button>
          <button type="button" onClick={recenter} aria-label={t('track.recenter')} title={t('track.recenter')} className="w-10 h-10 rounded-xl bg-white shadow-md border border-slate-200 flex items-center justify-center text-[#171A29] hover:text-[#FC8019] cursor-pointer">
            <LocateFixed className="w-5 h-5" aria-hidden />
          </button>
          <button type="button" onClick={toggleFull} aria-label={t('track.fullscreen')} title={t('track.fullscreen')} className="w-10 h-10 rounded-xl bg-white shadow-md border border-slate-200 flex items-center justify-center text-[#171A29] hover:text-[#FC8019] cursor-pointer">
            <Maximize2 className="w-5 h-5" aria-hidden />
          </button>
        </div>
        <div className="absolute bottom-3 left-3 z-[500] rounded-lg bg-[#171A29]/85 text-white text-[11px] font-bold px-2.5 py-1.5">
          {t('track.demoCourier')}
        </div>
      </div>
      {coverage === 'origin-only' && (
        <p className="text-[11px] font-bold text-[#B54708]">{t('track.destinationMissing')}</p>
      )}
      {coverage === 'destination-only' && (
        <p className="text-[11px] font-bold text-[#B54708]">{t('track.originMissing')}</p>
      )}
      {coverage === 'full' && route && !route.road && (
        <p className="text-[11px] font-bold text-[#B54708]">{t('track.demoRoute')}</p>
      )}
      {tilesDown && (
        <p className="text-[11px] font-semibold text-[#B54708]">
          {t('track.tilesDown')}{' '}
          <button type="button" onClick={retryTiles} className="font-bold underline hover:no-underline cursor-pointer">
            {t('common.retry')}
          </button>
        </p>
      )}
    </div>
  );
}
