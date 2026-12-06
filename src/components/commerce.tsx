import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, CalendarPlus, X } from 'lucide-react';
import type { MenuItemDto } from '../api/types';
import { useTranslation } from '../i18n/useTranslation';
import { useCart } from '../app/cart';
import { Button, FoodImage, Modal, Money, StatusBadge } from '../app/ui';

// Shared dish presentation used by Catalog, Restaurant and Home discovery.

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <span
      aria-label={veg ? 'veg' : 'non-veg'}
      className={`inline-flex w-4 h-4 items-center justify-center rounded-[4px] border-2 ${veg ? 'border-green-600' : 'border-red-700'} bg-white shrink-0`}
    >
      <span className={`w-1.5 h-1.5 ${veg ? 'bg-green-600 rounded-full' : 'bg-red-700 [clip-path:polygon(50%_0,100%_100%,0_100%)]'}`} />
    </span>
  );
}

export const OPEN_CART_EVENT = 'misemate:open-cart';

export function openCartDrawer(): void {
  window.dispatchEvent(new CustomEvent(OPEN_CART_EVENT));
}

interface CartToast {
  id: number;
  titleKey: 'cart.addedTitle' | 'cart.updatedTitle';
  bodyKey: 'cart.addedBody' | 'cart.updatedBody';
  itemName: string;
}

export function useAddToCart() {
  const { t } = useTranslation();
  const cart = useCart();
  const [toast, setToast] = useState<CartToast | null>(null);
  const timer = useRef<number | null>(null);
  const idRef = useRef(0);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const showToast = (partial: Omit<CartToast, 'id'>) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    idRef.current += 1;
    setToast({ ...partial, id: idRef.current });
    timer.current = window.setTimeout(() => setToast(null), 3600);
  };

  const add = (item: MenuItemDto, restaurantName: string, qty = 1) => {
    if (item.availabilityStatus !== 'AVAILABLE') return;
    const existed = cart.cart.lines.some((l) => l.menuItemId === item._id);
    cart.add(item, restaurantName, qty);
    showToast(existed
      ? { titleKey: 'cart.updatedTitle', bodyKey: 'cart.updatedBody', itemName: item.name }
      : { titleKey: 'cart.addedTitle', bodyKey: 'cart.addedBody', itemName: item.name });
  };

  const toastNode = toast ? (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="fixed z-[60] left-4 right-4 bottom-20 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-sm bg-white rounded-2xl border border-slate-200/80 shadow-xl shadow-slate-900/10 p-4 flex items-start gap-3"
    >
      <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" aria-hidden />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-[#171A29]">{t(toast.titleKey)}</p>
        <p className="text-xs text-[#535665] mt-0.5">{t(toast.bodyKey, { item: toast.itemName })}</p>
        <button
          type="button"
          onClick={() => { setToast(null); openCartDrawer(); }}
          className="mt-1.5 text-xs font-bold text-[#FC8019] hover:text-[#C25305] transition-colors cursor-pointer min-h-[28px]"
        >
          {t('cart.viewCart')}
        </button>
      </div>
      <button
        type="button"
        onClick={() => setToast(null)}
        aria-label={t('common.dismiss')}
        className="p-1.5 -m-1 rounded-lg text-[#9AA0AE] hover:text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden />
      </button>
    </div>
  ) : null;

  return { add, toast: toastNode };
}

export function DishCard({ item, restaurantName, onOpen }: {
  item: MenuItemDto;
  restaurantName: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { add, toast } = useAddToCart();
  const available = item.availabilityStatus === 'AVAILABLE';
  const n = item.nutrition;
  return (
    <article className={`bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col ${available ? '' : 'opacity-75'}`}>
      <button type="button" onClick={onOpen} aria-label={item.name} className="block cursor-pointer text-left w-full">
        <FoodImage name={item.name} seedKey={item.seedKey} category={item.category} className="w-full aspect-[16/9]" />
      </button>
      <div className="p-4 space-y-2 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={onOpen} className="text-left cursor-pointer min-h-[24px]">
            <h3 className="text-sm font-bold text-[#171A29] leading-snug hover:text-[#C25305]">{item.name}</h3>
          </button>
          <Money paise={item.pricePaise} className="text-sm font-bold text-[#171A29] shrink-0" />
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#686B78]">
          <VegMark veg={item.veg} />
          <span className="truncate">{restaurantName}{item.category ? ` · ${item.category}` : ''}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge tone={available ? 'success' : 'neutral'}>
            {available ? t('catalog.available') : t('catalog.unavailable')}
          </StatusBadge>
          {(item.mealTypes || []).slice(0, 3).map((m) => (
            <StatusBadge key={m} tone="neutral">{m}</StatusBadge>
          ))}
          {item.rating > 0 && (
            <StatusBadge tone="info">★ {item.rating.toFixed(1)} {t('dish.demoRating')}</StatusBadge>
          )}
        </div>
        {n && n.energyKcal != null ? (
          <p className="text-[11px] text-[#686B78] tabular-nums">
            {Math.round(n.energyKcal)} kcal
            {n.proteinG != null && ` · P ${Math.round(n.proteinG)}g`} ({n.quality === 'UNKNOWN' ? t('catalog.nutritionUnknown') : t('dish.demoNutrition')})
          </p>
        ) : (
          <p className="text-[11px] text-[#686B78]">{t('catalog.nutritionUnknown')}</p>
        )}
        <div className="pt-1 mt-auto">
          <Button
            variant="outline"
            disabled={!available}
            onClick={() => add(item, restaurantName)}
            className="w-full"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4" aria-hidden /> {t('dish.addToCart')}
            </span>
          </Button>
          {!available && <p className="text-[11px] text-[#B54708] font-semibold pt-1">{t('dish.unavailableNote')}</p>}
        </div>
      </div>
      {toast}
    </article>
  );
}

export function QtyStepper({ qty, onChange, small = false }: { qty: number; onChange: (q: number) => void; small?: boolean }) {
  const { t } = useTranslation();
  const btn = small ? 'w-7 h-7 min-w-[28px] min-h-[28px]' : 'w-9 h-9 min-w-[36px] min-h-[36px]';
  return (
    <div className="inline-flex items-center gap-2" role="group" aria-label={t('dish.qty')}>
      <button
        type="button"
        onClick={() => onChange(qty - 1)}
        disabled={qty <= 1}
        aria-label={t('dish.decrease')}
        className={`${btn} rounded-full border border-slate-300 text-[#171A29] font-bold inline-flex items-center justify-center transition-colors cursor-pointer hover:border-[#FC8019] hover:text-[#C25305] disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        <Minus className="w-4 h-4" aria-hidden />
      </button>
      <span className="min-w-[24px] text-center text-sm font-bold tabular-nums" aria-live="polite">{qty}</span>
      <button
        type="button"
        onClick={() => onChange(qty + 1)}
        disabled={qty >= 10}
        aria-label={t('dish.increase')}
        className={`${btn} rounded-full border border-slate-300 text-[#171A29] font-bold inline-flex items-center justify-center transition-colors cursor-pointer hover:border-[#FC8019] hover:text-[#C25305] disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        <Plus className="w-4 h-4" aria-hidden />
      </button>
    </div>
  );
}

export function DishDetail({ item, restaurantName, onClose, onAddToPlan }: {
  item: MenuItemDto;
  restaurantName: string;
  onClose: () => void;
  onAddToPlan: () => void;
}) {
  const { t } = useTranslation();
  const { add, toast } = useAddToCart();
  const [qty, setQtyLocal] = useState(1);
  const available = item.availabilityStatus === 'AVAILABLE';
  const n = item.nutrition;
  return (
    <Modal title={item.name} onClose={onClose}>
      <FoodImage name={item.name} seedKey={item.seedKey} category={item.category} className="w-full aspect-[16/9] rounded-2xl" eager />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-[#686B78]">
          <VegMark veg={item.veg} />
          <span>{restaurantName}{item.category ? ` · ${item.category}` : ''}</span>
        </div>
        <Money paise={item.pricePaise} className="text-base font-extrabold text-[#171A29]" />
      </div>
      {item.description && <p className="text-sm text-[#535665] leading-relaxed">{item.description}</p>}
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge tone={available ? 'success' : 'neutral'}>
          {available ? t('catalog.available') : t('catalog.unavailable')}
        </StatusBadge>
        {(item.dietLabels || []).map((d) => (
          <StatusBadge key={d} tone={d === 'NON_VEG' ? 'danger' : 'success'}>{d}</StatusBadge>
        ))}
        {(item.mealTypes || []).map((m) => (
          <StatusBadge key={m} tone="neutral">{m}</StatusBadge>
        ))}
      </div>
      <div className="text-xs text-[#535665] space-y-1.5">
        <p><span className="font-bold text-[#171A29]">{t('dish.ingredients')}: </span>{(item.ingredients || []).join(', ') || t('dish.unknown')}</p>
        {item.allergenKnown ? (
          <p>
            <span className="font-bold text-[#171A29]">{t('catalog.allergens')}: </span>
            {(item.allergensDeclared || []).join(', ') || t('catalog.noneDeclared')}
            {(item.allergensMayContain || []).length > 0 && ` (${t('catalog.mayContain')}: ${item.allergensMayContain.join(', ')})`}
          </p>
        ) : (
          <p className="font-semibold text-[#B54708]">{t('catalog.allergensUnknown')}</p>
        )}
        {n && n.energyKcal != null ? (
          <p className="tabular-nums">
            <span className="font-bold text-[#171A29]">{t('dish.nutrition')}: </span>
            {Math.round(n.energyKcal)} kcal
            {n.proteinG != null && ` · P ${Math.round(n.proteinG)}g`}
            {n.carbG != null && ` · C ${Math.round(n.carbG)}g`}
            {n.fatG != null && ` · F ${Math.round(n.fatG)}g`} ({t('dish.demoNutrition')})
          </p>
        ) : (
          <p>{t('catalog.nutritionUnknown')}</p>
        )}
        {item.prepMin > 0 && <p>{t('dish.prepMin', { min: item.prepMin })}</p>}
      </div>
      {available ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          <QtyStepper qty={qty} onChange={(q) => setQtyLocal(Math.min(10, Math.max(1, q)))} />
          <Button onClick={() => { add(item, restaurantName, qty); }}>
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4" aria-hidden /> {t('dish.addToCart')}
            </span>
          </Button>
        </div>
      ) : (
        <p className="text-xs font-semibold text-[#B54708]">{t('dish.unavailableNote')}</p>
      )}
      <Button variant="outline" onClick={onAddToPlan} className="w-full">
        <span className="inline-flex items-center gap-1.5">
          <CalendarPlus className="w-4 h-4" aria-hidden /> {t('dish.addToPlan')}
        </span>
      </Button>
      {toast}
    </Modal>
  );
}
