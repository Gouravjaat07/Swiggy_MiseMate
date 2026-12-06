import React, { useEffect, useMemo, useState } from 'react';
import { Search, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { getMenuItems, getRestaurants } from '../api/misemate.api';
import type { MenuItemDto } from '../api/types';
import { resolveApiError } from '../app/errors';
import { rupeesToPaise } from '../app/money';
import type { RouteId } from '../app/router';
import { categoryLabel, dietLabel, mealTypeLabel } from '../app/labels';
import { Button, Card, EmptyState, ErrorState, Field, LoadingState, PageHeader } from '../app/ui';
import { DishCard, DishDetail } from '../components/commerce';
import { AddToPlanModal } from '../components/AddToPlanModal';
import { DISCOVERY_CATEGORIES, readCatalogPreset } from '../components/Discovery';

const MEAL_TYPES = ['', 'BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'];
const DIETS = ['', 'VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'];
type SortKey = 'recommended' | 'priceAsc' | 'priceDesc' | 'rating';

export function CatalogPage({ go, onPlanSaved }: { go: (id: RouteId) => void; onPlanSaved: () => void }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<MenuItemDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [restNames, setRestNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mealType, setMealType] = useState('');
  const [diet, setDiet] = useState('');
  const [category, setCategory] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('recommended');
  const [detail, setDetail] = useState<MenuItemDto | null>(null);
  const [planFor, setPlanFor] = useState<MenuItemDto | null>(null);
  const [nonce, setNonce] = useState(0);

  // One-shot preset from Home discovery shortcuts.
  useEffect(() => {
    const preset = readCatalogPreset();
    if (preset?.category) setCategory(preset.category);
    if (preset?.search) setSearch(preset.search);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const rests = await getRestaurants({ limit: '100' }, controller.signal);
        if (!controller.signal.aborted) {
          setRestNames(new Map(rests.items.map((r) => [r._id, r.name])));
        }
      } catch {
        /* restaurant names are optional enrichment */
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params: Record<string, string> = { limit: '100' };
        if (mealType) params.mealType = mealType;
        if (diet) params.diet = diet;
        if (category) params.category = category;
        if (search.trim()) params.q = search.trim();
        if (maxPrice.trim()) {
          const paise = rupeesToPaise(maxPrice);
          if (paise === null) {
            setError(t('catalog.badPrice'));
            setLoading(false);
            return;
          }
          params.maxPricePaise = String(paise);
        }
        const res = await getMenuItems(params, controller.signal);
        if (!controller.signal.aborted) {
          setItems(res.items);
          setTotal(res.total);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(t(resolveApiError(err).key as 'errors.generic'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mealType, diet, category, maxPrice, search, nonce]);

  const filtersActive = mealType !== '' || diet !== '' || category !== '' || maxPrice.trim() !== '' || search.trim() !== '' || vegOnly;

  const resetFilters = () => {
    setSearch('');
    setMealType('');
    setDiet('');
    setCategory('');
    setMaxPrice('');
    setVegOnly(false);
    setAvailableOnly(false);
  };

  const visible = useMemo(() => {
    const list = (items || []).filter((item) => {
      if (vegOnly && !item.veg) return false;
      if (availableOnly && item.availabilityStatus !== 'AVAILABLE') return false;
      return true;
    });
    const sorted = list.slice();
    if (sort === 'priceAsc') sorted.sort((a, b) => a.pricePaise - b.pricePaise);
    else if (sort === 'priceDesc') sorted.sort((a, b) => b.pricePaise - a.pricePaise);
    else if (sort === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return sorted;
  }, [items, vegOnly, availableOnly, sort]);

  const unavailableHidden = useMemo(
    () => (items || []).filter((i) => i.availabilityStatus !== 'AVAILABLE').length,
    [items],
  );

  const emptyKind: 'seed' | 'filtered' | 'unavailable' = !filtersActive && (items?.length || 0) === 0 && total === 0
    ? 'seed'
    : (!availableOnly && unavailableHidden > 0 && visible.length === 0 ? 'unavailable' : 'filtered');

  return (
    <div className="space-y-5">
      <PageHeader title={t('catalog.title')} subtitle={t('catalog.subtitle')} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Field label={t('catalog.search')}>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AE]" aria-hidden />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalog.searchPh')}
                aria-label={t('catalog.search')}
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white"
              />
            </div>
          </Field>
          <Field label={t('catalog.meal')}>
            <select value={mealType} onChange={(e) => setMealType(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer">
              {MEAL_TYPES.map((m) => (
                <option key={m} value={m}>{m === '' ? t('catalog.any') : mealTypeLabel(t, m)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('catalog.category')}>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer">
              <option value="">{t('catalog.any')}</option>
              {DISCOVERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{categoryLabel(t, c)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('catalog.diet')}>
            <select value={diet} onChange={(e) => setDiet(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer">
              {DIETS.map((d) => (
                <option key={d} value={d}>{d === '' ? t('catalog.any') : dietLabel(t, d)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('catalog.maxPrice')} hint={t('catalog.maxPriceHint')}>
            <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} inputMode="decimal" placeholder={t('catalog.maxPricePh')} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white" />
          </Field>
          <Field label={t('catalog.sort')}>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer">
              <option value="recommended">{t('catalog.sortRecommended')}</option>
              <option value="priceAsc">{t('catalog.sortPriceAsc')}</option>
              <option value="priceDesc">{t('catalog.sortPriceDesc')}</option>
              <option value="rating">{t('catalog.sortRating')}</option>
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-xs font-semibold text-[#535665]">
          <label className="flex items-center gap-2 cursor-pointer min-h-[32px]">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="w-4 h-4 accent-orange-600 cursor-pointer" />
            {t('catalog.vegOnly')}
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[32px]">
            <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="w-4 h-4 accent-orange-600 cursor-pointer" />
            {t('catalog.availableOnly')}
          </label>
          {filtersActive && (
            <Button variant="outline" onClick={resetFilters}>
              {t('catalog.resetFilters')}
            </Button>
          )}
        </div>
      </Card>

      {loading ? (
        <LoadingState label={t('common.loadingData')} lines={4} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => setNonce((n) => n + 1)} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="w-5 h-5" aria-hidden />}
          title={t('catalog.emptyTitle')}
          body={t(emptyKind === 'seed' ? 'catalog.emptySeed' : emptyKind === 'unavailable' ? 'catalog.emptyUnavailable' : 'catalog.emptyBody')}
          action={filtersActive ? (
            <Button variant="outline" onClick={resetFilters}>
              {t('catalog.resetFilters')}
            </Button>
          ) : undefined}
        />
      ) : (
        <>
          <p className="text-xs text-[#686B78] tabular-nums" role="status">
            {t('catalog.showing', { shown: visible.length, total })}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {visible.map((item) => (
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
    </div>
  );
}
