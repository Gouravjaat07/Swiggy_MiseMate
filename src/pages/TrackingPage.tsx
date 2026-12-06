import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Package, RefreshCw, XCircle } from 'lucide-react';
import type { MockPaymentDto, OrderDto, OrderEventDto } from '../api/phase2.types';
import { cancelOrder, getOrder, getTimeline, advanceOrder } from '../api/orders.api';
import { useTranslation } from '../i18n/useTranslation';
import type { Phase2 } from '../hooks/usePhase2';
import { resolveApiError } from '../app/errors';
import { mealTypeLabel, statusLabel } from '../app/labels';
import { formatDate, formatDateTime } from '../app/format';
import type { RouteId } from '../app/router';
import { Button, Card, ConfirmDialog, DemoBanner, ErrorState, LoadingState, Money, PageHeader, StatusBadge, StatusTimeline, statusToneFor } from '../app/ui';
import { courierFraction } from '../app/mapModel';
import { DeliveryMap } from '../components/DeliveryMap';

const TERMINAL = ['DELIVERED', 'CANCELLED', 'VALIDATION_FAILED', 'PAYMENT_FAILED', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE'];
const CANCELLABLE = ['CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CONFIRMED'];

interface RefundInfo {
  refundReference?: string;
  amountPaise?: number;
  status?: string;
}

export function TrackingPage({ orderId, phase2, go }: {
  orderId: string;
  phase2: Phase2;
  go: (id: RouteId, param?: string) => void;
}) {
  const { t } = useTranslation();
  const [order, setOrder] = useState<(OrderDto & { payment: MockPaymentDto | null }) | null>(null);
  const [events, setEvents] = useState<OrderEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [refund, setRefund] = useState<RefundInfo | null>(null);
  const [advancing, setAdvancing] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const [detail, timeline] = await Promise.all([getOrder(orderId), getTimeline(orderId)]);
      setOrder(detail as OrderDto & { payment: MockPaymentDto | null });
      setEvents(timeline.events);
    } catch (err) {
      setError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  // Gentle polling while the order is active; stops at terminal states.
  useEffect(() => {
    if (!order || TERMINAL.includes(order.status)) return;
    const timer = window.setInterval(() => load(true), 20000);
    return () => window.clearInterval(timer);
  }, [order, load]);

  const doCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const out = await cancelOrder(orderId) as { order: OrderDto; refund?: RefundInfo | null };
      setRefund(out.refund || null);
      setConfirmCancel(false);
      await load(true);
      await phase2.reload();
    } catch (err) {
      setCancelError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setCancelling(false);
    }
  };

  const doAdvance = async () => {
    setAdvancing(true);
    setCancelError(null);
    try {
      await advanceOrder(orderId);
      await load(true);
      await phase2.reload();
    } catch (err) {
      setCancelError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setAdvancing(false);
    }
  };

  // Stable coordinate identities: the map refetches routes only when the
  // order's locations actually change, not on every parent render. Labels
  // attach at render so locale switches update tooltips without refetching.
  // These memos run unconditionally (order may be null while loading).
  const mapOriginLoc = useMemo(() => order?.restaurantLocation ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order?._id, order?.restaurantLocation]);
  const mapDestLoc = useMemo(() => {
    if (!order) return null;
    if (order.deliveryMode === 'CAMPUS_SLOT' && order.pickupLocation) return { point: order.pickupLocation, pickup: true };
    if (order.campusLocation) return { point: order.campusLocation, pickup: false };
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?._id, order?.deliveryMode, order?.pickupLocation, order?.campusLocation]);

  if (loading) return <LoadingState label={t('common.loadingData')} lines={4} />;
  if (error) {
    return (
      <div className="space-y-5">
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => load()} />
      </div>
    );
  }
  if (!order) return null;

  const terminal = TERMINAL.includes(order.status);
  const failed = ['VALIDATION_FAILED', 'PAYMENT_FAILED', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE', 'CANCELLED'].includes(order.status);
  const canCancel = CANCELLABLE.includes(order.status);
  const lines = order.lines && order.lines.length > 0
    ? order.lines
    : [{ menuItemId: '', name: order.itemSnapshot.name, restaurantName: order.itemSnapshot.restaurantName, unitPricePaise: order.unitPricePaise, quantity: order.quantity, lineTotalPaise: order.unitPricePaise * order.quantity }];
  const pickupCode = order.batchId ? phase2.pickupCodes[`${order.batchId}:${order._id}`] : undefined;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => go('orders')}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[32px]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden /> {t('track.backToOrders')}
      </button>
      <PageHeader
        title={t('track.title', { ref: order.reference })}
        subtitle={`${order.itemSnapshot.restaurantName} · ${formatDate(order.serviceDate)} · ${mealTypeLabel(t, order.mealType)}`}
        actions={
          <Button variant="outline" onClick={() => load(true)} loading={refreshing} loadingLabel={t('track.refreshing')}>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4" aria-hidden /> {t('track.refresh')}
            </span>
          </Button>
        }
      />
      <DemoBanner text={t('demo.commerce')} />

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={statusToneFor(order.status)}>{statusLabel(t, order.status)}</StatusBadge>
        <StatusBadge tone="neutral">{order.deliveryMode === 'CAMPUS_SLOT' ? t('checkout.campusSlot') : t('checkout.standard')}</StatusBadge>
        {order.payment && <StatusBadge tone="info">{t('track.payment')}: {statusLabel(t, order.payment.status)}</StatusBadge>}
        {order.orderKind === 'DIRECT' && <StatusBadge tone="neutral">{t('track.directOrder')}</StatusBadge>}
      </div>

      <Card>
        <DeliveryMap
          origin={mapOriginLoc ? { ...mapOriginLoc, label: order.restaurantDisplayName || order.itemSnapshot.restaurantName } : null}
          destination={mapDestLoc ? { ...mapDestLoc.point, label: mapDestLoc.pickup ? (order.pickupName || '') : t('track.demoDestination') } : null}
          frac={courierFraction(order.status)}
          failed={failed}
          courierLabel={t('track.demoCourier')}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="text-sm font-bold text-[#171A29] pb-2">{t('track.summary')}</h2>
          <ul className="space-y-2 text-sm">
            {lines.map((l, i) => (
              <li key={`${l.menuItemId}-${i}`} className="flex justify-between gap-3">
                <span className="text-[#535665]">{l.quantity} × {l.name}</span>
                <Money paise={l.lineTotalPaise} className="font-bold shrink-0" />
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-200 mt-3 pt-3 space-y-1.5 text-sm">
            {order.feePaise > 0 && (
              <div className="flex justify-between"><span className="text-[#535665]">{t('checkout.fee')}</span><Money paise={order.feePaise} className="font-bold" /></div>
            )}
            {order.discountPaise > 0 && (
              <div className="flex justify-between"><span className="text-[#535665]">{t('track.discount')}</span><span className="font-bold text-green-700">−<Money paise={order.discountPaise} /></span></div>
            )}
            <div className="flex justify-between"><span className="font-bold">{t('checkout.total')}</span><Money paise={order.totalPaise} className="font-extrabold" /></div>
          </div>
          {order.contactSnapshot && (
            <p className="text-xs text-[#686B78] pt-3">
              {order.contactSnapshot.name} · {order.contactSnapshot.phone}
            </p>
          )}
          {order.addressSnapshot && (
            <p className="text-xs text-[#686B78] pt-1">
              {order.addressSnapshot.house}, {order.addressSnapshot.street}, {order.addressSnapshot.locality}, {order.addressSnapshot.city} {order.addressSnapshot.postalCode}
            </p>
          )}
          {pickupCode && (
            <p className="text-xs font-bold text-[#171A29] pt-3">
              {t('track.pickupCode')}: <span className="tabular-nums tracking-widest">{pickupCode}</span>
            </p>
          )}
        </Card>
        <Card>
          <h2 className="text-sm font-bold text-[#171A29] pb-2">{t('track.timeline')}</h2>
          <StatusTimeline
            items={events.map((e, i) => ({
              key: e._id || String(i),
              label: statusLabel(t, e.eventType),
              detail: `${e.fromState ? `${statusLabel(t, e.fromState)} → ` : ''}${statusLabel(t, e.toState)}${e.message ? ` — ${e.message}` : ''}`,
              at: formatDateTime(e.createdAt),
              state: (/FAIL|CANCEL/.test(e.toState) ? 'failed' : 'done') as 'done' | 'failed',
            }))}
          />
        </Card>
      </div>

      {refund && (
        <Card>
          <h2 className="text-sm font-bold text-[#171A29] pb-2">{t('track.refundTitle')}</h2>
          <p className="text-sm text-[#535665]">
            {refund.refundReference} · <Money paise={refund.amountPaise || 0} className="font-bold" />{refund.status ? ` · ${statusLabel(t, refund.status)}` : ''}
          </p>
          <p className="text-[11px] font-bold text-[#B54708] pt-1">{t('demo.refund')}</p>
        </Card>
      )}

      {cancelError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {cancelError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {canCancel && (
          <Button variant="danger-outline" onClick={() => setConfirmCancel(true)}>
            <span className="inline-flex items-center gap-1.5">
              <XCircle className="w-4 h-4" aria-hidden /> {t('track.cancelOrder')}
            </span>
          </Button>
        )}
        {!terminal && (
          <Button variant="outline" loading={advancing} loadingLabel={t('track.advancing')} onClick={doAdvance}>
            <span className="inline-flex items-center gap-1.5">
              <Package className="w-4 h-4" aria-hidden /> {t('track.simulateStep')}
            </span>
          </Button>
        )}
      </div>
      {!terminal && <p className="text-[11px] text-[#686B78]">{t('track.simulateNote')}</p>}

      {confirmCancel && (
        <ConfirmDialog
          title={t('track.cancelTitle')}
          body={t('track.cancelBody', { ref: order.reference })}
          confirmLabel={t('track.cancelConfirm')}
          cancelLabel={t('common.cancel')}
          danger
          busy={cancelling}
          onConfirm={doCancel}
          onCancel={() => setConfirmCancel(false)}
        />
      )}
    </div>
  );
}
