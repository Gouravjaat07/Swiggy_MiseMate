import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Search, Star } from 'lucide-react';
import type { MenuItemDto, RestaurantDto } from '../api/types';
import { getRestaurantMenu } from '../api/misemate.api';
import { useTranslation } from '../i18n/useTranslation';
import { resolveApiError } from '../app/errors';
import type { RouteId } from '../app/router';
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../app/ui';
import { DishCard, DishDetail } from '../components/commerce';
import { AddToPlanModal } from '../components/AddToPlanModal';

const BAND_LABEL: Record<string, string> = { BUDGET: '₹', MID: '₹₹', PREMIUM: '₹₹₹' };

export function RestaurantPage({ restaurantId, go, onPlanSaved }: {
  restaurantId: string;
  go: (id: RouteId) => void;
  onPlanSaved: () => void;
}) {
  const { t } = useTranslation();
  const [restaurant, setRestaurant] = useState<RestaurantDto | null>(null);
  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [detail, setDetail] = useState<MenuItemDto | null>(null);
  const [planFor, setPlanFor] = useState<MenuItemDto | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getRestaurantMenu(restaurantId, { limit: '100' }, controller.signal);
        if (!controller.signal.aborted) {
          setRestaurant(res.restaurant);
          setItems(res.items);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(t(resolveApiError(err).key as 'errors.generic'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, nonce]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) if (item.category) set.add(item.category);
    return [...set].sort();
  }, [items]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category && item.category !== category) return false;
      if (q && !`${item.name} ${item.description || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, category]);

  const availableCount = items.filter((i) => i.availabilityStatus === 'AVAILABLE').length;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => go('home')}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[32px]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden /> {t('restaurant.back')}
      </button>

      {loading ? (
        <LoadingState label={t('common.loadingData')} lines={4} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => setNonce((n) => n + 1)} />
      ) : !restaurant ? (
        <EmptyState title={t('restaurant.notFound')} body={t('restaurant.notFoundBody')} />
      ) : (
        <>
          <PageHeader title={restaurant.name} subtitle={restaurant.description || undefined} />
          <Card>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#171A29]">
                <Star className="w-4 h-4 text-amber-500" aria-hidden />
                {restaurant.demoRating > 0 ? restaurant.demoRating.toFixed(1) : '—'}
                <span className="text-[11px] font-semibold text-[#686B78]">({t('restaurant.demoRating')})</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#535665] font-semibold">
                <Clock className="w-4 h-4" aria-hidden />
                ~{restaurant.demoEtaMinutes} {t('restaurant.min')}
                <span className="text-[11px] text-[#686B78]">({t('restaurant.demoEta')})</span>
              </span>
              <span className="font-bold text-[#535665]">{BAND_LABEL[restaurant.priceBand] || '₹₹'}</span>
              <StatusBadge tone="info">{t('restaurant.demoPartner')}</StatusBadge>
              <span className="text-xs text-[#686B78]">{(restaurant.cuisineLabels || []).join(' · ')}</span>
            </div>
            {restaurant.status !== 'ACTIVE' && (
              <p className="text-xs font-bold text-[#B54708] pt-2">{t('restaurant.inactive')}</p>
            )}
            <p className="text-xs text-[#686B78] pt-2 tabular-nums">
              {t('restaurant.menuCount', { available: availableCount, total: items.length })}
            </p>
          </Card>

          <Card>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AE]" aria-hidden />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('restaurant.searchPh')}
                  aria-label={t('restaurant.search')}
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t('restaurant.category')}>
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  aria-pressed={category === ''}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold min-h-[36px] cursor-pointer transition-colors ${category === '' ? 'bg-[#171A29] text-white' : 'bg-slate-100 text-[#535665] hover:bg-slate-200'}`}
                >
                  {t('common.all')}
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(category === c ? '' : c)}
                    aria-pressed={category === c}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold min-h-[36px] cursor-pointer transition-colors ${category === c ? 'bg-[#171A29] text-white' : 'bg-slate-100 text-[#535665] hover:bg-slate-200'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {visible.length === 0 ? (
            <EmptyState title={t('restaurant.emptyTitle')} body={t('restaurant.emptyBody')} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {visible.map((item) => (
                <DishCard key={item._id} item={item} restaurantName={restaurant.name} onOpen={() => setDetail(item)} />
              ))}
            </div>
          )}
        </>
      )}

      {detail && (
        <DishDetail
          item={detail}
          restaurantName={restaurant?.name || ''}
          onClose={() => setDetail(null)}
          onAddToPlan={() => { setPlanFor(detail); setDetail(null); }}
        />
      )}
      {planFor && (
        <AddToPlanModal item={planFor} go={go} onClose={() => setPlanFor(null)} onSaved={onPlanSaved} />
      )}
    </div>
  );
}
