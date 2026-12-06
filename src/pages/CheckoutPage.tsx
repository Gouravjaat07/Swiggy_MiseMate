import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LocateFixed, MapPin } from 'lucide-react';
import type { MenuItemDto } from '../api/types';
import { getMenuItems } from '../api/misemate.api';
import { createDirectOrder, createGroupOrder } from '../api/orders.api';
import { ApiError } from '../api/client';
import { useTranslation } from '../i18n/useTranslation';
import type { Phase2 } from '../hooks/usePhase2';
import { useCart } from '../app/cart';
import { groupLinesByRestaurant } from '../app/cartStore';
import { resolveApiError } from '../app/errors';
import { methodTypeLabel } from '../app/labels';
import type { RouteId } from '../app/router';
import { mandateMethodId, mandateMethodName, mandateUiState } from '../app/selectors';
import { Button, Card, ConfirmDialog, DemoBanner, EmptyState, ErrorState, Field, FoodImage, LoadingState, Money, PageHeader } from '../app/ui';

const STEPS = ['cart', 'fulfillment', 'contact', 'pay'] as const;
type Step = (typeof STEPS)[number];

const PHONE_RE = /^(\+91)?[6-9]\d{9}$/;
const PIN_RE = /^\d{6}$/;

interface AddressDraft {
  label: 'HOSTEL' | 'HOME' | 'OTHER';
  house: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  landmark: string;
  instructions: string;
}

const EMPTY_ADDRESS: AddressDraft = {
  label: 'HOSTEL', house: '', street: '', locality: '', city: '', state: '', postalCode: '', landmark: '', instructions: '',
};

function todayLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function CheckoutPage({ phase2, go, displayName }: {
  phase2: Phase2;
  go: (id: RouteId, param?: string) => void;
  displayName: string;
}) {
  const { t } = useTranslation();
  const { cart, subtotalPaise, updateQty, remove, clear, revalidate } = useCart();
  const [step, setStep] = useState<Step>('cart');
  const [revalidating, setRevalidating] = useState(true);
  const [revalError, setRevalError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState(false);
  const [freshItems, setFreshItems] = useState<MenuItemDto[]>([]);

  const [fulfillment, setFulfillment] = useState<'CAMPUS_SLOT' | 'STANDARD'>('STANDARD');
  const [slotId, setSlotId] = useState('');
  const [contactName, setContactName] = useState(displayName);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState<AddressDraft>(() => {
    try {
      const raw = window.localStorage.getItem('misemate.checkout.address');
      if (raw) return { ...EMPTY_ADDRESS, ...(JSON.parse(raw) as Partial<AddressDraft>) };
    } catch { /* ignore */ }
    return EMPTY_ADDRESS;
  });
  const [geoState, setGeoState] = useState<'idle' | 'locating' | 'denied' | 'unavailable' | 'error'>('idle');
  const [methodId, setMethodId] = useState('');
  const [coupon, setCoupon] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<{ message: string; details: string[] } | null>(null);
  const [couponServerError, setCouponServerError] = useState<string | null>(null);

  // Revalidate cart snapshots against live catalog data on entry.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      if (cart.lines.length === 0) {
        setRevalidating(false);
        return;
      }
      setRevalidating(true);
      setRevalError(null);
      try {
        const res = await getMenuItems({ limit: '100' }, controller.signal);
        if (controller.signal.aborted) return;
        const wanted = new Set(cart.lines.map((l) => l.menuItemId));
        const fresh: MenuItemDto[] = [];
        const seen = new Set<string>();
        for (const item of res.items) {
          if (wanted.has(item._id) && !seen.has(item._id)) {
            seen.add(item._id);
            fresh.push(item);
          }
        }
        // Items missing from the campus-scoped list are treated as unavailable.
        const changed = revalidate(fresh);
        setFreshItems(fresh);
        setStaleNotice(changed);
      } catch (err) {
        if (!controller.signal.aborted) setRevalError(t(resolveApiError(err).key as 'errors.generic'));
      } finally {
        if (!controller.signal.aborted) setRevalidating(false);
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('misemate.checkout.address', JSON.stringify(address));
    } catch { /* ignore */ }
  }, [address]);

  const methods = phase2.methods.data || [];
  const mandate = phase2.mandate.data;
  const slots = useMemo(() => {
    const today = todayLabel();
    return (phase2.slots.data || []).filter((s) => s.serviceDate === today && s.status === 'ACTIVE');
  }, [phase2.slots.data]);

  useEffect(() => {
    if (!methodId && methods.length > 0) setMethodId(methods[0]._id);
  }, [methods, methodId]);

  const selectedSlot = slots.find((s) => s._id === slotId) || null;
  const groups = groupLinesByRestaurant(cart);
  const feePaise = fulfillment === 'CAMPUS_SLOT' && selectedSlot ? selectedSlot.feePaise * groups.length : 0;
  const totalPaise = subtotalPaise + feePaise;
  // Upfront slot compatibility: every line must be served for the slot meal
  // type, so incompatible items are named before submit instead of a bare 422.
  const slotConflicts = fulfillment === 'CAMPUS_SLOT' && selectedSlot
    ? cart.lines.filter((l) => {
        const item = freshItems.find((f) => f._id === l.menuItemId);
        return item && !(item.mealTypes || []).includes(selectedSlot.mealType);
      })
    : [];

  const useLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoState('unavailable');
      return;
    }
    setGeoState('locating');
    navigator.geolocation.getCurrentPosition(
      () => {
        // Coordinates alone cannot produce a trustworthy address: the student
        // keeps full control and types the address manually.
        setGeoState('idle');
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setGeoState('denied');
        else setGeoState('error');
      },
      { timeout: 10000, maximumAge: 0 },
    );
  };

  const contactValid = contactName.trim().length > 0 && PHONE_RE.test(phone.trim());
  const addressValid = fulfillment === 'CAMPUS_SLOT'
    || (address.house.trim() && address.street.trim() && address.locality.trim()
      && address.city.trim() && address.state.trim() && PIN_RE.test(address.postalCode.trim()));
  const mState = mandateUiState({ mandate, loading: phase2.mandate.loading, error: phase2.mandate.error, methodId });
  const mandateOk = mState === 'active-match' && !!mandateMethodName(mandate, methods);

  const canPlace = cart.lines.length > 0
    && cart.lines.every((l) => l.available)
    && (fulfillment === 'STANDARD' || !!selectedSlot)
    && slotConflicts.length === 0
    && contactValid && !!addressValid && !!methodId && mandateOk && !placing;

  const placeOrder = async () => {
    if (!canPlace) return;
    setPlacing(true);
    setPlaceError(null);
    setCouponServerError(null);
    try {
      const body = {
        orderKind: 'DIRECT' as const,
        lines: cart.lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
        contact: { name: contactName.trim(), phone: phone.trim() },
        ...(fulfillment === 'STANDARD'
          ? {
            address: {
              label: address.label, house: address.house.trim(), street: address.street.trim(),
              locality: address.locality.trim(), city: address.city.trim(), state: address.state.trim(),
              postalCode: address.postalCode.trim(),
              ...(address.landmark.trim() ? { landmark: address.landmark.trim() } : {}),
              ...(address.instructions.trim() ? { instructions: address.instructions.trim() } : {}),
            },
          }
          : {}),
        deliveryMode: fulfillment,
        ...(fulfillment === 'CAMPUS_SLOT' ? { deliverySlotId: slotId } : {}),
        paymentMethodId: methodId,
        ...(coupon.trim() ? { couponCode: coupon.trim().toUpperCase() } : {}),
      };
      if (groups.length > 1) {
        const out = await createGroupOrder(body);
        for (const child of out.group.orders) {
          const code = out.group.pickupCodes[String(child._id)];
          if (code && child.batchId) phase2.rememberPickupCode(child.batchId, child._id, code);
        }
        clear();
        await phase2.reload();
        go('success', `group:${out.group.orderGroupId}`);
        return;
      }
      const out = await createDirectOrder(body);
      if (out.pickupCode && out.order.batchId) {
        phase2.rememberPickupCode(out.order.batchId, out.order._id, out.pickupCode);
      }
      clear();
      await phase2.reload();
      go('success', out.order._id);
    } catch (err) {
      // Surface the server's actual message + details; never a generic guess.
      // The cart and all inputs are preserved for correction + retry.
      if (err instanceof ApiError) {
        const details = (err.details || []).map((d) =>
          d.path ? `${d.path.replace(/^body\./, '')}: ${d.message}` : d.message,
        );
        const couponDetail = (err.details || []).find((d) => /coupon/i.test(`${d.path || ''} ${d.message}`));
        const couponMessage = couponDetail
          ? couponDetail.message
          : (/coupon/i.test(err.message) ? err.message : null);
        if (couponMessage) setCouponServerError(couponMessage);
        setPlaceError({ message: err.message, details: couponDetail ? details.filter((x) => x !== `${couponDetail.path?.replace(/^body\./, '')}: ${couponDetail.message}`) : details });
      } else {
        setPlaceError({ message: t(resolveApiError(err).key as 'errors.generic'), details: [] });
      }
    } finally {
      setPlacing(false);
    }
  };

  const stepIndex = STEPS.indexOf(step);
  const goStep = (s: Step) => {
    setPlaceError(null);
    setCouponServerError(null);
    setStep(s);
  };

  if (!revalidating && cart.lines.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title={t('checkout.title')} subtitle={t('checkout.subtitle')} />
        <EmptyState
          title={t('cart.empty')}
          body={t('cart.emptyBody')}
          action={
            <Button variant="outline" onClick={() => go('catalog')}>
              {t('cart.continue')}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={t('checkout.title')} subtitle={t('checkout.subtitle')} />
      <DemoBanner text={t('demo.commerce')} />

      <ol className="flex items-center gap-1 sm:gap-2" aria-label={t('checkout.steps')}>
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1 flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => i < stepIndex && goStep(s)}
              disabled={i >= stepIndex}
              aria-current={i === stepIndex ? 'step' : undefined}
              className={`flex-1 rounded-xl px-2 py-2 text-[11px] sm:text-xs font-bold min-h-[40px] transition-colors ${
                i < stepIndex
                  ? 'bg-green-100 text-green-800 cursor-pointer hover:bg-green-200'
                  : i === stepIndex
                    ? 'bg-[#171A29] text-white cursor-default'
                    : 'bg-slate-100 text-[#9AA0AE] cursor-default'
              }`}
            >
              <span className="inline-flex items-center gap-1 justify-center">
                {i < stepIndex && <Check className="w-3.5 h-3.5" aria-hidden />}
                {i + 1}. {t(`checkout.step${s[0].toUpperCase()}${s.slice(1)}` as 'checkout.stepCart')}
              </span>
            </button>
            {i < STEPS.length - 1 && <span className="hidden sm:block w-3 h-px bg-slate-300" aria-hidden />}
          </li>
        ))}
      </ol>

      {revalidating ? (
        <LoadingState label={t('checkout.revalidating')} lines={3} />
      ) : revalError ? (
        <ErrorState message={revalError} retryLabel={t('common.retry')} onRetry={() => window.location.reload()} />
      ) : (
        <>
          {staleNotice && (
            <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              {t('checkout.staleNotice')}
            </p>
          )}

          {step === 'cart' && (
            <Card>
              {groups.map((group) => (
                <section key={group.restaurantId} aria-label={group.restaurantName} className="space-y-2 mb-4 last:mb-0">
                  <h3 className="text-xs font-extrabold text-[#171A29] uppercase tracking-wide truncate">{group.restaurantName}</h3>
                  <ul className="space-y-3">
                    {group.lines.map((line) => (
                      <li key={line.menuItemId} className="flex gap-3 rounded-2xl border border-slate-200/80 p-3">
                        <FoodImage name={line.name} seedKey={line.seedKey} className="w-16 h-16 rounded-xl shrink-0" />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p className="text-sm font-bold text-[#171A29] truncate">{line.name}</p>
                          {!line.available && (
                            <p className="text-[11px] font-semibold text-[#B54708]">{t('cart.unavailableLine')}</p>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2">
                              <button type="button" onClick={() => updateQty(line.menuItemId, line.quantity - 1)} aria-label={t('dish.decrease')} className="w-8 h-8 rounded-full border border-slate-300 font-bold inline-flex items-center justify-center cursor-pointer hover:border-[#FC8019] disabled:opacity-40 disabled:cursor-not-allowed" disabled={line.quantity <= 1}>−</button>
                              <span className="min-w-[20px] text-center text-sm font-bold tabular-nums">{line.quantity}</span>
                              <button type="button" onClick={() => updateQty(line.menuItemId, line.quantity + 1)} aria-label={t('dish.increase')} className="w-8 h-8 rounded-full border border-slate-300 font-bold inline-flex items-center justify-center cursor-pointer hover:border-[#FC8019] disabled:opacity-40 disabled:cursor-not-allowed" disabled={line.quantity >= 10}>+</button>
                            </div>
                            <Money paise={line.pricePaise * line.quantity} className="text-sm font-bold" />
                          </div>
                          {!line.available && (
                            <button type="button" onClick={() => remove(line.menuItemId)} className="text-xs font-bold text-red-700 hover:underline cursor-pointer min-h-[28px]">
                              {t('cart.removeItem')}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {groups.length > 1 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#535665]">{t('cart.subtotal')}</span>
                      <Money paise={group.subtotalPaise} className="text-sm font-bold" />
                    </div>
                  )}
                </section>
              ))}
              <div className="flex items-center justify-between border-t border-slate-200 mt-4 pt-3">
                <span className="text-sm font-bold text-[#535665]">{t('cart.subtotal')}</span>
                <Money paise={subtotalPaise} className="text-base font-extrabold" />
              </div>
              <div className="flex justify-end pt-3">
                <Button disabled={!cart.lines.every((l) => l.available)} onClick={() => goStep('fulfillment')}>
                  <span className="inline-flex items-center gap-1.5">{t('common.continue')} <ArrowRight className="w-4 h-4" aria-hidden /></span>
                </Button>
              </div>
              {!cart.lines.every((l) => l.available) && (
                <p className="text-xs font-semibold text-[#B54708] pt-2">{t('checkout.removeUnavailable')}</p>
              )}
            </Card>
          )}

          {step === 'fulfillment' && (
            <Card>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label={t('checkout.fulfillment')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fulfillment === 'STANDARD'}
                  onClick={() => setFulfillment('STANDARD')}
                  className={`rounded-2xl border-2 p-4 text-left cursor-pointer transition-colors min-h-[88px] ${fulfillment === 'STANDARD' ? 'border-[#FC8019] bg-[#FFF4EB]' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <p className="text-sm font-bold text-[#171A29] inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" aria-hidden /> {t('checkout.standard')}</p>
                  <p className="text-xs text-[#686B78] pt-1">{t('checkout.standardBody')}</p>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fulfillment === 'CAMPUS_SLOT'}
                  onClick={() => setFulfillment('CAMPUS_SLOT')}
                  className={`rounded-2xl border-2 p-4 text-left cursor-pointer transition-colors min-h-[88px] ${fulfillment === 'CAMPUS_SLOT' ? 'border-[#FC8019] bg-[#FFF4EB]' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <p className="text-sm font-bold text-[#171A29]">{t('checkout.campusSlot')}</p>
                  <p className="text-xs text-[#686B78] pt-1">{t('checkout.campusSlotBody')}</p>
                </button>
              </div>
              {fulfillment === 'CAMPUS_SLOT' && (
                <div className="pt-4 space-y-2">
                  {slots.length === 0 ? (
                    <p className="text-xs font-semibold text-[#B54708]">{t('checkout.noSlots')}</p>
                  ) : (
                    <Field label={t('checkout.chooseSlot')}>
                      <select
                        value={slotId}
                        onChange={(e) => setSlotId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[44px]"
                      >
                        <option value="">{t('checkout.chooseSlotPh')}</option>
                        {slots.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.mealType} · {s.startTime}–{s.endTime} · {t('checkout.cutoff')} {s.cutoffTime}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  {selectedSlot && (
                    <p className="text-xs text-[#535665]">
                      {t('checkout.slotFee')}: <Money paise={selectedSlot.feePaise} className="font-bold" />
                    </p>
                  )}
                  {slotConflicts.length > 0 && (
                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                      {t('checkout.slotMismatch', { items: slotConflicts.map((l) => l.name).join(', ') })}
                    </p>
                  )}
                  <p className="text-[11px] text-[#686B78]">{t('checkout.slotMealNote')}</p>
                </div>
              )}
              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => goStep('cart')}>
                  <span className="inline-flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" aria-hidden /> {t('common.back')}</span>
                </Button>
                <Button disabled={(fulfillment === 'CAMPUS_SLOT' && !selectedSlot) || slotConflicts.length > 0} onClick={() => goStep('contact')}>
                  <span className="inline-flex items-center gap-1.5">{t('common.continue')} <ArrowRight className="w-4 h-4" aria-hidden /></span>
                </Button>
              </div>
            </Card>
          )}

          {step === 'contact' && (
            <Card>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t('checkout.contactName')} error={contactName.trim() ? null : t('checkout.required')}>
                  <input value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={80} autoComplete="name" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                </Field>
                <Field label={t('checkout.phone')} hint={t('checkout.phoneHint')} error={phone.trim() && !PHONE_RE.test(phone.trim()) ? t('checkout.phoneInvalid') : null}>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="9876543210" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                </Field>
              </div>
              {fulfillment === 'STANDARD' ? (
                <div className="pt-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171A29]">{t('checkout.addressTitle')}</h3>
                    <Button variant="outline" onClick={useLocation}>
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <LocateFixed className="w-4 h-4" aria-hidden /> {t('checkout.useLocation')}
                      </span>
                    </Button>
                  </div>
                  {geoState === 'locating' && <p role="status" className="text-xs text-[#535665]">{t('checkout.locating')}</p>}
                  {geoState === 'denied' && <p role="status" className="text-xs font-semibold text-[#B54708]">{t('checkout.geoDenied')}</p>}
                  {geoState === 'unavailable' && <p role="status" className="text-xs font-semibold text-[#B54708]">{t('checkout.geoUnsupported')}</p>}
                  {geoState === 'error' && <p role="status" className="text-xs font-semibold text-[#B54708]">{t('checkout.geoError')}</p>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label={t('checkout.addrLabel')}>
                      <select value={address.label} onChange={(e) => setAddress((a) => ({ ...a, label: e.target.value as AddressDraft['label'] }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[44px]">
                        <option value="HOSTEL">{t('checkout.hostel')}</option>
                        <option value="HOME">{t('checkout.home')}</option>
                        <option value="OTHER">{t('checkout.other')}</option>
                      </select>
                    </Field>
                    <Field label={t('checkout.house')} error={address.house.trim() ? null : t('checkout.required')}>
                      <input value={address.house} onChange={(e) => setAddress((a) => ({ ...a, house: e.target.value }))} maxLength={120} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.street')} error={address.street.trim() ? null : t('checkout.required')}>
                      <input value={address.street} onChange={(e) => setAddress((a) => ({ ...a, street: e.target.value }))} maxLength={160} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.locality')} error={address.locality.trim() ? null : t('checkout.required')}>
                      <input value={address.locality} onChange={(e) => setAddress((a) => ({ ...a, locality: e.target.value }))} maxLength={120} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.city')} error={address.city.trim() ? null : t('checkout.required')}>
                      <input value={address.city} onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))} maxLength={80} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.state')} error={address.state.trim() ? null : t('checkout.required')}>
                      <input value={address.state} onChange={(e) => setAddress((a) => ({ ...a, state: e.target.value }))} maxLength={80} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.postalCode')} error={address.postalCode.trim() && !PIN_RE.test(address.postalCode.trim()) ? t('checkout.pinInvalid') : null}>
                      <input value={address.postalCode} onChange={(e) => setAddress((a) => ({ ...a, postalCode: e.target.value }))} inputMode="numeric" maxLength={6} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                    <Field label={t('checkout.landmark')}>
                      <input value={address.landmark} onChange={(e) => setAddress((a) => ({ ...a, landmark: e.target.value }))} maxLength={160} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                    </Field>
                  </div>
                  <Field label={t('checkout.instructions')}>
                    <input value={address.instructions} onChange={(e) => setAddress((a) => ({ ...a, instructions: e.target.value }))} maxLength={300} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px]" />
                  </Field>
                </div>
              ) : (
                <p className="text-xs text-[#686B78] pt-3">{t('checkout.pickupNoAddress')}</p>
              )}
              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => goStep('fulfillment')}>
                  <span className="inline-flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" aria-hidden /> {t('common.back')}</span>
                </Button>
                <Button disabled={!contactValid || !addressValid} onClick={() => goStep('pay')}>
                  <span className="inline-flex items-center gap-1.5">{t('common.continue')} <ArrowRight className="w-4 h-4" aria-hidden /></span>
                </Button>
              </div>
            </Card>
          )}

          {step === 'pay' && (
            <Card>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-[#535665]">{t('cart.subtotal')}</span><Money paise={subtotalPaise} className="font-bold" /></div>
                <div className="flex justify-between"><span className="text-[#535665]">{t('checkout.fee')}</span><Money paise={feePaise} className="font-bold" /></div>
                <div className="flex justify-between border-t border-slate-200 pt-2"><span className="font-bold">{t('checkout.total')}</span><Money paise={totalPaise} className="font-extrabold text-base" /></div>
                <p className="text-[11px] text-[#686B78]">{t('checkout.serverVerified')}</p>
              </div>
              <div className="pt-4 space-y-3">
                {methods.length === 0 ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-sm">
                    <p className="font-bold text-amber-900">{t('checkout.noMethod')}</p>
                    <Button
                      variant="outline"
                      loading={phase2.busy}
                      loadingLabel={t('checkout.creatingMethod')}
                      onClick={() => phase2.createMethod({ methodType: 'DEMO_WALLET', nickname: t('checkout.demoWalletName') })}
                    >
                      {t('checkout.createDemoWallet')}
                    </Button>
                  </div>
                ) : (
                  <Field label={t('checkout.method')}>
                    <select value={methodId} onChange={(e) => setMethodId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[44px]">
                      {methods.map((m) => (
                        <option key={m._id} value={m._id}>{m.nickname} · {methodTypeLabel(t, m.methodType)}</option>
                      ))}
                    </select>
                  </Field>
                )}
                {methodId && (
                  <MandatePanel
                    phase2={phase2}
                    methods={methods}
                    methodId={methodId}
                    onSelectMethod={setMethodId}
                  />
                )}
                <Field label={t('checkout.coupon')} hint={t('checkout.couponHint')} error={couponServerError}>
                  <input value={coupon} onChange={(e) => { setCoupon(e.target.value); if (couponServerError) setCouponServerError(null); }} maxLength={32} placeholder="STREAK7" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] bg-white min-h-[44px] uppercase" />
                </Field>
              </div>
              {placeError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 mt-4 space-y-1">
                  <p className="font-semibold">{placeError.message}</p>
                  {placeError.details.length > 0 && (
                    <ul className="list-disc pl-4 space-y-0.5">
                      {placeError.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex flex-col sm:flex-row justify-between gap-2 pt-4">
                <Button variant="outline" onClick={() => goStep('contact')}>
                  <span className="inline-flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" aria-hidden /> {t('common.back')}</span>
                </Button>
                <Button loading={placing} loadingLabel={t('checkout.placing')} disabled={!canPlace} onClick={placeOrder}>
                  {t('checkout.placeOrder')}
                </Button>
              </div>
              {mState === 'none' && methodId && (
                <p className="text-xs font-semibold text-[#B54708] pt-2">{t('checkout.mandateRequired')}</p>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function MandatePanel({ phase2, methods, methodId, onSelectMethod }: {
  phase2: Phase2;
  methods: Array<{ _id: string; nickname: string; methodType: string }>;
  methodId: string;
  onSelectMethod: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [consent, setConsent] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const mandate = phase2.mandate.data;
  const state = mandateUiState({ mandate, loading: phase2.mandate.loading, error: phase2.mandate.error, methodId });
  const resolvedMethodName = mandateMethodName(mandate, methods, (type) => methodTypeLabel(t, type));
  const mandateMethodLabel = resolvedMethodName || t('checkout.unknownMethod');

  const createFor = (id: string) => phase2.createMandate({
    paymentMethodId: id,
    perOrderCapPaise: 50000, dailyCapPaise: 100000, weeklyCapPaise: 500000, monthlyCapPaise: 1500000,
    consentVersion: 'mandate-demo-v1', consentConfirmed: true,
  });

  if (state === 'loading') {
    return <p role="status" className="text-xs text-[#535665]">{t('checkout.mandateLoading')}</p>;
  }

  if (state === 'error') {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-2 text-sm">
        <p className="text-xs font-semibold text-red-800">{phase2.mandate.error}</p>
        <Button variant="outline" loading={phase2.busy} loadingLabel={t('common.loading')} onClick={() => phase2.reload()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  if (state === 'active-match' && mandate) {
    if (!resolvedMethodName) {
      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-1 text-sm">
          <p className="font-bold text-red-900">{t('checkout.mandateMethodGoneTitle')}</p>
          <p className="text-xs text-red-900">{t('checkout.mandateMethodGoneBody')}</p>
        </div>
      );
    }
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-4 space-y-1 text-sm">
        <p className="font-bold text-green-900">{t('checkout.mandateActiveTitle')}</p>
        <p className="text-xs text-green-900">
          {mandateMethodLabel} · <Money paise={mandate.perOrderCapPaise} />/{t('checkout.perOrder')} · <Money paise={mandate.dailyCapPaise} />/{t('checkout.perDay')}
        </p>
      </div>
    );
  }

  if (state === 'active-other-method' && mandate) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-sm">
        <p className="font-bold text-amber-900">{t('checkout.mandateOtherTitle')}</p>
        <p className="text-xs text-amber-900">{t('checkout.mandateOtherBody', { method: mandateMethodLabel })}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={phase2.busy} onClick={() => onSelectMethod(mandateMethodId(mandate))}>
            {t('checkout.useMandateMethod')}
          </Button>
          <Button variant="outline" disabled={phase2.busy} onClick={() => setConfirmRevoke(true)}>
            {t('checkout.revokeAndSwitch')}
          </Button>
        </div>
        {confirmRevoke && (
          <ConfirmDialog
            title={t('checkout.revokeTitle')}
            body={t('checkout.revokeBody', { method: mandateMethodLabel })}
            confirmLabel={t('checkout.revokeConfirm')}
            cancelLabel={t('common.cancel')}
            danger
            busy={phase2.busy}
            onConfirm={async () => {
              const ok = await phase2.mandateAction(mandate._id, 'revoke');
              if (ok) setConfirmRevoke(false);
            }}
            onCancel={() => setConfirmRevoke(false)}
          />
        )}
      </div>
    );
  }

  if (state === 'suspended' && mandate) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-sm">
        <p className="font-bold text-amber-900">{t('checkout.mandateSuspendedTitle')}</p>
        <p className="text-xs text-amber-900">{t('checkout.mandateSuspendedBody', { method: mandateMethodLabel })}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={phase2.busy}
            loading={phase2.busy}
            loadingLabel={t('checkout.resuming')}
            onClick={() => phase2.mandateAction(mandate._id, 'activate')}
          >
            {t('checkout.resumeMandate')}
          </Button>
          <Button variant="outline" disabled={phase2.busy} onClick={() => setConfirmRevoke(true)}>
            {t('checkout.revokeMandate')}
          </Button>
        </div>
        {confirmRevoke && (
          <ConfirmDialog
            title={t('checkout.revokeTitle')}
            body={t('checkout.revokeBody', { method: mandateMethodLabel })}
            confirmLabel={t('checkout.revokeConfirm')}
            cancelLabel={t('common.cancel')}
            danger
            busy={phase2.busy}
            onConfirm={async () => {
              const ok = await phase2.mandateAction(mandate._id, 'revoke');
              if (ok) setConfirmRevoke(false);
            }}
            onCancel={() => setConfirmRevoke(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
      <p className="font-bold text-[#171A29]">{t('checkout.mandateTitle')}</p>
      <p className="text-xs text-[#535665]">{t('checkout.mandateBody')}</p>
      <label className="flex items-start gap-2 text-xs text-[#535665] cursor-pointer min-h-[32px]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="w-4 h-4 mt-0.5 accent-orange-600 cursor-pointer" />
        {t('checkout.mandateConsent')}
      </label>
      <Button
        variant="outline"
        disabled={!consent || phase2.busy}
        loading={phase2.busy}
        loadingLabel={t('checkout.creatingMandate')}
        onClick={() => createFor(methodId)}
      >
        {t('checkout.createMandate')}
      </Button>
    </div>
  );
}
