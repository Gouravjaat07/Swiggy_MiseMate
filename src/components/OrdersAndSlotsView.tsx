import React, { useEffect, useState } from 'react';
import { CreditCard, MapPin, Package, ShieldAlert } from 'lucide-react';
import { formatInr } from '../app/format';
import { mealTypeLabel, methodTypeLabel, statusLabel } from '../app/labels';
import { formatDate } from '../app/format';
import { useTranslation } from '../i18n/useTranslation';
import type { Phase2 } from '../hooks/usePhase2';
import { mandateMethodName, mandateUiState } from '../app/selectors';
import { ConfirmDialog } from '../app/ui';
import { getTimeline } from '../api/orders.api';
import type { OrderEventDto } from '../api/phase2.types';

export interface OrderTarget {
  planId: string;
  mealSlotId: string;
  dateLabel: string;
  mealType: string;
  itemName: string;
  pricePaise: number;
}

export type OrdersSection = 'payments' | 'autoorder' | 'order' | 'orders' | 'slots' | 'payhistory';

const ALL_SECTIONS: OrdersSection[] = ['payments', 'autoorder', 'order', 'orders', 'slots', 'payhistory'];

interface OrdersAndSlotsViewProps {
  phase2: Phase2;
  orderTargets: OrderTarget[];
  /** Render only the given workspace sections (defaults to all). */
  sections?: OrdersSection[];
}

type PendingConfirm =
  | { kind: 'revoke' }
  | { kind: 'disable' }
  | { kind: 'leave'; slotId: string; orderId: string }
  | { kind: 'cancel'; orderId: string };

const btn = 'min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50';
const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 bg-white text-[#171A29]';

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
      <h2 className="text-base font-bold text-[#171A29]">{title}</h2>
      {children}
    </section>
  );
}

export function OrdersAndSlotsView({ phase2, orderTargets, sections = ALL_SECTIONS }: OrdersAndSlotsViewProps) {
  const { t } = useTranslation();
  const show = (s: OrdersSection) => sections.includes(s);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  const runConfirm = () => {
    if (!confirm) return;
    if (confirm.kind === 'revoke' && mandate) phase2.mandateAction(mandate._id, 'revoke');
    if (confirm.kind === 'disable') phase2.disableAutoOrder();
    if (confirm.kind === 'leave') phase2.leaveSlot(confirm.slotId, confirm.orderId);
    if (confirm.kind === 'cancel') phase2.cancelOrder(confirm.orderId);
    setConfirm(null);
  };
  const confirmCopy = (kind: PendingConfirm['kind']) => {
    switch (kind) {
      case 'revoke':
        return { title: t('confirm.revokeTitle'), body: t('confirm.revokeBody'), confirm: t('pay.revoke'), danger: true };
      case 'disable':
        return { title: t('confirm.disableTitle'), body: t('confirm.disableBody'), confirm: t('auto.disable') };
      case 'leave':
        return { title: t('confirm.leaveTitle'), body: t('confirm.leaveBody'), confirm: t('slots.leave') };
      case 'cancel':
        return { title: t('confirm.cancelTitle'), body: t('confirm.cancelBody'), confirm: t('orders.cancel'), danger: true };
    }
  };
  const [methodType, setMethodType] = useState<'DEMO_WALLET' | 'DEMO_UPI'>('DEMO_WALLET');
  const [nickname, setNickname] = useState('');
  const [caps, setCaps] = useState({ perOrder: '120', daily: '300', weekly: '1500', monthly: '5000' });
  const [consent, setConsent] = useState(false);
  const [autoCaps, setAutoCaps] = useState({ perOrder: '120', daily: '300', weekly: '1500', monthly: '5000' });
  const [autoConsent, setAutoConsent] = useState(false);
  const [scenario, setScenario] = useState<'SUCCESS' | 'FAILURE' | 'PENDING'>('SUCCESS');
  const [targetIdx, setTargetIdx] = useState(0);
  const [methodIdx, setMethodIdx] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState<'STANDARD' | 'CAMPUS_SLOT'>('STANDARD');
  const [slotIdx, setSlotIdx] = useState(0);
  const [coupon, setCoupon] = useState('');
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<OrderEventDto[] | null>(null);
  const [joinOrder, setJoinOrder] = useState<Record<string, string>>({});
  const [verifyCode, setVerifyCode] = useState<Record<string, string>>({});
  const [refundAmt, setRefundAmt] = useState<Record<string, string>>({});
  const [expectNewMethod, setExpectNewMethod] = useState(false);

  const target = orderTargets[targetIdx];
  const safeMethodIdx = methodIdx < phase2.methods.data.length ? methodIdx : 0;
  const method = phase2.methods.data[safeMethodIdx];

  // Auto-select a freshly provisioned method (list is newest-first).
  useEffect(() => {
    if (expectNewMethod && phase2.methods.data.length > 0 && !phase2.busy) {
      setExpectNewMethod(false);
      setMethodIdx(0);
    }
  }, [expectNewMethod, phase2.methods.data.length, phase2.busy]);
  const mandate = phase2.mandate.data;
  const settings = phase2.autoOrder.data.settings;
  const rupees = (v: string) => Math.max(0, Math.round(Number(v) * 100) || 0);

  const toggleTimeline = async (orderId: string) => {
    if (expanded === orderId) {
      setExpanded(null);
      setTimeline(null);
      return;
    }
    setExpanded(orderId);
    try {
      const res = await getTimeline(orderId);
      setTimeline(res.events);
    } catch {
      setTimeline([]);
    }
  };

  return (
    <div className="space-y-5">
      <div role="note" className="rounded-2xl bg-[#171A29] text-white px-4 py-3 text-xs font-bold flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-[#FC8019] shrink-0" />
        {t('demo.banner')}
      </div>

      {/* Top Row: Payments/Mandate/Auto-Order + Place Order */}
      {(show('payments') || show('autoorder') || show('order')) && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {(show('payments') || show('autoorder')) && (
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#171A29] inline-flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#FC8019]" /> {show('payments') ? t('pay.title') : t('auto.title')}
          </h2>
          <p className="text-[11px] font-semibold text-[#B54708] bg-[#FFFAEB] border border-[#F79009]/40 rounded-xl px-3 py-2">
            {t('pay.simulatedNote')}
          </p>

          {show('payments') && (<>
          <div className="space-y-2">
            <div className="text-xs font-semibold">{t('pay.methods')}</div>
            {phase2.methods.data.length === 0 && <p className="text-xs text-[#686B78]">{t('pay.empty')}</p>}
            {phase2.methods.data.map((m) => (
              <div key={m._id} className="flex items-center justify-between rounded-xl bg-[#F5F6F8] px-3 py-2 text-xs">
                <span className="font-semibold">{m.nickname}</span>
                <span className="font-mono text-[#686B78]">{methodTypeLabel(t, m.methodType)} {m.maskedSuffix}</span>
              </div>
            ))}
            <div className="flex gap-2">
              <select value={methodType} onChange={(e) => setMethodType(e.target.value as 'DEMO_WALLET' | 'DEMO_UPI')} className={inputCls} aria-label={t('pay.type')}>
                <option value="DEMO_WALLET">{t('pay.methodDemoWallet')}</option>
                <option value="DEMO_UPI">{t('pay.methodDemoUpi')}</option>
              </select>
              <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={t('pay.nicknamePh')} className={inputCls} maxLength={60} />
              <button type="button" disabled={phase2.busy || !nickname.trim()} onClick={() => phase2.createMethod({ methodType, nickname: nickname.trim() })} className={`${btn} bg-[#171A29] text-white whitespace-nowrap`}>
                {t('pay.addMethod')}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-semibold">{t('pay.mandate')}</div>
            {!mandate ? (
              <div className="space-y-2">
                <p className="text-xs text-[#686B78]">{t('pay.noMandate')}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(['perOrder', 'daily', 'weekly', 'monthly'] as const).map((k) => (
                    <label key={k} className="block text-[#535665]">{t(`pay.${k}` as 'pay.daily')}
                      <input value={caps[k]} onChange={(e) => setCaps({ ...caps, [k]: e.target.value })} inputMode="numeric" className={inputCls} />
                    </label>
                  ))}
                </div>
                <label className="flex items-start gap-2 text-[11px] text-[#535665] cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-orange-600" />
                  <span>{t('pay.consentText')}</span>
                </label>
                <button
                  type="button"
                  disabled={phase2.busy || !consent || phase2.methods.data.length === 0}
                  onClick={() => phase2.createMandate({
                    paymentMethodId: phase2.methods.data[0]._id,
                    dailyCapPaise: rupees(caps.daily), weeklyCapPaise: rupees(caps.weekly),
                    monthlyCapPaise: rupees(caps.monthly), perOrderCapPaise: rupees(caps.perOrder),
                    consentVersion: 'mandate-demo-v1', consentConfirmed: true,
                  })}
                  className={`${btn} bg-[#FC8019] text-white`}
                >
                  {t('pay.createMandate')}
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#F5F6F8] px-3 py-2">
                  <span className="font-bold">{statusLabel(t, mandate.status)}</span>
                  <span className="font-mono tabular-nums">{formatInr(mandate.perOrderCapPaise)}{t('pay.perOrderSuffix')}</span>
                </div>
                <div className="flex gap-2">
                  {mandate.status === 'ACTIVE' && (
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.mandateAction(mandate._id, 'suspend')} className={`${btn} border border-slate-200`}>{t('pay.suspend')}</button>
                  )}
                  {mandate.status === 'SUSPENDED' && (
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.mandateAction(mandate._id, 'activate')} className={`${btn} border border-slate-200`}>{t('pay.activate')}</button>
                  )}
                  <button type="button" disabled={phase2.busy} onClick={() => setConfirm({ kind: 'revoke' })} className={`${btn} border border-red-200 text-red-700`}>{t('pay.revoke')}</button>
                </div>
              </div>
            )}
          </div>
          </>)}

          {show('autoorder') && (<>
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-semibold">{t('auto.title')} · {settings?.enabled ? t('auto.enabled') : t('auto.disabled')} · {t('auto.pendingJobs')}: {phase2.autoOrder.data.pendingJobs}</div>
            {!settings?.enabled ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(['perOrder', 'daily', 'weekly', 'monthly'] as const).map((k) => (
                    <label key={k} className="block text-[#535665]">{t(`pay.${k}` as 'pay.daily')}
                      <input value={autoCaps[k]} onChange={(e) => setAutoCaps({ ...autoCaps, [k]: e.target.value })} inputMode="numeric" className={inputCls} />
                    </label>
                  ))}
                </div>
                <label className="block text-xs text-[#535665]">{t('auto.scenario')}
                  <select value={scenario} onChange={(e) => setScenario(e.target.value as 'SUCCESS')} className={inputCls}>
                    <option value="SUCCESS">{t('auto.scenarioSuccess')}</option>
                    <option value="PENDING">{t('auto.scenarioPending')}</option>
                    <option value="FAILURE">{t('auto.scenarioFailure')}</option>
                  </select>
                </label>
                <label className="flex items-start gap-2 text-[11px] text-[#535665] cursor-pointer">
                  <input type="checkbox" checked={autoConsent} onChange={(e) => setAutoConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-orange-600" />
                  <span>{t('auto.consentText')}</span>
                </label>
                <button
                  type="button"
                  disabled={phase2.busy || !autoConsent || !mandate || mandate.status !== 'ACTIVE'}
                  onClick={() => mandate && phase2.enableAutoOrder({
                    mandateId: mandate._id, consentVersion: 'auto-order-demo-v1', consentConfirmed: true,
                    caps: { perOrderPaise: rupees(autoCaps.perOrder), dailyPaise: rupees(autoCaps.daily), weeklyPaise: rupees(autoCaps.weekly), monthlyPaise: rupees(autoCaps.monthly) },
                    paymentScenario: scenario,
                  })}
                  className={`${btn} bg-[#1BA672] text-white`}
                >
                  {t('auto.enable')}
                </button>
              </div>
            ) : (
              <button type="button" disabled={phase2.busy} onClick={() => setConfirm({ kind: 'disable' })} className={`${btn} border border-slate-200`}>
                {t('auto.disable')}
              </button>
            )}
          </div>
          </>)}
        </section>
        )}

        {show('order') && (<>
        {/* Place Order Runner */}
        <section className="lg:col-span-7 bg-[#171A29] text-white rounded-2xl p-5 space-y-4">
          <h2 className="text-base sm:text-lg font-bold">{t('orders.place')}</h2>
          {!target ? (
            <p className="text-sm text-slate-300">{t('orders.noTarget')}</p>
          ) : (
            <div className="space-y-3 text-sm">
              <label className="block text-xs text-slate-300">{t('catalog.meal')}
                <select value={targetIdx} onChange={(e) => setTargetIdx(Number(e.target.value))} className={`${inputCls} !bg-white/10 !text-white !border-white/20`}>
                  {orderTargets.map((o, i) => (
                    <option key={`${o.planId}:${o.mealSlotId}`} value={i} className="text-black">
                      {formatDate(o.dateLabel)} · {mealTypeLabel(t, o.mealType)} · {o.itemName} · {formatInr(o.pricePaise)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="block text-xs text-slate-300">{t('orders.method')}
                  {phase2.methods.loading ? (
                    <p className="pt-2 text-slate-400">{t('orders.methodsLoading')}</p>
                  ) : phase2.methods.error && phase2.methods.data.length === 0 ? (
                    <div className="pt-2 space-y-2">
                      <p className="text-amber-300">{phase2.methods.error}</p>
                      <button type="button" disabled={phase2.busy} onClick={() => phase2.reload()} className={`${btn} border border-white/20`}>
                        {t('common.retry')}
                      </button>
                    </div>
                  ) : phase2.methods.data.length === 0 ? (
                    <div className="pt-2 space-y-2">
                      <p className="text-slate-300">{t('orders.noMethodYet')}</p>
                      <button
                        type="button"
                        disabled={phase2.busy}
                        onClick={() => {
                          setExpectNewMethod(true);
                          phase2.createMethod({ methodType: 'DEMO_WALLET', nickname: t('orders.demoWalletName') });
                        }}
                        className={`${btn} bg-[#FC8019] hover:bg-[#E56E0C] text-white font-bold`}
                      >
                        {t('orders.addDemoMethod')}
                      </button>
                    </div>
                  ) : (
                    <select value={safeMethodIdx} onChange={(e) => setMethodIdx(Number(e.target.value))} aria-label={t('orders.method')} className={`${inputCls} !bg-white/10 !text-white !border-white/20`}>
                      {phase2.methods.data.map((m, i) => <option key={m._id} value={i} className="text-black">{m.nickname} · {methodTypeLabel(t, m.methodType)}</option>)}
                    </select>
                  )}
                </div>
                <label className="block text-xs text-slate-300">{t('orders.delivery')}
                  <select value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as 'STANDARD')} className={`${inputCls} !bg-white/10 !text-white !border-white/20`}>
                    <option value="STANDARD" className="text-black">{t('orders.standardMode')}</option>
                    <option value="CAMPUS_SLOT" className="text-black">{t('orders.campusMode')}</option>
                  </select>
                </label>
              </div>
              {deliveryMode === 'CAMPUS_SLOT' && (
                <label className="block text-xs text-slate-300">{t('orders.slot')}
                  <select value={slotIdx} onChange={(e) => setSlotIdx(Number(e.target.value))} className={`${inputCls} !bg-white/10 !text-white !border-white/20`}>
                    {phase2.slots.data.map((s, i) => (
                      <option key={s._id} value={i} className="text-black">
                        {formatDate(s.serviceDate)} · {mealTypeLabel(t, s.mealType)} · {s.startTime} · {formatInr(s.feePaise)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs text-slate-300">{t('orders.coupon')}
                  <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder={t('orders.couponPh')} className={`${inputCls} !bg-white/10 !text-white !border-white/20 placeholder:text-slate-400`} />
                </label>
                <label className="flex items-end gap-2 text-xs text-slate-300 pb-3 cursor-pointer">
                  <input type="checkbox" checked={simulateTimeout} onChange={(e) => setSimulateTimeout(e.target.checked)} className="w-4 h-4 accent-orange-500" />
                  {t('orders.simulateTimeout')}
                </label>
              </div>
              {method && mandateUiState({ mandate, loading: phase2.mandate.loading, error: phase2.mandate.error, methodId: method._id }) === 'none' && (
                <div className="rounded-xl bg-white/10 border border-white/20 p-3 space-y-2">
                  <p className="text-xs font-bold">{t('orders.mandateSetupTitle')}</p>
                  <p className="text-[11px] text-slate-300">{t('orders.mandateSetupBody')}</p>
                  <label className="flex items-start gap-2 text-[11px] text-slate-200 cursor-pointer">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-orange-500" />
                    <span>{t('pay.consentText')}</span>
                  </label>
                  <button
                    type="button"
                    disabled={phase2.busy || !consent}
                    onClick={() => phase2.createMandate({
                      paymentMethodId: method._id,
                      dailyCapPaise: rupees(caps.daily), weeklyCapPaise: rupees(caps.weekly),
                      monthlyCapPaise: rupees(caps.monthly), perOrderCapPaise: rupees(caps.perOrder),
                      consentVersion: 'mandate-demo-v1', consentConfirmed: true,
                    })}
                    className={`${btn} bg-[#FC8019] text-white`}
                  >
                    {t('pay.createMandate')}
                  </button>
                </div>
              )}
              {method && mandate && mandate.status === 'SUSPENDED' && (
                <div className="rounded-xl bg-white/10 border border-white/20 p-3 space-y-2">
                  <p className="text-xs font-bold">{t('checkout.mandateSuspendedTitle')}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.mandateAction(mandate._id, 'activate')} className={`${btn} bg-[#FC8019] text-white`}>
                      {t('checkout.resumeMandate')}
                    </button>
                    <button type="button" disabled={phase2.busy} onClick={() => setConfirm({ kind: 'revoke' })} className={`${btn} border border-white/20`}>
                      {t('checkout.revokeMandate')}
                    </button>
                  </div>
                </div>
              )}
              {method && mandate && mandate.status === 'ACTIVE' && mandateUiState({ mandate, loading: false, error: null, methodId: method._id }) === 'active-other-method' && (
                <p className="text-[11px] text-amber-300">{t('checkout.mandateOtherBody', { method: mandateMethodName(mandate, phase2.methods.data, (type) => methodTypeLabel(t, type)) || t('checkout.unknownMethod') })}</p>
              )}
              <button
                type="button"
                disabled={phase2.busy || !method || !mandate || mandate.status !== 'ACTIVE' || (deliveryMode === 'CAMPUS_SLOT' && phase2.slots.data.length === 0)}
                onClick={() => method && phase2.createOrder({
                  planId: target.planId, mealSlotId: target.mealSlotId, deliveryMode,
                  ...(deliveryMode === 'CAMPUS_SLOT' ? { deliverySlotId: phase2.slots.data[slotIdx]._id } : {}),
                  paymentMethodId: method._id,
                  ...(coupon.trim() ? { couponCode: coupon.trim() } : {}),
                  ...(simulateTimeout ? { submissionMode: 'SIMULATE_TIMEOUT' as const } : {}),
                })}
                className={`${btn} bg-[#FC8019] hover:bg-[#E56E0C] text-white font-bold`}
              >
                {phase2.busy ? t('orders.placing') : `${t('orders.place')} · ${formatInr(target.pricePaise)}`}
              </button>
              {(!method || !mandate) && <p className="text-xs text-amber-300">{!method ? t('orders.needMethod') : t('orders.needMandate')}</p>}
            </div>
          )}
        </section>
        </>)}
      </div>
      )}

      {show('slots') && (<>
      {/* Campus Slots */}
      <section aria-labelledby="campus-slots-heading" className="space-y-3">
        <h2 id="campus-slots-heading" className="text-lg font-bold text-[#171A29] inline-flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[#FC8019]" /> {t('slots.title')}
        </h2>
        {phase2.slots.data.length === 0 ? (
          <p className="text-sm text-[#686B78] bg-white rounded-2xl border border-slate-200/80 p-6 text-center">{t('slots.empty')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {phase2.slots.data.map((s) => (
              <div key={s._id} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm">{formatDate(s.serviceDate)} · {mealTypeLabel(t, s.mealType)}</div>
                  <div className="font-mono text-xs tabular-nums">{s.startTime}–{s.endTime} · {t('slots.cutoff')} {s.cutoffTime}</div>
                </div>
                {s.batches.length === 0 && <p className="text-xs text-[#686B78]">—</p>}
                {s.batches.map((b) => {
                  const codeKey = `${b.batchId}:${joinOrder[b.batchId] || ''}`;
                  const code = phase2.pickupCodes[codeKey];
                  return (
                    <div key={b.batchId} className="rounded-xl bg-[#F5F6F8] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{b.state}</span>
                        <span className="font-mono tabular-nums">{b.memberCount}/{b.capacity} {t('slots.members')}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={joinOrder[b.batchId] || ''}
                          onChange={(e) => setJoinOrder({ ...joinOrder, [b.batchId]: e.target.value })}
                          className={`${inputCls} !w-auto flex-1 min-w-[140px]`}
                          aria-label={t('slots.selectOrder')}
                        >
                          <option value="">{t('slots.selectOrder')}</option>
                          {phase2.orders.data.map((o) => (
                            <option key={o._id} value={o._id}>{o.reference} · {statusLabel(t, o.status)}</option>
                          ))}
                        </select>
                        <button type="button" disabled={phase2.busy || !joinOrder[b.batchId]} onClick={() => phase2.joinSlot(s._id, joinOrder[b.batchId])} className={`${btn} bg-[#171A29] text-white`}>{t('slots.join')}</button>
                        <button type="button" disabled={phase2.busy || !joinOrder[b.batchId]} onClick={() => setConfirm({ kind: 'leave', slotId: s._id, orderId: joinOrder[b.batchId] })} className={`${btn} border border-slate-200 bg-white`}>{t('slots.leave')}</button>
                      </div>
                      {code && (
                        <div className="rounded-xl bg-[#171A29] text-white px-3 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] text-slate-300">{t('pickup.title')} · {t('pickup.shownOnce')}</div>
                            <div className="font-mono text-lg font-bold tracking-widest">{code}</div>
                          </div>
                          <button type="button" onClick={() => navigator.clipboard?.writeText(code).catch(() => {})} className="text-xs underline">{t('pickup.copy')}</button>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={verifyCode[b.batchId] || ''}
                          onChange={(e) => setVerifyCode({ ...verifyCode, [b.batchId]: e.target.value })}
                          placeholder={t('pickup.enter')}
                          className={`${inputCls} flex-1`}
                          maxLength={16}
                        />
                        <button
                          type="button"
                          disabled={phase2.busy || !joinOrder[b.batchId] || !(verifyCode[b.batchId] || '').trim()}
                          onClick={() => phase2.verifyPickup(b.batchId, joinOrder[b.batchId], (verifyCode[b.batchId] || '').trim())}
                          className={`${btn} bg-[#1BA672] text-white`}
                        >
                          {t('pickup.verify')}
                        </button>
                        <button
                          type="button"
                          disabled={phase2.busy || !joinOrder[b.batchId]}
                          onClick={() => phase2.regenerateCode(b.batchId, joinOrder[b.batchId])}
                          className={`${btn} border border-slate-200 bg-white`}
                        >
                          {t('pickup.regenerate')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </section>
      </>)}

      {show('orders') && (<>
      {/* Recent Orders */}
      <section aria-labelledby="orders-list-heading" className="space-y-3">
        <h2 id="orders-list-heading" className="text-lg font-bold text-[#171A29] inline-flex items-center gap-2">
          <Package className="w-5 h-5 text-[#FC8019]" /> {t('orders.history')}
        </h2>
        {phase2.orders.data.length === 0 ? (
          <p className="text-sm text-[#686B78] bg-white rounded-2xl border border-slate-200/80 p-6 text-center">{t('orders.empty')}</p>
        ) : (
          <div className="space-y-3">
            {phase2.orders.data.map((o) => (
              <article key={o._id} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-xs text-[#686B78]">{o.reference} · MOCK</div>
                    <div className="font-bold text-sm truncate">{o.itemSnapshot?.name} · {formatDate(o.serviceDate)} {mealTypeLabel(t, o.mealType)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-bold px-2 py-1 rounded-lg bg-[#F5F6F8] inline-block">{statusLabel(t, o.status)}</div>
                    <div className="font-mono text-sm font-bold tabular-nums">{formatInr(o.totalPaise)}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => toggleTimeline(o._id)} className={`${btn} border border-slate-200`}>
                    {expanded === o._id ? t('common.hideDetails') : t('orders.timeline')}
                  </button>
                  {['CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP'].includes(o.status) && (
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.advanceOrder(o._id)} className={`${btn} bg-[#171A29] text-white`}>{t('orders.advance')}</button>
                  )}
                  {['CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CONFIRMED'].includes(o.status) && (
                    <button type="button" disabled={phase2.busy} onClick={() => setConfirm({ kind: 'cancel', orderId: o._id })} className={`${btn} border border-red-200 text-red-700`}>{t('orders.cancel')}</button>
                  )}
                  {o.status === 'SUBMISSION_UNKNOWN' && (
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.reconcileOrder(o._id)} className={`${btn} bg-[#FC8019] text-white`}>{t('orders.reconcile')}</button>
                  )}
                </div>
                {expanded === o._id && (
                  <ol className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                    {(timeline || []).map((e) => (
                      <li key={e._id} className="flex gap-2">
                        <span className="font-mono text-[#686B78] whitespace-nowrap">{new Date(e.createdAt).toLocaleTimeString()}</span>
                        <span><strong>{e.toState}</strong>{e.message ? ` — ${e.message}` : ''}</span>
                      </li>
                    ))}
                    {timeline && timeline.length === 0 && <li className="text-[#686B78]">—</li>}
                  </ol>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      </>)}

      {show('payhistory') && (<>
      {/* Payment history */}
      <SectionCard title={t('pay.history')}>
        {phase2.payments.data.length === 0 ? (
          <p className="text-xs text-[#686B78]">{t('pay.empty')}</p>
        ) : (
          <div className="space-y-2">
            {phase2.payments.data.slice(0, 10).map((p) => (
              <div key={p._id} className="rounded-xl bg-[#F5F6F8] px-3 py-2.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono">{p.reference}</span>
                  <span className="font-bold">{statusLabel(t, p.status)} · {formatInr(p.amountPaise)}</span>
                </div>
                {p.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-[#B54708] font-semibold">{t('orders.paymentPending')}</span>
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.simulatePayment(p._id, 'SUCCESS')} className={`${btn} bg-[#1BA672] text-white !min-h-[36px]`}>{t('orders.simulateSuccess')}</button>
                    <button type="button" disabled={phase2.busy} onClick={() => phase2.simulatePayment(p._id, 'FAILURE')} className={`${btn} border border-slate-200 bg-white !min-h-[36px]`}>{t('orders.simulateFail')}</button>
                  </div>
                )}
                {['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(p.status) && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      value={refundAmt[p._id] || ''}
                      onChange={(e) => setRefundAmt({ ...refundAmt, [p._id]: e.target.value })}
                      placeholder={t('orders.refundAmount')}
                      inputMode="numeric"
                      className={`${inputCls} !w-40 !py-1.5`}
                    />
                    <button
                      type="button"
                      disabled={phase2.busy || !(refundAmt[p._id] || '').trim()}
                      onClick={() => phase2.refundPayment(p._id, Math.round(Number(refundAmt[p._id]) * 100) || 0, 'ADMIN_ADJUSTMENT')}
                      className={`${btn} border border-slate-200 bg-white !min-h-[36px]`}
                    >
                      {t('orders.refund')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
      </>)}
      {confirm && (
        <ConfirmDialog
          title={confirmCopy(confirm.kind).title}
          body={confirmCopy(confirm.kind).body}
          confirmLabel={confirmCopy(confirm.kind).confirm}
          cancelLabel={t('common.cancel')}
          danger={confirmCopy(confirm.kind).danger}
          busy={phase2.busy}
          onConfirm={runConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
