import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import type { Phase2 } from '../../hooks/usePhase2';
import { formatInr } from '../../app/format';
import { statusLabel } from '../../app/labels';
import { formatDateTime } from '../../app/format';
import {
  adminList, adminTransitionBatch, adminForceVerify, adminResolvePayment,
  adminRefund, adminPatchTicket, adminReplayJob, adminCreate,
} from '../../api/admin.api';

type Section = 'overview' | 'orders' | 'payments' | 'batches' | 'slots' | 'coupons' | 'tickets' | 'audit' | 'jobs';

const RESOURCES: Record<string, string> = {
  orders: 'orders', payments: 'payments', batches: 'batches', slots: 'delivery-slots',
  coupons: 'coupons', tickets: 'support-tickets', audit: 'audit-logs', jobs: 'jobs',
};

export function AdminView({ phase2 }: { phase2: Phase2 }) {
  const { t } = useTranslation();
  const [section, setSection] = useState<Section>('overview');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // coupon form
  const [code, setCode] = useState('');
  const [milestone, setMilestone] = useState('7');
  const [discount, setDiscount] = useState('50');
  // slot form
  const [slotJson, setSlotJson] = useState('');
  const [memberId, setMemberId] = useState('');
  const [payScenario, setPayScenario] = useState<'SUCCESS' | 'FAILURE'>('SUCCESS');
  const [refundAmt, setRefundAmt] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');

  const load = async () => {
    if (section === 'overview') {
      phase2.reload();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await adminList(RESOURCES[section], { limit: '30' });
      setRows(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admin.requestFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admin.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const ov = phase2.overview.data;
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '—';
    if (typeof v === 'object') return JSON.stringify(v).slice(0, 80);
    return String(v);
  };
  const idOf = (r: Record<string, unknown>) => String(r._id || '');
  const statusCell = (v: unknown) => (typeof v === 'string' ? statusLabel(t, v) : cell(v));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-bold inline-flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#FC8019]" /> {t('admin.title')}
        </h1>
        <button type="button" onClick={load} className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white">
          {t('admin.refresh')}
        </button>
      </div>
      <p className="text-[11px] text-[#686B78]">{t('admin.demoNote')}</p>

      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {(['overview', 'orders', 'payments', 'batches', 'slots', 'coupons', 'tickets', 'audit', 'jobs'] as Section[]).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={section === s}
            onClick={() => setSection(s)}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${section === s ? 'bg-[#171A29] text-white' : 'bg-white border border-slate-200 text-[#535665]'}`}
          >
            {t(`admin.${s === 'overview' ? 'overview' : s}` as 'admin.overview')}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700">{error}</div>}

      {section === 'overview' && ov && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            [t('admin.users'), ov.users],
            [t('admin.orders'), ov.orders],
            [t('admin.batches'), Object.values(ov.batchesByState).reduce((a: number, b) => a + (b as number), 0)],
            [t('admin.slots'), ov.openSlots],
            [t('admin.tickets'), ov.openTickets],
            [t('admin.jobs'), Object.values(ov.jobsByState).reduce((a: number, b) => a + (b as number), 0)],
            [t('admin.simTotals'), formatInr(ov.simulatedOrderTotalsPaise)],
            [t('admin.coupons'), ov.rewardClaims],
          ].map(([label, value]) => (
            <div key={label as string} className="bg-white rounded-2xl border border-slate-200/80 p-4">
              <div className="text-xs text-[#686B78]">{label as string}</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">{value as string | number}</div>
            </div>
          ))}
        </div>
      )}

      {section === 'coupons' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(() => adminCreate('coupons', {
              code: code.trim().toUpperCase(), milestoneDays: Number(milestone) || 0,
              rewardType: 'COUPON', title: code.trim().toUpperCase(),
              discountPaise: Math.round(Number(discount) * 100) || 0, status: 'ACTIVE',
            }));
            setCode('');
          }}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap gap-2 items-end"
        >
          <label className="text-xs">{t('admin.couponCode')}<input value={code} onChange={(e) => setCode(e.target.value)} className="mt-1 w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs">{t('admin.couponMilestone')}<input value={milestone} onChange={(e) => setMilestone(e.target.value)} inputMode="numeric" className="mt-1 w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs">{t('admin.couponDiscount')}<input value={discount} onChange={(e) => setDiscount(e.target.value)} inputMode="numeric" className="mt-1 w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <button type="submit" disabled={busy || !code.trim()} className="min-h-[42px] px-4 rounded-xl bg-[#FC8019] text-white text-xs font-bold disabled:opacity-50">{t('admin.create')}</button>
        </form>
      )}

      {section === 'slots' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const body = JSON.parse(slotJson);
              act(() => adminCreate('delivery-slots', body));
              setSlotJson('');
            } catch {
              setError(t('admin.invalidJson'));
            }
          }}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2"
        >
          <label className="block text-xs font-semibold">{t('admin.slotLabel')}
            <textarea value={slotJson} onChange={(e) => setSlotJson(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" placeholder={t('admin.slotJsonPh')} />
          </label>
          <button type="submit" disabled={busy || !slotJson.trim()} className="min-h-[42px] px-4 rounded-xl bg-[#FC8019] text-white text-xs font-bold disabled:opacity-50">{t('admin.create')}</button>
        </form>
      )}

      {section !== 'overview' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-x-auto">
          {loading ? (
            <p className="p-6 text-sm text-[#686B78] text-center">{t('common.loading')}</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-sm text-[#686B78] text-center">{t('admin.empty')}</p>
          ) : (
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-left text-[#686B78] border-b border-slate-100">
                  <th className="px-4 py-2.5">{t('admin.colId')}</th>
                  <th className="px-4 py-2.5">{t('admin.colStatus')}</th>
                  <th className="px-4 py-2.5">{t('admin.colDetail')}</th>
                  <th className="px-4 py-2.5">{t('admin.colUpdated')}</th>
                  <th className="px-4 py-2.5">{t('admin.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={idOf(r)} className="border-b border-slate-50 last:border-0">
                    <td className="px-4 py-2.5 font-mono">{idOf(r).slice(-8)}</td>
                    <td className="px-4 py-2.5 font-bold">{statusCell(r.status ?? r.state)}</td>
                    <td className="px-4 py-2.5 max-w-[280px] truncate">{cell(r.reference ?? r.code ?? r.subject ?? r.action ?? r.eventType ?? r.jobType ?? r.serviceDate ?? '')}</td>
                    <td className="px-4 py-2.5 font-mono text-[#686B78]">{r.updatedAt ? formatDateTime(String(r.updatedAt)) : '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className="flex flex-wrap gap-1.5">
                        {section === 'batches' && (
                          <>
                            <select
                              aria-label={t('admin.nextStateLabel')}
                              defaultValue=""
                              onChange={(e) => { if (e.target.value) act(() => adminTransitionBatch(idOf(r), e.target.value)); e.target.value = ''; }}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
                            >
                              <option value="">{t('admin.transition')}</option>
                              {['CLOSING', 'LOCKED', 'PREPARING', 'READY', 'AT_DROP_POINT', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED'].map((s) => (
                                <option key={s} value={s}>{statusLabel(t, s)}</option>
                              ))}
                            </select>
                            <input value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder={t('admin.memberIdPh')} className="w-28 rounded-lg border border-slate-200 px-2 py-1.5 text-xs" />
                            <button type="button" disabled={busy || !memberId} onClick={() => act(() => adminForceVerify(idOf(r), memberId))} className="rounded-lg bg-[#171A29] text-white px-2.5 py-1.5 text-xs font-bold disabled:opacity-50">{t('admin.forceVerify')}</button>
                          </>
                        )}
                        {section === 'payments' && String(r.status) === 'PENDING' && (
                          <>
                            <select aria-label={t('admin.scenarioLabel')} value={payScenario} onChange={(e) => setPayScenario(e.target.value as 'SUCCESS')} className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white">
                              <option value="SUCCESS">{t('auto.scenarioSuccess')}</option>
                              <option value="FAILURE">{t('auto.scenarioFailure')}</option>
                            </select>
                            <button type="button" disabled={busy} onClick={() => act(() => adminResolvePayment(idOf(r), payScenario))} className="rounded-lg bg-[#1BA672] text-white px-2.5 py-1.5 text-xs font-bold disabled:opacity-50">{t('admin.resolve')}</button>
                          </>
                        )}
                        {section === 'payments' && ['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(String(r.status)) && (
                          <>
                            <input value={refundAmt} onChange={(e) => setRefundAmt(e.target.value)} placeholder="₹" inputMode="numeric" className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs" />
                            <button type="button" disabled={busy || !refundAmt.trim()} onClick={() => act(() => adminRefund({ paymentId: idOf(r), amountPaise: Math.round(Number(refundAmt) * 100) || 0, reasonCode: 'ADMIN_ADJUSTMENT' }))} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold disabled:opacity-50">{t('orders.refund')}</button>
                          </>
                        )}
                        {section === 'tickets' && (
                          <>
                            <input value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} placeholder={t('support.reply')} className="w-32 rounded-lg border border-slate-200 px-2 py-1.5 text-xs" />
                            <select
                              aria-label={t('admin.statusLabel')}
                              defaultValue=""
                              onChange={(e) => { if (e.target.value) act(() => adminPatchTicket(idOf(r), { status: e.target.value, ...(ticketMsg.trim() ? { message: ticketMsg.trim() } : {}) })); e.target.value = ''; }}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
                            >
                              <option value="">{t('admin.setStatus')}</option>
                              {['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'].map((s) => <option key={s} value={s}>{statusLabel(t, s)}</option>)}
                            </select>
                          </>
                        )}
                        {section === 'jobs' && ['DEAD', 'BLOCKED', 'FAILED_RETRYABLE', 'CANCELLED'].includes(String(r.state)) && (
                          <button type="button" disabled={busy} onClick={() => act(() => adminReplayJob(idOf(r)))} className="rounded-lg bg-[#FC8019] text-white px-2.5 py-1.5 text-xs font-bold disabled:opacity-50">{t('admin.replay')}</button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
