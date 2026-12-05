import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MandateState,
  MenuItem,
  PlannedMeal,
  PlanValidationResult,
  StudentPersona,
} from '../domain/types';
import { formatInr, validatePlan } from '../domain/planner';
import { DishThumb, VegMark } from './SwiggyVisuals';

interface PlanViewProps {
  persona: StudentPersona;
  approvedMeals: PlannedMeal[];
  draftMeals: PlannedMeal[] | null;
  approvedVersion: number;
  planPaused: boolean;
  autoOrderActive: boolean;
  mandateState: MandateState;
  catalog: MenuItem[];
  catalogById: Map<string, MenuItem>;
  onGenerateAiPlan: () => void;
  onApproveDraft: () => void;
  onDiscardDraft: () => void;
  onReplaceMeal: (mealId: string, newItemId: string) => void;
  onSkipMeal: (mealId: string) => void;
  onRestoreMeal: (mealId: string) => void;
  onCopyMondayToWeek: () => void;
  onTogglePausePlan: () => void;
  onToggleAutoOrder: () => void;
  onNavigateOrders: () => void;
}

export function PlanView({
  persona,
  approvedMeals,
  draftMeals,
  approvedVersion,
  planPaused,
  autoOrderActive,
  mandateState,
  catalog,
  catalogById,
  onGenerateAiPlan,
  onApproveDraft,
  onDiscardDraft,
  onReplaceMeal,
  onSkipMeal,
  onRestoreMeal,
  onCopyMondayToWeek,
  onTogglePausePlan,
  onToggleAutoOrder,
  onNavigateOrders,
}: PlanViewProps) {
  const [selectedDay, setSelectedDay] = useState<number>(4);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [dietFilter, setDietFilter] = useState<'ALL' | 'SAFE_ONLY' | 'POLICY_TEST'>('ALL');

  const activeMeals = draftMeals ?? approvedMeals;
  const validation: PlanValidationResult = useMemo(
    () => validatePlan(activeMeals, catalog, persona),
    [activeMeals, catalog, persona]
  );

  const approvedCostPaise = useMemo(
    () => validatePlan(approvedMeals, catalog, persona).totalWeeklyPaise,
    [approvedMeals, catalog, persona]
  );

  const dayMeta = [
    { idx: 0, label: 'Mon', dateNum: '30' },
    { idx: 1, label: 'Tue', dateNum: '01' },
    { idx: 2, label: 'Wed', dateNum: '02' },
    { idx: 3, label: 'Thu', dateNum: '03' },
    { idx: 4, label: 'Fri', dateNum: '04' },
    { idx: 5, label: 'Sat', dateNum: '05' },
    { idx: 6, label: 'Sun', dateNum: '06' },
  ];

  const selectedDayMeals = activeMeals.filter((m) => m.dayIndex === selectedDay);
  const editingMeal = activeMeals.find((m) => m.id === editingMealId) ?? null;

  const changedCount = useMemo(() => {
    if (!draftMeals) return 0;
    return draftMeals.filter((dm, i) => dm.menuItemId !== approvedMeals[i]?.menuItemId).length;
  }, [draftMeals, approvedMeals]);

  const filteredCatalog = useMemo(() => {
    if (!editingMeal) return [];
    return catalog.filter((item) => {
      if (dietFilter === 'POLICY_TEST') {
        return (
          item.id === 'item-premium-thali' ||
          item.id === 'item-peanut-chutney-special' ||
          item.id === 'item-chicken-bowl'
        );
      }
      if (dietFilter === 'SAFE_ONLY') {
        const mealAllowed = item.mealTypes.includes(editingMeal.mealType);
        const withinBudget = item.pricePaise <= persona.perMealCeilingPaise;
        const dietOk =
          persona.diet === 'NON_VEG' ||
          (persona.diet === 'VEG' && item.veg) ||
          (persona.diet === 'EGGETARIAN' && (item.veg || item.diet === 'EGGETARIAN'));
        return mealAllowed && withinBudget && dietOk;
      }
      return item.mealTypes.includes(editingMeal.mealType) || item.id === 'item-premium-thali';
    });
  }, [catalog, editingMeal, dietFilter, persona]);

  return (
    <div className="space-y-5">
      {/* Top Plan Header */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#686B78]">
              <span className="font-semibold text-[#171A29]">
                {draftMeals ? `Draft v${approvedVersion + 1}` : `Saved Plan v${approvedVersion}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className={planPaused ? 'text-[#D97706] font-semibold' : 'text-[#1BA672] font-semibold'}>
                {planPaused ? 'Paused' : 'Active'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#171A29]">Weekly Meal Plan</h1>
            <p className="text-sm text-[#535665] tabular-nums">
              <span
                className={`font-mono font-semibold ${
                  validation.totalWeeklyPaise > persona.weeklyBudgetPaise ? 'text-[#D92D20]' : 'text-[#171A29]'
                }`}
              >
                {formatInr(validation.totalWeeklyPaise)}
              </span>{' '}
              of {formatInr(persona.weeklyBudgetPaise)} weekly cap · {formatInr(validation.avgPerMealPaise)}/meal avg
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGenerateAiPlan}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Generate AI Plan
            </button>
            <button
              type="button"
              onClick={onCopyMondayToWeek}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Mon
            </button>
            <button
              type="button"
              onClick={onTogglePausePlan}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              {planPaused ? <PlayCircle className="w-4 h-4 text-[#1BA672]" /> : <PauseCircle className="w-4 h-4 text-[#D97706]" />}
              {planPaused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Auto-Order Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-[#535665]">
            <strong className="text-[#171A29]">Auto-Order:</strong>{' '}
            {autoOrderActive
              ? 'On — meals order automatically 45 min before delivery.'
              : mandateState === 'ACTIVE'
                ? 'Ready to turn on.'
                : 'Turn on Auto-Pay first to enable automatic ordering.'}
          </div>
          {mandateState === 'ACTIVE' ? (
            <button
              type="button"
              onClick={onToggleAutoOrder}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoOrderActive
                  ? 'bg-[#1BA672] text-white hover:bg-[#158A5E]'
                  : 'bg-[#171A29] text-white hover:bg-[#282C3F]'
              }`}
            >
              {autoOrderActive ? 'Auto-Order On' : 'Turn On Auto-Order'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateOrders}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#FFF4EB] text-[#C25305] hover:bg-[#FDE6D2] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Set Up Auto-Pay
            </button>
          )}
        </div>
      </section>

      {/* Draft Approval Banner */}
      {draftMeals && (
        <section
          aria-label="Draft schedule version diff"
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
            validation.ok
              ? 'bg-[#FFF4EB] border-[#FC8019]/40'
              : 'bg-[#FEF2F2] border-[#D92D20]/40'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#171A29]">
              {validation.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#1BA672] shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#D92D20] shrink-0" />
              )}
              <span>
                Draft v{approvedVersion + 1} · {changedCount} change{changedCount === 1 ? '' : 's'} ·{' '}
                <span className="font-mono tabular-nums">
                  {formatInr(validation.totalWeeklyPaise - approvedCostPaise, true)}
                </span>
              </span>
            </div>
            <p className="text-xs text-[#535665]">
              {validation.ok
                ? 'Budget, diet, and allergy checks passed. Approve to save.'
                : 'Fix the issues below before saving this draft.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDiscardDraft}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#171A29] hover:bg-slate-50 cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={!validation.ok}
              onClick={onApproveDraft}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1BA672] hover:bg-[#158A5E] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Approve v{approvedVersion + 1}
            </button>
          </div>
        </section>
      )}

      {/* Warnings */}
      {!validation.ok && (
        <section
          role="alert"
          className="bg-white rounded-2xl border border-[#D92D20]/40 p-4 space-y-2"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#D92D20]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Plan Checks Failed ({validation.violations.length})</span>
          </div>
          <ul className="space-y-1 text-xs text-[#282C3F]">
            {validation.violations.map((v, i) => (
              <li key={`${v.mealId}-${i}`}>• {v.message}</li>
            ))}
          </ul>
        </section>
      )}

      {/* 7-Day Selector */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Select day of week"
      >
        {dayMeta.map((d) => {
          const dayMeals = activeMeals.filter((m) => m.dayIndex === d.idx);
          const dayCost = dayMeals.reduce((sum, m) => {
            if (m.status === 'SKIPPED' || m.outcome === 'FOLLOWED_MESS') return sum;
            return sum + (catalogById.get(m.menuItemId)?.pricePaise ?? 0);
          }, 0);
          const active = selectedDay === d.idx;
          return (
            <button
              key={d.idx}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDay(d.idx)}
              className={`min-w-[82px] flex-1 min-h-[62px] px-3 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#171A29] text-white border-[#171A29]'
                  : 'bg-white text-[#171A29] border-slate-200/80 hover:border-[#FC8019]/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={active ? 'text-slate-300' : 'text-[#686B78]'}>{d.label}</span>
                <span className="font-mono font-semibold tabular-nums">{d.dateNum}</span>
              </div>
              <div
                className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                  active ? 'text-[#FC8019]' : 'text-[#171A29]'
                }`}
              >
                {dayCost === 0 ? 'Mess / Off' : formatInr(dayCost)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Day Meals + Swap Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          {selectedDayMeals.map((meal) => {
            const item = catalogById.get(meal.menuItemId);
            if (!item) return null;
            const mealViolations = validation.violations.filter((v) => v.mealId === meal.id);
            const isEditing = editingMealId === meal.id;

            return (
              <div
                key={meal.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 transition-colors ${
                  mealViolations.length > 0
                    ? 'border-[#D92D20]/60'
                    : isEditing
                      ? 'border-[#FC8019]'
                      : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-4">
                  <DishThumb kind={item.dishKind} alt={item.name} className="w-16 h-16 sm:w-20 sm:h-20" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#686B78]">
                      <VegMark veg={item.veg} />
                      <span className="font-semibold text-[#171A29] capitalize">
                        {meal.mealType.toLowerCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{meal.targetTime}</span>
                      {item.nutrition.proteinG !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.nutrition.proteinG}g protein</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#171A29]">{item.name}</h3>
                    <p className="text-xs text-[#686B78]">
                      {item.restaurantName} ·{' '}
                      <span className="font-mono font-semibold text-[#171A29] tabular-nums">
                        {formatInr(item.pricePaise)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#686B78]">
                    {meal.outcome === 'FOLLOWED_MESS'
                      ? 'Hostel Mess'
                      : meal.status === 'SKIPPED'
                        ? 'Skipped'
                        : meal.useCampusSlot
                          ? '9:30 PM Campus Slot'
                          : 'Standard Delivery'}
                  </span>

                  <div className="flex items-center gap-2">
                    {meal.status === 'SKIPPED' ? (
                      <button
                        type="button"
                        onClick={() => onRestoreMeal(meal.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#FFF4EB] text-[#C25305] text-xs font-semibold cursor-pointer"
                      >
                        Restore
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingMealId(isEditing ? null : meal.id)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isEditing
                              ? 'bg-[#171A29] text-white'
                              : 'border border-slate-200 hover:border-[#FC8019] text-[#171A29]'
                          }`}
                        >
                          {isEditing ? 'Done' : 'Replace Dish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSkipMeal(meal.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#686B78] hover:text-[#171A29] hover:bg-slate-100 cursor-pointer"
                        >
                          Skip
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dish Picker / Quick Rules */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 h-fit">
          {editingMeal ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#171A29] capitalize">
                  Pick {editingMeal.dayLabel} {editingMeal.mealType.toLowerCase()}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingMealId(null)}
                  aria-label="Close picker"
                  className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-[#686B78] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl">
                {[
                  { id: 'ALL' as const, label: 'All' },
                  { id: 'SAFE_ONLY' as const, label: 'Safe Picks' },
                  { id: 'POLICY_TEST' as const, label: 'Test Limits' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDietFilter(f.id)}
                    className={`flex-1 min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      dietFilter === f.id
                        ? 'bg-white text-[#171A29] shadow-xs'
                        : 'text-[#686B78] hover:text-[#171A29]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
                {filteredCatalog.map((item) => {
                  const isCurrent = item.id === editingMeal.menuItemId;
                  const overCap = item.pricePaise > persona.perMealCeilingPaise;
                  return (
                    <div key={item.id} className="py-3 flex items-center gap-3">
                      <DishThumb kind={item.dishKind} alt={item.name} className="w-12 h-12" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <VegMark veg={item.veg} />
                          <span className="text-sm font-semibold text-[#171A29] truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="text-xs text-[#686B78] truncate">
                          {item.restaurantName} ·{' '}
                          <span className={`font-mono font-semibold tabular-nums ${overCap ? 'text-[#D92D20]' : 'text-[#171A29]'}`}>
                            {formatInr(item.pricePaise)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => onReplaceMeal(editingMeal.id, item.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isCurrent
                            ? 'bg-slate-100 text-slate-400 cursor-default'
                            : 'bg-[#FFF4EB] text-[#C25305] hover:bg-[#FC8019] hover:text-white transition-colors'
                        }`}
                      >
                        {isCurrent ? 'Picked' : 'Select'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#171A29]">Your Plan Guardrails</h2>
              <ul className="space-y-2 text-xs text-[#535665]">
                <li>• Max {formatInr(persona.perMealCeilingPaise)} per meal and {formatInr(persona.weeklyBudgetPaise)} per week</li>
                <li>• Same dish limited to 2 times per week for variety</li>
                <li>• Allergens and diet conflicts are blocked automatically</li>
              </ul>
              <p className="text-xs text-[#686B78] pt-2 border-t border-slate-100">
                Tap <strong>Replace Dish</strong> on any meal to swap dishes or test budget and allergy blocks.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
