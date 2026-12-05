import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  HeartPulse,
  Home,
  ShoppingBag,
} from 'lucide-react';
import {
  buildInitialWeeklyMeals,
  INITIAL_CAMPUS_SLOTS,
  INITIAL_ORDER_HISTORY,
  INITIAL_SIMULATED_ORDERS,
  INITIAL_STREAK_DAYS,
  MENU_CATALOG,
  PERSONAS,
  REWARD_MILESTONES,
} from './data/seedData';
import {
  CampusSlot,
  MandateState,
  NutritionRecommendation,
  OrderState,
  PlannedMeal,
  SimulatedOrder,
  StreakDay,
} from './domain/types';
import { generateDeterministicPlan, validatePlan } from './domain/planner';
import { computeDiversityMetrics, generateNutritionRecommendations } from './domain/nutrition';
import { canTransitionOrder, computeStreakFromDays } from './domain/stateMachines';
import { SwiggyMark } from './components/SwiggyVisuals';
import { HomeView } from './components/HomeView';
import { PlanView } from './components/PlanView';
import { OrdersAndSlotsView } from './components/OrdersAndSlotsView';
import { NutritionAndStreaksView } from './components/NutritionAndStreaksView';

type AppTab = 'home' | 'plan' | 'orders' | 'nutrition';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [personaId, setPersonaId] = useState<string>('aarav');
  const [toast, setToast] = useState<string | null>(null);

  const persona = useMemo(
    () => PERSONAS.find((p) => p.id === personaId) ?? PERSONAS[0],
    [personaId]
  );

  const catalogById = useMemo(
    () => new Map(MENU_CATALOG.map((item) => [item.id, item])),
    []
  );

  // Schedule state (immutable versions)
  const [approvedVersion, setApprovedVersion] = useState<number>(1);
  const [approvedMeals, setApprovedMeals] = useState<PlannedMeal[]>(() =>
    buildInitialWeeklyMeals(PERSONAS[0])
  );
  const [draftMeals, setDraftMeals] = useState<PlannedMeal[] | null>(null);
  const [planSeedOffset, setPlanSeedOffset] = useState<number>(1);
  const [planPaused, setPlanPaused] = useState<boolean>(false);

  // Mandate & Auto-Order state
  const [mandateState, setMandateState] = useState<MandateState>('CREATED');
  const [autoOrderActive, setAutoOrderActive] = useState<boolean>(false);
  const [orders, setOrders] = useState<SimulatedOrder[]>(INITIAL_SIMULATED_ORDERS);
  const [slots, setSlots] = useState<CampusSlot[]>(INITIAL_CAMPUS_SLOTS);

  // Nutrition & Streaks state
  const [lowCoverageDemo, setLowCoverageDemo] = useState<boolean>(false);
  const [recommendations, setRecommendations] = useState<NutritionRecommendation[]>(() =>
    generateNutritionRecommendations(INITIAL_ORDER_HISTORY, MENU_CATALOG, PERSONAS[0])
  );
  const [streakDays, setStreakDays] = useState<StreakDay[]>(INITIAL_STREAK_DAYS);
  const [redeemedCoupons, setRedeemedCoupons] = useState<string[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  // Persona switch resets schedule & recommendations to match persona profile
  const handleSelectPersona = (nextId: string) => {
    const nextPersona = PERSONAS.find((p) => p.id === nextId);
    if (!nextPersona) return;
    setPersonaId(nextId);
    setApprovedMeals(buildInitialWeeklyMeals(nextPersona));
    setDraftMeals(null);
    setApprovedVersion(1);
    setRecommendations(generateNutritionRecommendations(INITIAL_ORDER_HISTORY, MENU_CATALOG, nextPersona));
    showToast(`Switched demo persona to ${nextPersona.name} (${nextPersona.diet})`);
  };

  const weeklyValidation = useMemo(
    () => validatePlan(draftMeals ?? approvedMeals, MENU_CATALOG, persona),
    [draftMeals, approvedMeals, persona]
  );

  const diversityMetrics = useMemo(
    () => computeDiversityMetrics(INITIAL_ORDER_HISTORY, MENU_CATALOG),
    []
  );

  const { current: streakCurrent, best: streakBest } = useMemo(
    () => computeStreakFromDays(streakDays),
    [streakDays]
  );

  // Meal Plan Actions
  const handleGenerateAiPlan = () => {
    const nextOffset = planSeedOffset + 1;
    setPlanSeedOffset(nextOffset);
    const { meals } = generateDeterministicPlan(approvedMeals, MENU_CATALOG, persona, nextOffset);
    setDraftMeals(meals);
    setActiveTab('plan');
    showToast(`Draft v${approvedVersion + 1} ready — review and approve`);
  };

  const handleApproveDraft = () => {
    if (!draftMeals) return;
    const check = validatePlan(draftMeals, MENU_CATALOG, persona);
    if (!check.ok) {
      showToast('Fix budget or allergy warnings before saving');
      return;
    }
    const nextVer = approvedVersion + 1;
    setApprovedMeals(draftMeals);
    setDraftMeals(null);
    setApprovedVersion(nextVer);
    showToast(`Plan v${nextVer} saved`);
  };

  const handleReplaceMeal = (mealId: string, newItemId: string) => {
    const base = draftMeals ?? approvedMeals;
    const item = catalogById.get(newItemId);
    const updated = base.map((m) =>
      m.id === mealId
        ? {
            ...m,
            menuItemId: newItemId,
            status: 'PLANNED' as const,
            reason: item ? `Student selected ${item.name}` : m.reason,
          }
        : m
    );
    setDraftMeals(updated);
  };

  const handleSkipMeal = (mealId: string) => {
    const updater = (list: PlannedMeal[]) =>
      list.map((m) => (m.id === mealId ? { ...m, status: 'SKIPPED' as const, outcome: 'SKIPPED' as const } : m));
    if (draftMeals) {
      setDraftMeals(updater(draftMeals));
    } else {
      setApprovedMeals(updater(approvedMeals));
    }
    showToast('Meal skipped before cutoff — scheduled job set to no-op');
  };

  const handleRestoreMeal = (mealId: string) => {
    const updater = (list: PlannedMeal[]) =>
      list.map((m) => (m.id === mealId ? { ...m, status: 'PLANNED' as const, outcome: null } : m));
    if (draftMeals) {
      setDraftMeals(updater(draftMeals));
    } else {
      setApprovedMeals(updater(approvedMeals));
    }
    showToast('Meal restored to schedule');
  };

  const handleToggleSlotForMeal = (mealId: string) => {
    const updater = (list: PlannedMeal[]) =>
      list.map((m) =>
        m.id === mealId
          ? {
              ...m,
              useCampusSlot: !m.useCampusSlot,
              slotId: !m.useCampusSlot ? 'slot-2130' : undefined,
            }
          : m
      );
    setApprovedMeals(updater(approvedMeals));
    showToast('Delivery mode updated for upcoming meal');
  };

  const handleCopyMondayToWeek = () => {
    const base = draftMeals ?? approvedMeals;
    const monLunch = base.find((m) => m.dayIndex === 0 && m.mealType === 'LUNCH');
    const monDinner = base.find((m) => m.dayIndex === 0 && m.mealType === 'DINNER');
    if (!monLunch || !monDinner) return;

    const copied = base.map((m) => {
      if (m.dayIndex === 0 || m.outcome === 'FOLLOWED_MESS') return m;
      if (m.mealType === 'LUNCH') {
        return { ...m, menuItemId: monLunch.menuItemId, reason: 'Copied from Monday Lunch template' };
      }
      if (m.mealType === 'DINNER') {
        return { ...m, menuItemId: monDinner.menuItemId, reason: 'Copied from Monday Dinner template' };
      }
      return m;
    });
    setDraftMeals(copied);
    showToast('Copied Monday meals to week — check repeat cap policy before approval');
  };

  // Mandate & Auto-Order Actions
  const handleAuthorizeMandate = () => {
    setMandateState('ACTIVE');
    setAutoOrderActive(true);
    showToast('Demo Auto-Pay turned on');
  };

  const handlePauseMandate = () => {
    setMandateState('PAUSED');
    setAutoOrderActive(false);
    showToast('Auto-Pay paused');
  };

  const handleRevokeMandate = () => {
    setMandateState('REVOKED');
    setAutoOrderActive(false);
    showToast('Auto-Pay cancelled');
  };

  const nextPlannedMeal = useMemo(
    () => approvedMeals.find((m) => m.status === 'PLANNED'),
    [approvedMeals]
  );

  const handleSimulateNextOrder = (simulateTimeout: boolean) => {
    if (!nextPlannedMeal) return;
    const item = catalogById.get(nextPlannedMeal.menuItemId);
    if (!item) return;

    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const orderNum = 8842 + orders.length;
    const feesPaise = nextPlannedMeal.useCampusSlot ? 2000 : 3000;

    if (mandateState !== 'ACTIVE') {
      const failedOrder: SimulatedOrder = {
        id: `ORD-SIM-${orderNum}`,
        plannedMealId: nextPlannedMeal.id,
        istDate: nextPlannedMeal.istDate,
        mealType: nextPlannedMeal.mealType,
        itemName: item.name,
        restaurantName: item.restaurantName,
        mode: 'SIMULATED',
        state: 'PAYMENT_FAILED',
        itemsPaise: item.pricePaise,
        feesPaise,
        discountPaise: 0,
        totalPaise: item.pricePaise + feesPaise,
        idempotencyKey: `ord:${nextPlannedMeal.id}:v${approvedVersion}`,
        providerRef: `MOCK-${orderNum}`,
        timeline: [
          { state: 'PLANNED', at: `${nowTime} IST`, note: 'Claimed planned meal atomically' },
          {
            state: 'PAYMENT_FAILED',
            at: `${nowTime} IST`,
            note: 'No ACTIVE payment mandate found — order safely aborted before submission',
          },
        ],
      };
      setOrders((prev) => [failedOrder, ...prev]);
      showToast('Order stopped at PAYMENT_FAILED — authorise sandbox mandate first');
      return;
    }

    const initialState: OrderState = simulateTimeout ? 'SUBMISSION_UNKNOWN' : 'CONFIRMED';
    const newOrder: SimulatedOrder = {
      id: `ORD-SIM-${orderNum}`,
      plannedMealId: nextPlannedMeal.id,
      istDate: nextPlannedMeal.istDate,
      mealType: nextPlannedMeal.mealType,
      itemName: item.name,
      restaurantName: item.restaurantName,
      mode: 'SIMULATED',
      state: initialState,
      itemsPaise: item.pricePaise,
      feesPaise,
      discountPaise: 0,
      totalPaise: item.pricePaise + feesPaise,
      idempotencyKey: `ord:${nextPlannedMeal.id}:v${approvedVersion}`,
      providerRef: `MOCK-${orderNum}`,
      slotId: nextPlannedMeal.slotId,
      timeline: [
        { state: 'PLANNED', at: `${nowTime} IST`, note: 'Atomic CAS claim acquired on planned meal' },
        {
          state: 'VALIDATING',
          at: `${nowTime} IST`,
          note: 'Mandate headroom, availability & ≤10% price tolerance passed',
        },
        {
          state: 'SUBMITTING',
          at: `${nowTime} IST`,
          note: `Called SimulatedProvider with idempotency key ord:${nextPlannedMeal.id}:v${approvedVersion}`,
        },
        simulateTimeout
          ? {
              state: 'SUBMISSION_UNKNOWN',
              at: `${nowTime} IST`,
              note: 'Timeout on submit — queued order-reconcile job (zero blind retry)',
            }
          : {
              state: 'CONFIRMED',
              at: `${nowTime} IST`,
              note: `Confirmed by ${item.restaurantName} (SIMULATED)`,
            },
      ],
    };

    setOrders((prev) => [newOrder, ...prev]);
    setApprovedMeals((prev) =>
      prev.map((m) => (m.id === nextPlannedMeal.id ? { ...m, status: 'ORDERED' } : m))
    );
    showToast(
      simulateTimeout
        ? `Order ${newOrder.id} entered SUBMISSION_UNKNOWN — click Run Reconcile Job`
        : `Simulated order ${newOrder.id} confirmed`
    );
  };

  const handleAdvanceOrderState = (orderId: string) => {
    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const nextMap: Partial<Record<OrderState, { next: OrderState; note: string }>> = {
      SUBMISSION_UNKNOWN: {
        next: 'CONFIRMED',
        note: 'Reconcile job matched idempotency key on provider — resolved to CONFIRMED (no duplicate)',
      },
      CONFIRMED: { next: 'PREPARING', note: 'Restaurant kitchen preparing meal' },
      PREPARING: { next: 'READY', note: 'Order packed and ready for rider pickup' },
      READY: { next: 'PICKED_UP', note: 'Delivery partner picked up order' },
      PICKED_UP: { next: 'DELIVERED', note: 'Delivered to hostel drop point — streak event emitted' },
    };

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const step = nextMap[o.state];
        if (!step || !canTransitionOrder(o.state, step.next)) return o;
        if (step.next === 'DELIVERED') {
          setStreakDays((days) => [
            ...days,
            {
              istDate: `2026-12-${String(5 + days.length - 7).padStart(2, '0')}`,
              dayShort: 'Next',
              status: 'COMPLETE',
              note: 'Simulated order delivered & matched plan',
            },
          ]);
        }
        return {
          ...o,
          state: step.next,
          timeline: [...o.timeline, { state: step.next, at: `${nowTime} IST`, note: step.note }],
        };
      })
    );
  };

  // Campus Slots Actions
  const handleJoinSlot = (slotId: string) => {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId || s.userJoined || s.joinedCount >= s.maxOrders) return s;
        const generatedCode = String(100000 + ((s.joinedCount * 7919 + 41231) % 899999));
        return {
          ...s,
          joinedCount: s.joinedCount + 1,
          userJoined: true,
          pickupCode: generatedCode,
        };
      })
    );
    showToast('Joined campus batch atomically — single-use 6-digit pickup code issued');
  };

  const handleLeaveSlot = (slotId: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId && s.userJoined
          ? { ...s, joinedCount: Math.max(0, s.joinedCount - 1), userJoined: false, pickupCode: undefined }
          : s
      )
    );
    showToast('Removed meal from campus slot (returned to individual delivery)');
  };

  const handleCloseSlotBatch = (slotId: string) => {
    setSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, status: 'AT_DROP_POINT' } : s))
    );
    showToast('Batch closed, restaurants accepted, rider arrived at hostel drop point');
  };

  const handleVerifyPickupCode = (slotId: string, enteredCode: string): boolean => {
    const slot = slots.find((s) => s.id === slotId);
    if (!slot || !slot.pickupCode || enteredCode.trim() !== slot.pickupCode) {
      return false;
    }
    setSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, status: 'COMPLETED' } : s))
    );
    showToast('Pickup code validated — order marked HANDED_OVER & DELIVERED');
    return true;
  };

  // Nutrition & Streak Actions
  const handleApproveRecommendation = (recId: string) => {
    const rec = recommendations.find((r) => r.id === recId);
    if (!rec) return;

    const base = draftMeals ?? approvedMeals;
    let swapped = 0;
    const nextDraft = base.map((m) => {
      if (swapped < 2 && m.status === 'PLANNED' && (m.menuItemId === rec.fromItemId || m.mealType === 'DINNER')) {
        swapped += 1;
        return {
          ...m,
          menuItemId: rec.toItemId,
          reason: `Nutrition Agent swap [${rec.factId}]: ${rec.toItemName}`,
        };
      }
      return m;
    });

    setDraftMeals(nextDraft);
    setRecommendations((prev) =>
      prev.map((r) => (r.id === recId ? { ...r, status: 'APPROVED' } : r))
    );
    showToast('Created Draft schedule version from AI recommendation — review diff in Plan');
  };

  const handleDismissRecommendation = (recId: string) => {
    setRecommendations((prev) =>
      prev.map((r) => (r.id === recId ? { ...r, status: 'REJECTED' } : r))
    );
    showToast('Recommendation dismissed (suppressed for 14 days)');
  };

  const handleDeclareAdvancePause = (reason: string) => {
    setStreakDays((prev) => [
      ...prev,
      {
        istDate: `2026-12-${String(5 + prev.length - 7).padStart(2, '0')}`,
        dayShort: 'Pause',
        status: 'PAUSED',
        note: `Advance pause: ${reason}`,
      },
    ]);
    showToast('Advance pause scheduled — streak preserved without increment');
  };

  const handleRedeemCoupon = (code: string) => {
    setRedeemedCoupons((prev) => (prev.includes(code) ? prev : [...prev, code]));
    showToast(`Coupon ${code} reserved for your next eligible SmartPlan order`);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'nutrition', label: 'Nutrition', icon: HeartPulse },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#171A29]">
      {/* Desktop 3-Zone Top Bar & Compact Mobile Header (56px on mobile) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-base sm:text-lg font-extrabold tracking-tight text-[#171A29] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SwiggyMark className="w-7 h-7" />
            <span>Swiggy SmartPlan</span>
          </button>

          {/* Zone 2: 5 Clean Single-Line Nav Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FC8019] font-semibold'
                      : 'text-[#535665] hover:text-[#171A29]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#FC8019] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleGenerateAiPlan}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Generate Plan
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (bottom padding clears mobile bottom tab bar) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-12">
        {activeTab === 'home' && (
          <HomeView
            persona={persona}
            personas={PERSONAS}
            onSelectPersona={handleSelectPersona}
            meals={draftMeals ?? approvedMeals}
            catalogById={catalogById}
            weeklySpendPaise={weeklyValidation.totalWeeklyPaise}
            autoOrderActive={autoOrderActive}
            mandateState={mandateState}
            approvedVersion={approvedVersion}
            streakCurrent={streakCurrent}
            diversityMetrics={diversityMetrics}
            slots={slots}
            onSkipMeal={handleSkipMeal}
            onToggleSlotForMeal={handleToggleSlotForMeal}
            onNavigate={setActiveTab}
            onTriggerGeneratePlan={handleGenerateAiPlan}
          />
        )}

        {activeTab === 'plan' && (
          <PlanView
            persona={persona}
            approvedMeals={approvedMeals}
            draftMeals={draftMeals}
            approvedVersion={approvedVersion}
            planPaused={planPaused}
            autoOrderActive={autoOrderActive}
            mandateState={mandateState}
            catalog={MENU_CATALOG}
            catalogById={catalogById}
            onGenerateAiPlan={handleGenerateAiPlan}
            onApproveDraft={handleApproveDraft}
            onDiscardDraft={() => {
              setDraftMeals(null);
              showToast('Draft discarded — restored approved version');
            }}
            onReplaceMeal={handleReplaceMeal}
            onSkipMeal={handleSkipMeal}
            onRestoreMeal={handleRestoreMeal}
            onCopyMondayToWeek={handleCopyMondayToWeek}
            onTogglePausePlan={() => {
              setPlanPaused((p) => !p);
              showToast(planPaused ? 'Meal plan resumed' : 'Meal plan paused — queued jobs set to no-op');
            }}
            onToggleAutoOrder={() => {
              setAutoOrderActive((a) => !a);
              showToast(autoOrderActive ? 'Auto-Order deactivated' : 'Auto-Order activated for approved horizon');
            }}
            onNavigateOrders={() => setActiveTab('orders')}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersAndSlotsView
            persona={persona}
            mandateState={mandateState}
            autoOrderActive={autoOrderActive}
            orders={orders}
            slots={slots}
            nextPlannedMeal={nextPlannedMeal}
            catalogById={catalogById}
            onAuthorizeMandate={handleAuthorizeMandate}
            onPauseMandate={handlePauseMandate}
            onRevokeMandate={handleRevokeMandate}
            onSimulateNextOrder={handleSimulateNextOrder}
            onAdvanceOrderState={handleAdvanceOrderState}
            onJoinSlot={handleJoinSlot}
            onLeaveSlot={handleLeaveSlot}
            onCloseSlotBatch={handleCloseSlotBatch}
            onVerifyPickupCode={handleVerifyPickupCode}
          />
        )}

        {activeTab === 'nutrition' && (
          <NutritionAndStreaksView
            persona={persona}
            metrics={diversityMetrics}
            lowCoverageDemo={lowCoverageDemo}
            onToggleLowCoverageDemo={() => setLowCoverageDemo((v) => !v)}
            recommendations={recommendations}
            onApproveRecommendation={handleApproveRecommendation}
            onDismissRecommendation={handleDismissRecommendation}
            streakDays={streakDays}
            streakCurrent={streakCurrent}
            streakBest={streakBest}
            milestones={REWARD_MILESTONES}
            redeemedCoupons={redeemedCoupons}
            onDeclareAdvancePause={handleDeclareAdvancePause}
            onRedeemCoupon={handleRedeemCoupon}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-[#686B78]">
          <span>Swiggy SmartPlan</span>
          <span>Demo mode · No real orders or payments</span>
        </div>
      </footer>

      {/* Mobile Fixed 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#FC8019]' : 'text-[#686B78]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Transient Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-md z-50 bg-[#171A29] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-white/10"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
