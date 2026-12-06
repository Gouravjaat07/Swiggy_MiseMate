import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import * as ordersApi from '../api/orders.api';
import * as paymentsApi from '../api/payments.api';
import * as deliveryApi from '../api/delivery.api';
import * as autoOrderApi from '../api/autoOrder.api';
import * as streaksApi from '../api/streaks.api';
import * as notificationsApi from '../api/notifications.api';
import * as supportApi from '../api/support.api';
import * as adminApi from '../api/admin.api';
import type {
  AdminOverviewDto, AutoOrderSettingsDto, BatchDto, DeliverySlotDto, MandateDto,
  MembershipDto, MockPaymentDto, NotificationDto, OrderDto, PaymentMethodDto,
  RewardDto, StreakDto, SupportTicketDto,
} from '../api/phase2.types';
import { useAuth } from './useAuth';

export interface StreakDay { date: string; status: 'COMPLETE' | 'PAUSED' | 'MISSED'; evidence: string }

interface Slice<T> { data: T; loading: boolean; error: string | null }

const emptySlice = <T,>(data: T): Slice<T> => ({ data, loading: true, error: null });

export function usePhase2() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [orders, setOrders] = useState<Slice<OrderDto[]>>(emptySlice([]));
  const [methods, setMethods] = useState<Slice<PaymentMethodDto[]>>(emptySlice([]));
  const [mandate, setMandate] = useState<Slice<MandateDto | null>>(emptySlice(null));
  const [payments, setPayments] = useState<Slice<MockPaymentDto[]>>(emptySlice([]));
  const [autoOrder, setAutoOrder] = useState<Slice<{ settings: AutoOrderSettingsDto | null; pendingJobs: number }>>(emptySlice({ settings: null, pendingJobs: 0 }));
  const [slots, setSlots] = useState<Slice<DeliverySlotDto[]>>(emptySlice([]));
  const [streak, setStreak] = useState<Slice<{ streak: StreakDto; days: StreakDay[] } | null>>(emptySlice(null));
  const [rewards, setRewards] = useState<Slice<RewardDto[]>>(emptySlice([]));
  const [notifications, setNotifications] = useState<Slice<{ items: NotificationDto[]; unread: number }>>(emptySlice({ items: [], unread: 0 }));
  const [tickets, setTickets] = useState<Slice<SupportTicketDto[]>>(emptySlice([]));
  const [overview, setOverview] = useState<Slice<AdminOverviewDto | null>>(emptySlice(null));
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});

  const fail = (err: unknown, set: (s: { loading: boolean; error: string | null }) => void) => {
    if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return;
    set({ loading: false, error: err instanceof Error ? err.message : 'Request failed.' });
  };

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    if (!user) return;
    try {
      const [o, m, md, p, a, s] = await Promise.all([
        ordersApi.listOrders({ limit: '20' }, signal),
        paymentsApi.listMethods(signal),
        paymentsApi.currentMandate(signal),
        paymentsApi.paymentHistory(signal),
        autoOrderApi.getAutoOrder(signal),
        deliveryApi.listSlots({}, signal),
      ]);
      setOrders({ data: o.items, loading: false, error: null });
      setMethods({ data: m.items, loading: false, error: null });
      setMandate({ data: md.item, loading: false, error: null });
      setPayments({ data: p.items, loading: false, error: null });
      setAutoOrder({ data: a, loading: false, error: null });
      setSlots({ data: s.items, loading: false, error: null });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return;
      const msg = err instanceof Error ? err.message : 'Request failed.';
      const mark = (prev: { loading: boolean; error: string | null; data: unknown }) => ({
        ...prev, loading: false, error: prev.data ? prev.error : msg,
      });
      setOrders((p) => mark(p) as typeof p);
      setMethods((p) => mark(p) as typeof p);
      setMandate((p) => mark(p) as typeof p);
      setPayments((p) => mark(p) as typeof p);
      setAutoOrder((p) => mark(p) as typeof p);
      setSlots((p) => mark(p) as typeof p);
    }
    try {
      const [st, rw, nt, tk] = await Promise.all([
        streaksApi.getStreaks(signal),
        streaksApi.listRewards(signal),
        notificationsApi.listNotifications({ unread: 'false' }, signal),
        supportApi.listTickets(signal),
      ]);
      const dayMap = new Map<string, StreakDay>();
      for (const e of st.events) {
        if (e.eventType === 'SIMULATED_ORDER_DELIVERED' || e.eventType === 'MESS_MEAL_SELF_REPORTED') {
          dayMap.set(e.serviceDate, { date: e.serviceDate, status: 'COMPLETE', evidence: e.evidence });
        }
      }
      for (const p of st.pauses) {
        if (!dayMap.has(p.serviceDate)) dayMap.set(p.serviceDate, { date: p.serviceDate, status: 'PAUSED', evidence: 'PAUSED' });
      }
      const days: StreakDay[] = [];
      const today = new Date(`${st.today}T00:00:00Z`);
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
        days.push(dayMap.get(d) || { date: d, status: 'MISSED', evidence: '' });
      }
      setStreak({ data: { streak: st.streak, days }, loading: false, error: null });
      setRewards({ data: rw.items, loading: false, error: null });
      setNotifications({ data: { items: nt.items, unread: nt.unread }, loading: false, error: null });
      setTickets({ data: tk.items, loading: false, error: null });
    } catch (err) {
      fail(err, (s) => {
        setStreak((p) => ({ ...p, ...s })); setRewards((p) => ({ ...p, ...s }));
        setNotifications((p) => ({ ...p, ...s })); setTickets((p) => ({ ...p, ...s }));
      });
    }
    if (user.role === 'ADMIN') {
      try {
        setOverview({ data: await adminApi.adminOverview(signal), loading: false, error: null });
      } catch (err) {
        fail(err, (s) => setOverview((p) => ({ ...p, ...s })));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [user, loadAll]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      await loadAll();
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') {
        return false;
      }
      // Reconcile with authoritative state even on failure: a 409 or timeout
      // may mean the server already holds the record the UI is missing.
      try {
        await loadAll();
      } catch {
        /* keep the original error below */
      }
      setActionError(err instanceof Error ? err.message : 'Action failed.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [loadAll]);

  const api = useMemo(() => ({
    reload: loadAll,
    clearActionError: () => setActionError(null),
    createMethod: (body: { methodType: 'DEMO_WALLET' | 'DEMO_UPI'; nickname: string }) =>
      run(async () => { await paymentsApi.createMethod(body); }),
    createMandate: (body: Parameters<typeof paymentsApi.createMandate>[0]) =>
      run(async () => { await paymentsApi.createMandate(body); }),
    mandateAction: (id: string, action: 'revoke' | 'suspend' | 'activate') =>
      run(async () => { await paymentsApi.mandateAction(id, action); }),
    simulatePayment: (id: string, scenario: 'SUCCESS' | 'FAILURE') =>
      run(async () => { await paymentsApi.simulatePayment(id, scenario); }),
    refundPayment: (id: string, amountPaise: number, reasonCode: string) =>
      run(async () => { await paymentsApi.refundPayment(id, { amountPaise, reasonCode }); }),
    createOrder: (body: Parameters<typeof ordersApi.createOrder>[0]) =>
      run(async () => {
        const out = await ordersApi.createOrder(body);
        if (out.pickupCode && out.order.batchId) {
          setPickupCodes((prev) => ({ ...prev, [`${out.order.batchId}:${out.order._id}`]: out.pickupCode as string }));
        }
      }),
    rememberPickupCode: (batchId: string, orderId: string, code: string) =>
      setPickupCodes((prev) => ({ ...prev, [`${batchId}:${orderId}`]: code })),
    cancelOrder: (id: string) => run(async () => { await ordersApi.cancelOrder(id); }),
    advanceOrder: (id: string) => run(async () => { await ordersApi.advanceOrder(id); }),
    reconcileOrder: (id: string) => run(async () => { await ordersApi.reconcileOrder(id); }),
    joinSlot: (slotId: string, orderId: string) =>
      run(async () => {
        const out = await deliveryApi.joinSlot(slotId, orderId);
        if (out.rawCode) {
          setPickupCodes((prev) => ({ ...prev, [`${out.batch._id}:${orderId}`]: out.rawCode as string }));
        }
      }),
    leaveSlot: (slotId: string, orderId: string) =>
      run(async () => { await deliveryApi.leaveSlot(slotId, orderId); }),
    verifyPickup: (batchId: string, orderId: string, code: string) =>
      run(async () => { await deliveryApi.verifyPickup(batchId, { orderId, code }); }),
    regenerateCode: (batchId: string, orderId: string) =>
      run(async () => {
        const out = await deliveryApi.regenerateCode(batchId, orderId);
        setPickupCodes((prev) => ({ ...prev, [`${batchId}:${orderId}`]: out.rawCode }));
      }),
    enableAutoOrder: (body: Parameters<typeof autoOrderApi.enableAutoOrder>[0]) =>
      run(async () => { await autoOrderApi.enableAutoOrder(body); }),
    disableAutoOrder: () => run(async () => { await autoOrderApi.disableAutoOrder(); }),
    pauseStreak: (serviceDate: string, reason: string) =>
      run(async () => { await streaksApi.createPause({ serviceDate, reason }); }),
    selfReport: (serviceDate: string) =>
      run(async () => { await streaksApi.selfReportMeal(serviceDate); }),
    claimReward: (id: string) => run(async () => { await streaksApi.claimReward(id); }),
    markRead: (id: string) => run(async () => { await notificationsApi.markRead(id); }),
    markAllRead: () => run(async () => { await notificationsApi.markAllRead(); }),
    createTicket: (body: { category: string; subject: string; message: string }) =>
      run(async () => { await supportApi.createTicket(body); }),
    replyTicket: (id: string, message: string) =>
      run(async () => { await supportApi.replyTicket(id, message); }),
  }), [run, loadAll]);

  return {
    orders, methods, mandate, payments, autoOrder, slots, streak, rewards,
    notifications, tickets, overview, busy, actionError, pickupCodes, isAdmin, ...api,
  };
}

export type Phase2 = ReturnType<typeof usePhase2>;
export type { BatchDto, MembershipDto };
