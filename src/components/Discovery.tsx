import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Search, Star } from 'lucide-react';
import type { MenuItemDto, RestaurantDto } from '../api/types';
import { getMenuItems, getRestaurants } from '../api/misemate.api';
import { useTranslation } from '../i18n/useTranslation';
import { resolveApiError } from '../app/errors';
import { categoryLabel } from '../app/labels';
import type { RouteId } from '../app/router';
import { Card, EmptyState, ErrorState, FoodImage, LoadingState, StatusBadge } from '../app/ui';
import { DishCard, DishDetail } from './commerce';
import { AddToPlanModal } from './AddToPlanModal';

const BAND_LABEL: Record<string, string> = { BUDGET: '₹', MID: '₹₹', PREMIUM: '₹₹₹' };

export const DISCOVERY_CATEGORIES = [
  'Breakfast', 'South Indian', 'North Indian', 'Thali', 'Rice & Biryani', 'Chinese',
  'Snacks', 'Rolls & Wraps', 'Healthy Bowls', 'Beverages', 'Desserts & Sweets', 'Combos',
];

export function writeCatalogPreset(preset: { category?: string; search?: string }) {
  try {
    window.sessionStorage.setItem('misemate.catalog.preset', JSON.stringify(preset));
  } catch { /* ignore */ }
}

export function readCatalogPreset(): { category?: string; search?: string } | null {
  try {
    const raw = window.sessionStorage.getItem('misemate.catalog.preset');
    if (!raw) return null;
    window.sessionStorage.removeItem('misemate.catalog.preset');
    return JSON.parse(raw) as { category?: string; search?: string };
  } catch {
    return null;
  }
}

function RestaurantCard({ restaurant, onOpen }: { restaurant: RestaurantDto; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden text-left hover:border-[#FC8019]/60 hover:shadow-md transition-all cursor-pointer flex flex-col min-h-[44px]"
    >
      <FoodImage
        name={restaurant.name}
        seedKey={restaurant.seedKey}
        kind="restaurant"
        className="w-full aspect-[16/9]"
      />
      <div className="p-3.5 space-y-1.5 flex-1">
        <p className="text-sm font-bold text-[#171A29] leading-snug truncate">{restaurant.name}</p>
        <p className="text-[11px] text-[#686B78] truncate">{(restaurant.cuisineLabels || []).join(' · ')}</p>
        <div className="flex items-center gap-2 text-[11px] font-bold text-[#535665] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-amber-500" aria-hidden />
            {restaurant.demoRating > 0 ? restaurant.demoRating.toFixed(1) : '—'}
          </span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden />~{restaurant.demoEtaMinutes}m
          </span>
          <span aria-hidden>·</span>
          <span>{BAND_LABEL[restaurant.priceBand] || '₹₹'}</span>
        </div>
        <div>
          <StatusBadge tone="info">{t('restaurant.demoPartner')}</StatusBadge>
        </div>
      </div>
    </button>
  );
}

type SortKey = 'rating' | 'eta' | 'name';

export function DiscoverySection({ go, onPlanSaved }: {
  go: (id: RouteId, param?: string) => void;
  onPlanSaved: () => void;
}) {
  const { t } = useTranslation();
  const [restaurants, setRestaurants] = useState<RestaurantDto[] | null>(null);
  const [dishes, setDishes] = useState<MenuItemDto[]>([]);
  const [restNames, setRestNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<SortKey>('rating');
  const [band, setBand] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [detail, setDetail] = useState<MenuItemDto | null>(null);
  const [planFor, setPlanFor] = useState<MenuItemDto | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [rests, menu] = await Promise.all([
          getRestaurants(debounced ? { q: debounced, limit: '24' } : { limit: '24' }, controller.signal),
          getMenuItems({ limit: '100' }, controller.signal),
        ]);
        if (!controller.signal.aborted) {
          setRestaurants(rests.items);
          setRestNames(new Map(rests.items.map((r) => [r._id, r.name])));
          setDishes(menu.items.filter((m) => m.availabilityStatus === 'AVAILABLE'));
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(t(resolveApiError(err).key as 'errors.generic'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, nonce]);

  const visibleRests = useMemo(() => {
    const list = (restaurants || []).filter((r) => {
      if (band && r.priceBand !== band) return false;
      if (minRating > 0 && r.demoRating < minRating) return false;
      return true;
    });
    const sorted = list.slice();
    if (sort === 'rating') sorted.sort((a, b) => b.demoRating - a.demoRating);
    else if (sort === 'eta') sorted.sort((a, b) => a.demoEtaMinutes - b.demoEtaMinutes);
    else sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [restaurants, band, minRating, sort]);

  const topDishes = useMemo(
    () => dishes.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 3),
    [dishes],
  );

  const filtersActive = debounced !== '' || band !== '' || minRating > 0;

  return (
    <section aria-labelledby="discover-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="discover-heading" className="text-lg font-extrabold tracking-tight">{t('discover.title')}</h2>
          <p className="text-xs text-[#686B78]">{t('discover.subtitle')}</p>
        </div>
      </div>

      <Card>
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AE]" aria-hidden />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('discover.searchPh')}
              aria-label={t('discover.search')}
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold text-[#535665]">
              {t('discover.sort')}{' '}
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[36px]">
                <option value="rating">{t('discover.sortRating')}</option>
                <option value="eta">{t('discover.sortEta')}</option>
                <option value="name">{t('discover.sortName')}</option>
              </select>
            </label>
            <label className="text-xs font-bold text-[#535665]">
              {t('discover.cost')}{' '}
              <select value={band} onChange={(e) => setBand(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[36px]">
                <option value="">{t('common.all')}</option>
                <option value="BUDGET">₹</option>
                <option value="MID">₹₹</option>
                <option value="PREMIUM">₹₹₹</option>
              </select>
            </label>
            <label className="text-xs font-bold text-[#535665]">
              {t('discover.minRating')}{' '}
              <select value={String(minRating)} onChange={(e) => setMinRating(Number(e.target.value))} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[36px]">
                <option value="0">{t('common.any')}</option>
                <option value="4">4.0+</option>
                <option value="4.2">4.2+</option>
                <option value="4.4">4.4+</option>
              </select>
            </label>
            {filtersActive && (
              <button
                type="button"
                onClick={() => { setSearch(''); setDebounced(''); setBand(''); setMinRating(0); }}
                className="rounded-xl px-3 py-2 text-xs font-bold text-[#C25305] hover:bg-[#FFF4EB] transition-colors cursor-pointer min-h-[36px]"
              >
                {t('common.clearAll')}
              </button>
            )}
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pt-3 pb-1" role="group" aria-label={t('discover.categories')}>
          {DISCOVERY_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => { writeCatalogPreset({ category: c }); go('catalog'); }}
              className="shrink-0 rounded-full bg-slate-100 hover:bg-[#FFF4EB] hover:text-[#C25305] px-3.5 py-2 text-xs font-bold text-[#535665] transition-colors cursor-pointer min-h-[36px]"
            >
              {categoryLabel(t, c)}
            </button>
          ))}
        </div>
      </Card>

      {loading ? (
        <LoadingState label={t('common.loadingData')} lines={2} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => setNonce((n) => n + 1)} />
      ) : visibleRests.length === 0 ? (
        <EmptyState
          title={t('discover.emptyTitle')}
          body={filtersActive ? t('discover.emptyFiltered') : t('discover.emptySeed')}
        />
      ) : (
        <>
          <h3 className="text-sm font-bold text-[#171A29]">{t('discover.restaurants')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleRests.map((r) => (
              <RestaurantCard key={r._id} restaurant={r} onOpen={() => go('restaurant', r._id)} />
            ))}
          </div>
        </>
      )}

      {!loading && !error && topDishes.length > 0 && (
        <>
          <h3 className="text-sm font-bold text-[#171A29] pt-1">{t('discover.topDishes')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {topDishes.map((item) => (
              <DishCard key={item._id} item={item} restaurantName={restNames.get(item.restaurantId) || ''} onOpen={() => setDetail(item)} />
            ))}
          </div>
        </>
      )}

      {detail && (
        <DishDetail
          item={detail}
          restaurantName={restNames.get(detail.restaurantId) || ''}
          onClose={() => setDetail(null)}
          onAddToPlan={() => { setPlanFor(detail); setDetail(null); }}
        />
      )}
      {planFor && (
        <AddToPlanModal item={planFor} go={go} onClose={() => setPlanFor(null)} onSaved={onPlanSaved} />
      )}
    </section>
  );
}
