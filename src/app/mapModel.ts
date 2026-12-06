// Pure tracking-map helpers: coordinate parsing, route geometry handling and
// courier progress. No DOM or Leaflet dependency so unit tests run in Node.
export interface LatLng {
  lat: number;
  lng: number;
}

const inLat = (n: number): boolean => n >= -90 && n <= 90;
const inLng = (n: number): boolean => n >= -180 && n <= 180;

/**
 * Parse untrusted coordinate input into a usable map point.
 * Accepts { lat, lng } objects and GeoJSON-order [lng, lat] tuples.
 * A swapped lat/lng pair is repaired only when the direct reading is invalid
 * but the swapped reading is fully in range; anything else returns null.
 */
export function parseMapPoint(input: unknown): LatLng | null {
  let lat: unknown;
  let lng: unknown;
  if (Array.isArray(input) && input.length === 2) {
    [lng, lat] = input;
  } else if (input !== null && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    lat = obj.lat;
    lng = obj.lng;
  } else {
    return null;
  }
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (inLat(lat) && inLng(lng)) return { lat, lng };
  if (inLat(lng) && inLng(lat)) return { lat: lng, lng: lat };
  return null;
}

export type MapCoverage = 'full' | 'origin-only' | 'destination-only' | 'none';

/** Which markers the tracking map can render from the parsed points. */
export function mapCoverageFor(origin: LatLng | null, destination: LatLng | null): MapCoverage {
  if (origin && destination) return 'full';
  if (origin) return 'origin-only';
  if (destination) return 'destination-only';
  return 'none';
}

/** Fraction along the route per backend order status (deterministic demo). */
export function courierFraction(status: string): number {
  switch (status) {
    case 'CONFIRMED': return 0.05;
    case 'PREPARING': return 0.15;
    case 'READY': return 0.35;
    case 'PICKED_UP': return 0.65;
    case 'DELIVERED': return 1;
    default: return 0;
  }
}

/** Point at fraction f along a [lat, lng] polyline (f clamped to [0, 1]). */
export function pointAlong(coords: Array<[number, number]>, frac: number): [number, number] {
  if (coords.length < 2) return coords[0] || [0, 0];
  const clamp = Math.min(1, Math.max(0, frac));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    const len = Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
    segLens.push(len);
    total += len;
  }
  if (total === 0) return coords[0];
  let target = total * clamp;
  for (let i = 1; i < coords.length; i += 1) {
    if (target <= segLens[i - 1]) {
      const f = segLens[i - 1] === 0 ? 0 : target / segLens[i - 1];
      return [
        coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * f,
        coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * f,
      ];
    }
    target -= segLens[i - 1];
  }
  return coords[coords.length - 1];
}

/**
 * Validate an OSRM route response and return road geometry as [lat, lng].
 * Returns null for HTTP failures, missing routes or malformed coordinates so
 * the caller falls back to the labelled demo route.
 */
interface OsrmResponse {
  routes?: Array<{ geometry?: { coordinates?: unknown } }>;
}

export function parseOsrmGeometry(data: unknown): Array<[number, number]> | null {
  const line = (data as OsrmResponse | null)?.routes?.[0]?.geometry?.coordinates;
  if (!Array.isArray(line) || line.length < 2) return null;
  const coords: Array<[number, number]> = [];
  for (const pt of line) {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    const [lng, lat] = pt as [unknown, unknown];
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (!inLat(lat) || !inLng(lng)) return null;
    coords.push([lat, lng]);
  }
  return coords;
}
