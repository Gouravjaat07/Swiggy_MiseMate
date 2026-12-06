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
import { validatePlan } from '../domain/planner';
import { formatInr } from '../app/format';
import { DishThumb, VegMark } from './SwiggyVisuals';
import { MealTimeEditor } from './MealTimeEditor';
import { useTranslation } from '../i18n/useTranslation';
import type { MealType } from '../domain/types';
import type { TranslationKey } from '../i18n/types';

const MEAL_KEYS: Record<MealType, TranslationKey> = {
  BREAKFAST: 'meal.breakfast', LUNCH: 'meal.lunch', EVENING: 'meal.evening', DINNER: 'meal.dinner', LATE_NIGHT: 'meal.lateNight',
};

export interface ServerValidationView {
  ok: boolean;
  violations: Array<{ mealSlotId: string; code: string; message: string }>;
  warnings: Array<{ mealSlotId: string; code: string; message: string }>;
  totalPaise: number;
  avgPerMealPaise: number;
}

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
  onChangeMealTime?: (mealId: string, time: string, applyToAll: boolean) => Promise<boolean>;
  onSkipMeal: (mealId: string) => void;
  onRestoreMeal: (mealId: string) => void;
  onCopyMondayToWeek: () => void;
  onTogglePausePlan: () => void;
  onToggleAutoOrder: () => void;
  onNavigateOrders: () => void;
  periodType?: 'WEEK' | 'MONTH';
  periodBudgetPaise?: number;
  serverValidation?: ServerValidationView | null;
  onValidate?: () => void;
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
  onChangeMealTime,
  onSkipMeal,
  onRestoreMeal,
  onCopyMondayToWeek,
  onTogglePausePlan,
  onToggleAutoOrder,
  onNavigateOrders,
  periodType,
  periodBudgetPaise,
  serverValidation,
  onValidate,
}: PlanViewProps) {
  const { t, language } = useTranslation();
  const [selectedDay, setSelectedDay] = useState<number>(4);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [timeFor, setTimeFor] = useState<string | null>(null);
  const [dietFilter, setDietFilter] = useState<'ALL' | 'SAFE_ONLY' | 'POLICY_TEST'>('ALL');

  const activeMeals = draftMeals ?? approvedMeals;
  const localValidation: PlanValidationResult = useMemo(
    () => validatePlan(activeMeals, catalog, persona),
    [activeMeals, catalog, persona]
  );
  // The backend is authoritative: prefer server validation when the connected
  // app provides it; the local rules remain as an offline/UI fallback.
  const validation: PlanValidationResult = useMemo(() => {
    if (!serverValidation) return localValidation;
    return {
      ok: serverValidation.ok,
      violations: serverValidation.violations.map((v) => ({ mealId: v.mealSlotId, code: 'ITEM_UNAVAILABLE' as const, message: v.message })),
      totalWeeklyPaise: serverValidation.totalPaise,
      avgPerMealPaise: serverValidation.avgPerMealPaise,
    };
  }, [serverValidation, localValidation]);
  const serverWarnings = serverValidation?.warnings ?? [];

  const approvedCostPaise = useMemo(
    () => validatePlan(approvedMeals, catalog, persona).totalWeeklyPaise,
    [approvedMeals, catalog, persona]
  );

  // Day tabs follow the actual plan dates (week or month), never fixed demo dates.
  const dayMeta = useMemo(() => {
    const byIndex = new Map<number, string>();
    for (const m of activeMeals) {
      if (!byIndex.has(m.dayIndex)) byIndex.set(m.dayIndex, m.istDate);
    }
    const fmt = new Intl.DateTimeFormat(language.locale, { weekday: 'short', timeZone: 'UTC' });
    return [...byIndex.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([idx, istDate]) => ({
        idx,
        label: (() => { try { return fmt.format(new Date(`${istDate}T12:00:00Z`)); } catch { return istDate; } })(),
        dateNum: istDate.slice(8, 10),
      }));
  }, [activeMeals, language.locale]);

  const effectiveDay = dayMeta.some((d) => d.idx === selectedDay) ? selectedDay : (dayMeta[0]?.idx ?? 0);
  const selectedDayMeals = activeMeals.filter((m) => m.dayIndex === effectiveDay);
  const editingMeal = activeMeals.find((m) => m.id === editingMealId) ?? null;

  const changedCount = useMemo(() => {
    if (!draftMeals) return 0;
    return draftMeals.filter((dm, i) => dm.menuItemId !== approvedMeals[i]?.menuItemId).length;
  }, [draftMeals, approvedMeals]);
  const changesLabel = changedCount === 0
    ? t('plan.noChanges')
    : t('plan.draftChanges', { count: changedCount, amount: formatInr(validation.totalWeeklyPaise - approvedCostPaise, true) });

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
                {draftMeals ? t('plan.draft') : t('plan.saved')}
              </span>
              <span aria-hidden="true">·</span>
              <span className={planPaused ? 'text-[#D97706] font-semibold' : 'text-[#1BA672] font-semibold'}>
                {planPaused ? t('common.paused') : t('common.active')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#171A29]">{t('plan.title')}</h1>
            <p className="text-sm text-[#535665] tabular-nums">
              <span
                className={`font-mono font-semibold ${
                  validation.totalWeeklyPaise > (periodBudgetPaise ?? persona.weeklyBudgetPaise) ? 'text-[#D92D20]' : 'text-[#171A29]'
                }`}
              >
                {formatInr(validation.totalWeeklyPaise)}
              </span>{' '}
              {periodType === 'MONTH'
                ? t('plan.monthlySummary', { spent: formatInr(validation.totalWeeklyPaise), amount: formatInr(periodBudgetPaise ?? persona.monthlyBudgetPaise), average: formatInr(validation.avgPerMealPaise) })
                : t('plan.weeklySummary', { spent: formatInr(validation.totalWeeklyPaise), amount: formatInr(periodBudgetPaise ?? persona.weeklyBudgetPaise), average: formatInr(validation.avgPerMealPaise) })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGenerateAiPlan}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {t('plan.generate')}
            </button>
            <button
              type="button"
              onClick={onCopyMondayToWeek}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {t('plan.copyMon')}
            </button>
            {onValidate && (
              <button
                type="button"
                onClick={onValidate}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('plan.validate')}
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePausePlan}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              {planPaused ? <PlayCircle className="w-4 h-4 text-[#1BA672]" /> : <PauseCircle className="w-4 h-4 text-[#D97706]" />}
              {planPaused ? t('plan.resume') : t('plan.pause')}
            </button>
          </div>
        </div>

        {/* Auto-Order Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-[#535665]">
            <strong className="text-[#171A29]">{t('plan.autoOrder')}</strong>{' '}
            {autoOrderActive
              ? t('plan.autoOnDescription')
              : mandateState === 'ACTIVE'
                ? t('plan.readyToTurnOn')
                : t('plan.turnOnPayFirst')}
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
              {autoOrderActive ? t('plan.autoOrderOn') : t('plan.turnOnAutoOrder')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateOrders}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#FFF4EB] text-[#C25305] hover:bg-[#FDE6D2] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('plan.setupAutoPay')}
            </button>
          )}
        </div>
      </section>

      {/* Draft Approval Banner */}
      {draftMeals && (
        <section
          aria-label={changesLabel}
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
                {changesLabel}
              </span>
            </div>
            <p className="text-xs text-[#535665]">
              {validation.ok
                ? t('plan.draftValid')
                : t('plan.draftInvalid')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDiscardDraft}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#171A29] hover:bg-slate-50 cursor-pointer"
            >
              {t('plan.discardButton')}
            </button>
            <button
              type="button"
              disabled={!validation.ok}
              onClick={onApproveDraft}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1BA672] hover:bg-[#158A5E] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {t('plan.approveVersion')}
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
            <span>{t('plan.checksFailed', { count: validation.violations.length })}</span>
          </div>
          <ul className="space-y-1 text-xs text-[#282C3F]">
            {validation.violations.map((v, i) => (
              <li key={`${v.mealId}-${i}`}>• {v.message}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Server warnings (informational; do not block approval) */}
      {serverWarnings.length > 0 && (
        <section className="bg-[#FFFAEB] rounded-2xl border border-[#F79009]/40 p-4 space-y-2">
          <div className="text-sm font-bold text-[#B54708]">{t('plan.serverChecks')}</div>
          <ul className="space-y-1 text-xs text-[#282C3F]">
            {serverWarnings.slice(0, 8).map((w, i) => (
              <li key={`${w.mealSlotId}-${i}`}>• {w.message}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Day Selector */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label={t('plan.selectDay')}
      >
        {dayMeta.map((d) => {
          const dayMeals = activeMeals.filter((m) => m.dayIndex === d.idx);
          const dayCost = dayMeals.reduce((sum, m) => {
            if (m.status === 'SKIPPED' || m.outcome === 'FOLLOWED_MESS') return sum;
            return sum + (catalogById.get(m.menuItemId)?.pricePaise ?? 0);
          }, 0);
          const active = effectiveDay === d.idx;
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
                {dayCost === 0 ? t('plan.messOff') : formatInr(dayCost)}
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
                  <DishThumb seedKey={item.seedKey ?? `menu:${item.id}`} alt={item.name} className="w-16 h-16 sm:w-20 sm:h-20" />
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
                          <span className="font-mono tabular-nums">{t('plan.proteinAmount', { amount: item.nutrition.proteinG })}</span>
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
                      ? t('plan.hostelMess')
                      : meal.status === 'SKIPPED'
                          ? t('common.skipped')
                        : meal.useCampusSlot
                          ? t('plan.campusSlot')
                          : t('plan.standardDelivery')}
                  </span>

                  <div className="flex items-center gap-2">
                    {meal.status === 'SKIPPED' ? (
                      <button
                        type="button"
                        onClick={() => onRestoreMeal(meal.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#FFF4EB] text-[#C25305] text-xs font-semibold cursor-pointer"
                      >
                        {t('plan.restore')}
                      </button>
                    ) : (
                      <>
                        {onChangeMealTime && (
                          <button
                            type="button"
                            onClick={() => setTimeFor(meal.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#FC8019] text-xs font-semibold text-[#171A29] transition-colors cursor-pointer"
                          >
                            {t('plan.changeTime')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingMealId(isEditing ? null : meal.id)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isEditing
                              ? 'bg-[#171A29] text-white'
                              : 'border border-slate-200 hover:border-[#FC8019] text-[#171A29]'
                          }`}
                        >
                          {isEditing ? t('common.done') : t('common.replaceDish')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSkipMeal(meal.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#686B78] hover:text-[#171A29] hover:bg-slate-100 cursor-pointer"
                        >
                          {t('plan.skip')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {timeFor === meal.id && onChangeMealTime && (
                  <MealTimeEditor
                    mealLabel={t(MEAL_KEYS[meal.mealType])}
                    currentTime={meal.targetTime}
                    otherCount={activeMeals.filter((m) => m.mealType === meal.mealType && m.id !== meal.id && m.status !== 'SKIPPED' && m.status !== 'CANCELLED').length}
                    onClose={() => setTimeFor(null)}
                    onSave={(time, applyToAll) => onChangeMealTime(meal.id, time, applyToAll)}
                  />
                )}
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
                  {t('plan.pickMeal', { day: new Intl.DateTimeFormat(language.locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${editingMeal.istDate}T12:00:00Z`)), meal: t(MEAL_KEYS[editingMeal.mealType]) })}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingMealId(null)}
                  aria-label={t('plan.closePicker')}
                  className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-[#686B78] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl">
                {[
                  { id: 'ALL' as const, label: t('plan.allDiets') },
                  { id: 'SAFE_ONLY' as const, label: t('plan.safePicks') },
                  { id: 'POLICY_TEST' as const, label: t('plan.testLimits') },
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
                      <DishThumb seedKey={item.seedKey ?? `menu:${item.id}`} alt={item.name} className="w-12 h-12" />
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
                        {isCurrent ? t('common.picked') : t('common.select')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#171A29]">{t('plan.guardrails')}</h2>
              <ul className="space-y-2 text-xs text-[#535665]">
                <li>• {t('plan.maxPerMeal', { mealCap: formatInr(persona.perMealCeilingPaise), weeklyCap: formatInr(persona.weeklyBudgetPaise) })}</li>
                <li>• {t('plan.repeatLimit')}</li>
                <li>• {t('plan.allergyGuard')}</li>
              </ul>
              <p className="text-xs text-[#686B78] pt-2 border-t border-slate-100">
                {t('plan.replaceTip')}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
