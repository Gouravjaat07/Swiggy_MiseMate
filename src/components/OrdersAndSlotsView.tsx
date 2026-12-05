import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FastForward,
  KeyRound,
  MapPin,
  PackageCheck,
  Users,
} from 'lucide-react';
import {
  CampusSlot,
  MandateState,
  MenuItem,
  OrderState,
  PlannedMeal,
  SimulatedOrder,
  StudentPersona,
} from '../domain/types';
import { formatInr } from '../domain/planner';
import { DishThumb, SimulatedRibbon } from './SwiggyVisuals';

interface OrdersAndSlotsViewProps {
  persona: StudentPersona;
  mandateState: MandateState;
  autoOrderActive: boolean;
  orders: SimulatedOrder[];
  slots: CampusSlot[];
  nextPlannedMeal: PlannedMeal | undefined;
  catalogById: Map<string, MenuItem>;
  onAuthorizeMandate: () => void;
  onPauseMandate: () => void;
  onRevokeMandate: () => void;
  onSimulateNextOrder: (simulateTimeout: boolean) => void;
  onAdvanceOrderState: (orderId: string) => void;
  onJoinSlot: (slotId: string) => void;
  onLeaveSlot: (slotId: string) => void;
  onCloseSlotBatch: (slotId: string) => void;
  onVerifyPickupCode: (slotId: string, enteredCode: string) => boolean;
}

const ORDER_STEPS: Array<{ state: OrderState; label: string }> = [
  { state: 'PLANNED', label: 'Planned' },
  { state: 'VALIDATING', label: 'Checking' },
  { state: 'SUBMITTING', label: 'Placing' },
  { state: 'CONFIRMED', label: 'Confirmed' },
  { state: 'PREPARING', label: 'Cooking' },
  { state: 'PICKED_UP', label: 'On Way' },
  { state: 'DELIVERED', label: 'Delivered' },
];

function friendlyStateLabel(state: OrderState): string {
  switch (state) {
    case 'CONFIRMED':
      return 'Confirmed';
    case 'PREPARING':
      return 'Cooking';
    case 'READY':
      return 'Ready';
    case 'PICKED_UP':
      return 'On the way';
    case 'DELIVERED':
      return 'Delivered';
    case 'SUBMISSION_UNKNOWN':
      return 'Checking status';
    case 'PAYMENT_FAILED':
      return 'Auto-Pay needed';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return 'Processing';
  }
}

export function OrdersAndSlotsView({
  persona,
  mandateState,
  autoOrderActive,
  orders,
  slots,
  nextPlannedMeal,
  catalogById,
  onAuthorizeMandate,
  onPauseMandate,
  onRevokeMandate,
  onSimulateNextOrder,
  onAdvanceOrderState,
  onJoinSlot,
  onLeaveSlot,
  onCloseSlotBatch,
  onVerifyPickupCode,
}: OrdersAndSlotsViewProps) {
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [pickupInput, setPickupInput] = useState<Record<string, string>>({});
  const [pickupStatus, setPickupStatus] = useState<Record<string, 'ok' | 'err' | undefined>>({});

  const nextItem = nextPlannedMeal ? catalogById.get(nextPlannedMeal.menuItemId) : undefined;

  return (
    <div className="space-y-6">
      <SimulatedRibbon compact />

      {/* Top Row: Auto-Pay + Next Order */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#FC8019]" />
                <h2 className="text-base font-bold text-[#171A29]">Auto-Pay (Demo)</h2>
              </div>
              <span
                className={`text-xs font-semibold ${
                  mandateState === 'ACTIVE'
                    ? 'text-[#1BA672]'
                    : mandateState === 'PAUSED'
                      ? 'text-[#D97706]'
                      : 'text-[#686B78]'
                }`}
              >
                {mandateState === 'ACTIVE' ? 'Active' : mandateState === 'PAUSED' ? 'Paused' : 'Off'}
              </span>
            </div>

            <p className="text-xs text-[#535665] leading-relaxed">
              Pay automatically within your limits. Pause or cancel anytime — no PIN stored.
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">Per-Meal Cap</div>
                <div className="font-mono font-semibold text-[#171A29] tabular-nums mt-0.5">
                  {formatInr(persona.perMealCeilingPaise)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">Weekly Cap</div>
                <div className="font-mono font-semibold text-[#171A29] tabular-nums mt-0.5">
                  {formatInr(persona.weeklyBudgetPaise)}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
            {mandateState !== 'ACTIVE' ? (
              <button
                type="button"
                onClick={onAuthorizeMandate}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Turn On Auto-Pay
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onPauseMandate}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] cursor-pointer"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={onRevokeMandate}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D92D20]/30 text-xs font-semibold text-[#D92D20] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </section>

        {/* Next Auto-Order Runner */}
        <section className="lg:col-span-7 bg-[#171A29] text-white rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
              <span className="font-semibold text-[#FC8019]">Next Scheduled Order</span>
              <span>{autoOrderActive ? 'Auto-Order On' : 'Manual Mode'}</span>
            </div>

            {nextPlannedMeal && nextItem ? (
              <div className="flex items-center gap-3.5">
                <DishThumb
                  kind={nextItem.dishKind}
                  alt={nextItem.name}
                  className="w-16 h-16 rounded-xl ring-1 ring-white/15"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    {nextItem.name}
                  </h2>
                  <p className="text-xs text-slate-300 tabular-nums">
                    {nextItem.restaurantName} · {nextPlannedMeal.dayLabel} {nextPlannedMeal.targetTime} ·{' '}
                    <span className="font-mono font-semibold text-white">
                      {formatInr(nextItem.pricePaise + (nextPlannedMeal.useCampusSlot ? 2000 : 3000))}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-300">All meals in this window are complete.</p>
            )}

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={simulateTimeout}
                onChange={(e) => setSimulateTimeout(e.target.checked)}
                className="w-4 h-4 accent-[#FC8019] rounded"
              />
              <span>Test network timeout (checks status before retrying)</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => onSimulateNextOrder(simulateTimeout)}
              disabled={!nextPlannedMeal}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] disabled:bg-slate-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              Place Demo Order
            </button>
            {mandateState !== 'ACTIVE' && (
              <span className="text-xs text-slate-400">Turn on Auto-Pay first</span>
            )}
          </div>
        </section>
      </div>

      {/* Campus Slots */}
      <section aria-labelledby="campus-slots-heading" className="space-y-3">
        <div>
          <h2 id="campus-slots-heading" className="text-lg font-bold text-[#171A29]">
            Campus Delivery Slots
          </h2>
          <p className="text-xs text-[#686B78]">
            Share a hostel drop-off and pay ₹20 instead of ₹30–₹45.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {slots.map((slot) => {
            const fillPct = Math.min(100, Math.round((slot.joinedCount / slot.maxOrders) * 100));
            const minMet = slot.joinedCount >= slot.minOrders;
            return (
              <div
                key={slot.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#686B78]">
                        <span className="font-mono font-semibold text-[#171A29] tabular-nums">
                          {slot.startTime}–{slot.endTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Order by {slot.cutoffTime}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#171A29] mt-1">{slot.label}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-base font-bold text-[#1BA672] tabular-nums">
                        {formatInr(slot.feePaise)}
                      </div>
                      <div className="font-mono text-[11px] text-[#686B78] line-through tabular-nums">
                        {formatInr(slot.individualFeePaise)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#535665]">
                    <MapPin className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
                    <span>{slot.dropPoint}</span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#171A29] font-medium tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#686B78]" />
                        {slot.joinedCount} / {slot.maxOrders} joined
                      </span>
                      <span className={minMet ? 'text-[#1BA672] font-semibold' : 'text-[#D97706] font-semibold'}>
                        {minMet ? 'Ready' : `${slot.minOrders - slot.joinedCount} more needed`}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${minMet ? 'bg-[#1BA672]' : 'bg-[#FC8019]'}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  {slot.userJoined && slot.pickupCode && (
                    <div className="rounded-xl bg-[#F5F6F8] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#171A29]">
                          <KeyRound className="w-4 h-4 text-[#FC8019]" />
                          <span>Pickup Code</span>
                        </div>
                        <span className="font-mono text-base font-bold tracking-widest text-[#171A29] tabular-nums">
                          {slot.pickupCode}
                        </span>
                      </div>

                      {slot.status === 'AT_DROP_POINT' ? (
                        <div className="flex items-center gap-2">
                          <label htmlFor={`code-${slot.id}`} className="sr-only">
                            Enter 6-digit pickup code
                          </label>
                          <input
                            id={`code-${slot.id}`}
                            type="text"
                            maxLength={6}
                            placeholder="Enter code"
                            value={pickupInput[slot.id] ?? ''}
                            onChange={(e) =>
                              setPickupInput((prev) => ({ ...prev, [slot.id]: e.target.value }))
                            }
                            className="flex-1 min-h-[38px] px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-[#171A29]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const ok = onVerifyPickupCode(slot.id, pickupInput[slot.id] ?? '');
                              setPickupStatus((prev) => ({ ...prev, [slot.id]: ok ? 'ok' : 'err' }));
                            }}
                            className="min-h-[38px] px-3 rounded-lg bg-[#1BA672] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Confirm Pickup
                          </button>
                        </div>
                      ) : slot.status === 'COMPLETED' ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1BA672]">
                          <PackageCheck className="w-4 h-4" />
                          <span>Picked up and delivered</span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#686B78]">
                          Show this code to the rider at the gate.
                        </p>
                      )}

                      {pickupStatus[slot.id] === 'err' && (
                        <p className="text-xs text-[#D92D20] font-medium">
                          Wrong code. Enter {slot.pickupCode}.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
                  {slot.status === 'OPEN' && !slot.userJoined && (
                    <button
                      type="button"
                      onClick={() => onJoinSlot(slot.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Join Slot
                    </button>
                  )}
                  {slot.status === 'OPEN' && slot.userJoined && (
                    <>
                      <button
                        type="button"
                        onClick={() => onCloseSlotBatch(slot.id)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Simulate Arrival
                      </button>
                      <button
                        type="button"
                        onClick={() => onLeaveSlot(slot.id)}
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#686B78] hover:text-[#171A29] cursor-pointer"
                      >
                        Leave
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Orders */}
      <section aria-labelledby="orders-list-heading" className="space-y-3">
        <h2 id="orders-list-heading" className="text-lg font-bold text-[#171A29]">
          Recent Orders
        </h2>

        <div className="space-y-3">
          {orders.map((order) => {
            const isTerminal =
              order.state === 'DELIVERED' ||
              order.state === 'CANCELLED' ||
              order.state === 'PAYMENT_FAILED';
            const stepIndex = ORDER_STEPS.findIndex((s) => s.state === order.state);
            const latestEvent = order.timeline[order.timeline.length - 1];

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#686B78]">
                      <span className="font-mono text-[#171A29]">{order.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{order.istDate}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          order.state === 'DELIVERED'
                            ? 'text-[#1BA672]'
                            : order.state === 'SUBMISSION_UNKNOWN' || order.state === 'PAYMENT_FAILED'
                              ? 'text-[#D92D20]'
                              : 'text-[#FC8019]'
                        }`}
                      >
                        {friendlyStateLabel(order.state)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#171A29]">
                      {order.itemName} · {order.restaurantName}
                    </h3>
                    <p className="text-xs text-[#686B78] tabular-nums">
                      Total <strong className="font-mono text-[#171A29]">{formatInr(order.totalPaise)}</strong>
                    </p>
                  </div>

                  {!isTerminal && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrderState(order.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {order.state === 'SUBMISSION_UNKNOWN' ? 'Verify Status' : 'Next Step'}
                    </button>
                  )}
                </div>

                {stepIndex >= 0 && (
                  <div className="grid grid-cols-7 gap-1.5">
                    {ORDER_STEPS.map((st, idx) => (
                      <div key={st.state} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            idx <= stepIndex ? 'bg-[#1BA672]' : 'bg-slate-100'
                          }`}
                        />
                        <div className="text-[10px] text-[#686B78] truncate hidden sm:block">
                          {st.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {latestEvent && (
                  <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2 text-xs text-[#535665]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1BA672] shrink-0" />
                    <span className="font-mono text-[#686B78] shrink-0 tabular-nums">{latestEvent.at}</span>
                    <span className="truncate">{latestEvent.note}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
