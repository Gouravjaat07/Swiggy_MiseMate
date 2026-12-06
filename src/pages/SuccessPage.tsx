import React, { useEffect, useRef, useState } from 'react';
import { Check, Volume2, VolumeX } from 'lucide-react';
import type { OrderDto } from '../api/phase2.types';
import { getOrder, listOrders } from '../api/orders.api';
import { useTranslation } from '../i18n/useTranslation';
import { resolveApiError } from '../app/errors';
import { statusLabel } from '../app/labels';
import { isMuted, playConfirmationChime, setMuted, type ChimeResult } from '../app/chime';
import type { RouteId } from '../app/router';
import { Button, DemoBanner, ErrorState, LoadingState, Money } from '../app/ui';

export function SuccessPage({ orderId, go }: { orderId: string; go: (id: RouteId, param?: string) => void }) {
  const { t } = useTranslation();
  const isGroup = orderId.startsWith('group:');
  const groupId = isGroup ? orderId.slice('group:'.length) : '';
  const [order, setOrder] = useState<(OrderDto & { payment: unknown }) | null>(null);
  const [groupOrders, setGroupOrders] = useState<OrderDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [chime, setChime] = useState<ChimeResult | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const chimedFor = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        if (isGroup) {
          const data = await listOrders({ groupId, limit: '10' }, controller.signal);
          if (!controller.signal.aborted) setGroupOrders(data.items);
        } else {
          const data = await getOrder(orderId, controller.signal);
          if (!controller.signal.aborted) setOrder(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(t(resolveApiError(err).key as 'errors.generic'));
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // Play exactly once per confirmed order — never on refetch/re-render.
  useEffect(() => {
    const key = isGroup ? (groupOrders.length > 0 ? groupId : null) : order?._id;
    if (!key || chimedFor.current === key) return;
    chimedFor.current = key;
    playConfirmationChime().then(setChime);
  }, [order, groupOrders, isGroup, groupId]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  if (error) {
    return (
      <div className="space-y-5">
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => go('orders')} />
      </div>
    );
  }

  if (!order && !isGroup) {
    return <LoadingState label={t('common.loadingData')} lines={3} />;
  }
  if (isGroup && groupOrders.length === 0 && !error) {
    return <LoadingState label={t('common.loadingData')} lines={3} />;
  }

  const payment = order ? (order.payment as { status?: string; reference?: string } | null) : null;

  if (isGroup) {
    const groupTotal = groupOrders.reduce((n, o) => n + (o.totalPaise || 0), 0);
    return (
      <div className="rounded-3xl bg-gradient-to-b from-green-600 to-green-700 text-white p-6 sm:p-10 space-y-5 text-center">
        <div className="mx-auto w-20 h-20 rounded-full bg-white flex items-center justify-center motion-safe:animate-[pop_0.4s_ease-out]">
          <Check className="w-10 h-10 text-green-600" strokeWidth={3} aria-hidden />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('success.title')}</h1>
          <p className="text-sm text-green-100">{t('success.groupOrders', { count: groupOrders.length })}</p>
        </div>
        <div className="max-w-md mx-auto space-y-3 text-left">
          {groupOrders.map((child) => (
            <div key={child._id} className="bg-white/10 rounded-2xl p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-green-100">{t('success.reference')}</span>
                <span className="font-bold tabular-nums">{child.reference}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-green-100">{t('success.amount')}</span>
                <span className="font-bold"><Money paise={child.totalPaise} /></span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-green-100">{t('success.status')}</span>
                <span className="font-bold">{statusLabel(t, child.status)}</span>
              </div>
              <Button variant="outline" onClick={() => go('track', child._id)}>
                {t('success.viewOrder')}
              </Button>
            </div>
          ))}
          <div className="flex justify-between gap-3 bg-white/10 rounded-2xl p-4 text-sm">
            <span className="font-bold">{t('checkout.total')}</span>
            <Money paise={groupTotal} className="font-extrabold text-base" />
          </div>
        </div>
        <DemoBanner text={t('demo.commerce')} />
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <Button variant="outline" onClick={() => go('orders')}>
            {t('nav.orders')}
          </Button>
          <Button variant="outline" onClick={() => go('home')}>
            {t('success.backHome')}
          </Button>
        </div>
      </div>
    );
  }

  if (!order) {
    return <LoadingState label={t('common.loadingData')} lines={3} />;
  }

  return (
    <div className="rounded-3xl bg-gradient-to-b from-green-600 to-green-700 text-white p-6 sm:p-10 space-y-5 text-center">
      <div className="mx-auto w-20 h-20 rounded-full bg-white flex items-center justify-center motion-safe:animate-[pop_0.4s_ease-out]">
        <Check className="w-10 h-10 text-green-600" strokeWidth={3} aria-hidden />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('success.title')}</h1>
        <p className="text-sm text-green-100">{t('success.subtitle')}</p>
      </div>
      <dl className="max-w-md mx-auto bg-white/10 rounded-2xl p-4 space-y-2 text-sm text-left">
        <div className="flex justify-between gap-3">
          <dt className="text-green-100">{t('success.reference')}</dt>
          <dd className="font-bold tabular-nums">{order.reference}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-green-100">{t('success.amount')}</dt>
          <dd className="font-bold"><Money paise={order.totalPaise} /></dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-green-100">{t('success.payment')}</dt>
          <dd className="font-bold">{payment?.status ? statusLabel(t, payment.status) : '—'}{payment?.reference ? ` · ${payment.reference}` : ''}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-green-100">{t('success.fulfillment')}</dt>
          <dd className="font-bold">{order.deliveryMode === 'CAMPUS_SLOT' ? t('checkout.campusSlot') : t('checkout.standard')}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-green-100">{t('success.status')}</dt>
          <dd className="font-bold">{statusLabel(t, order.status)}</dd>
        </div>
      </dl>
      <DemoBanner text={t('demo.commerce')} />
      {(chime === 'blocked' || chime === 'unsupported') && (
        <div>
          <Button variant="outline" onClick={() => playConfirmationChime().then(setChime)}>
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" aria-hidden /> {t('success.playSound')}
            </span>
          </Button>
        </div>
      )}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
        <Button variant="outline" onClick={() => go('track', order._id)}>
          {t('success.viewOrder')}
        </Button>
        <Button variant="outline" onClick={() => go('home')}>
          {t('success.backHome')}
        </Button>
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          aria-label={t('success.muteToggle')}
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" aria-hidden /> : <Volume2 className="w-5 h-5" aria-hidden />}
        </button>
      </div>
    </div>
  );
}
