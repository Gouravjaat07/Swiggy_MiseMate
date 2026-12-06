import React from 'react';
import {
  ArrowRight,
  ChevronRight,
  Flame,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CampusSlot,
  DiversityMetrics,
  MandateState,
  MenuItem,
  PlannedMeal,
  StudentPersona,
} from '../domain/types';
import { formatInr } from '../app/format';
import { dietLabel } from '../app/labels';
import { DishThumb, SimulatedRibbon, VegMark } from './SwiggyVisuals';
import { useTranslation } from '../i18n/useTranslation';
import type { MealType } from '../domain/types';
import type { TranslationKey } from '../i18n/types';

const MEAL_KEYS: Record<MealType, TranslationKey> = {
  BREAKFAST: 'meal.breakfast', LUNCH: 'meal.lunch', EVENING: 'meal.evening', DINNER: 'meal.dinner', LATE_NIGHT: 'meal.lateNight',
};

interface HomeViewProps {
  persona: StudentPersona;
  personas: StudentPersona[];
  onSelectPersona: (id: string) => void;
  meals: PlannedMeal[];
  catalogById: Map<string, MenuItem>;
  weeklySpendPaise: number;
  autoOrderActive: boolean;
  mandateState: MandateState;
  approvedVersion: number;
  streakCurrent: number;
  diversityMetrics: DiversityMetrics;
  slots: CampusSlot[];
  onSkipMeal: (mealId: string) => void;
  onToggleSlotForMeal: (mealId: string) => void;
  onNavigate: (route: import('../app/router').RouteId) => void;
  onTriggerGeneratePlan: () => void;
  onLogMeal?: (mealId: string) => void;
}

export function HomeView({
  persona,
  personas,
  onSelectPersona,
  meals,
  catalogById,
  weeklySpendPaise,
  autoOrderActive,
  mandateState,
  streakCurrent,
  diversityMetrics,
  slots,
  onSkipMeal,
  onToggleSlotForMeal,
  onNavigate,
  onTriggerGeneratePlan,
  onLogMeal,
}: HomeViewProps) {
  const { t, language } = useTranslation();
  const todayLabel = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
      return '';
    }
  })();
  const datedMeals = todayLabel ? meals.filter((m) => m.istDate === todayLabel) : [];
  const todayMeals = datedMeals.length > 0 ? datedMeals : meals.filter((m) => m.dayIndex === 4);
  const nextMeal =
    todayMeals.find((m) => m.status === 'PLANNED') ??
    meals.find((m) => m.status === 'PLANNED') ??
    meals[0];
  const nextItem = nextMeal ? catalogById.get(nextMeal.menuItemId) : undefined;
  const rawBudgetPct = Math.round((weeklySpendPaise / persona.weeklyBudgetPaise) * 100);
  const dinnerSlot = slots[0];
  const isSlotEligibleMeal =
    nextMeal?.mealType === 'DINNER' || nextMeal?.mealType === 'LATE_NIGHT';

  return (
    <div className="space-y-5">
      {/* Location & Persona Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white rounded-2xl border border-slate-200/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FFF4EB] text-[#FC8019] flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#171A29] truncate">
              {persona.dropPoint}
            </div>
            <p className="text-xs text-[#686B78] truncate">
              {persona.campusName} · {persona.residence}
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl self-start sm:self-auto"
          role="group"
          aria-label={t('nav.switchPersona')}
        >
          {personas.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPersona(p.id)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                p.id === persona.id
                  ? 'bg-white text-[#171A29] shadow-xs'
                  : 'text-[#686B78] hover:text-[#171A29]'
              }`}
            >
              {p.name} ({p.diet === 'NON_VEG' ? 'Non-Veg' : p.diet === 'EGGETARIAN' ? 'Egg' : 'Veg'})
            </button>
          ))}
        </div>
      </div>

      {/* Main Focal Anchor: Next Meal + Student Guardrails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section
          aria-labelledby="next-meal-heading"
          className="lg:col-span-7 bg-[#171A29] text-white rounded-3xl p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
          <span>{autoOrderActive ? t('home.nextAutoOrder') : t('home.nextPlannedMeal')}</span>
              <span className="font-mono text-[#FC8019] tabular-nums">
                {nextMeal ? `${new Intl.DateTimeFormat(language.locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${nextMeal.istDate}T12:00:00Z`))} ${nextMeal.targetTime}` : t('common.noMeals')}
              </span>
            </div>

            {nextMeal && nextItem ? (
              <div className="flex items-center gap-4">
                <DishThumb
                  seedKey={nextItem.seedKey ?? `menu:${nextItem.id}`}
                  alt={nextItem.name}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ring-2 ring-white/15"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <VegMark veg={nextItem.veg} />
                    <span className="text-xs text-slate-300 truncate">{nextItem.restaurantName}</span>
                  </div>
                  <h1
                    id="next-meal-heading"
                    className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug"
                  >
                    {nextItem.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 tabular-nums">
                    <span className="font-mono font-semibold text-white">
                      {formatInr(nextItem.pricePaise + (nextMeal.useCampusSlot ? 2000 : 3000))}
                    </span>{' '}
                    ({formatInr(nextItem.pricePaise)} + {t('home.deliveryPrice', { amount: nextMeal.useCampusSlot ? 20 : 30, mode: nextMeal.useCampusSlot ? t('home.slot930') : t('home.standardDelivery') })})
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-3">
                <h1 id="next-meal-heading" className="text-2xl font-bold text-white">
                  {t('home.emptyMealsTitle')}
                </h1>
                <p className="text-sm text-slate-300 mt-1">
                  {t('home.emptyMealsBody')}
                </p>
              </div>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-white/10 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('home.orderNow')}
              <ArrowRight className="w-4 h-4" />
            </button>
            {nextMeal && nextMeal.status === 'PLANNED' && (
              <>
                {isSlotEligibleMeal ? (
                  <button
                    type="button"
                    onClick={() => onToggleSlotForMeal(nextMeal.id)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {nextMeal.useCampusSlot ? t('home.standardDelivery') : t('home.slotSave')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('plan')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('home.swapDish')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSkipMeal(nextMeal.id)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('common.skip')}
                </button>
                {onLogMeal && nextItem && (
                  <button
                    type="button"
                    onClick={() => onLogMeal(nextMeal.id)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('home.logMeal')}
                  </button>
                )}
              </>
            )}
          </div>
        </section>

        {/* Student Profile Summary + Roadmap Link */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#171A29]">{t('home.settings', { name: persona.name })}</h2>
              <span className="text-xs font-mono text-[#686B78] tabular-nums">
                {t('home.maxPerMeal', { amount: formatInr(persona.perMealCeilingPaise) })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">{t('home.allergiesBlocked')}</div>
                <div className="font-semibold text-[#171A29] mt-0.5 capitalize">
                  {persona.allergens.length > 0 ? persona.allergens.join(', ') : t('common.none')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">{t('home.autoPay')}</div>
                <div className="font-semibold text-[#171A29] mt-0.5">
                  {mandateState === 'ACTIVE' ? t('common.active') : t('common.off')}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#686B78]">{t('home.monthlyBudget')}</div>
              <div className="text-sm font-semibold text-[#171A29] tabular-nums">
                {formatInr(persona.monthlyBudgetPaise)} / {t('home.month')} · {dietLabel(t, persona.diet)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:border-[#FC8019] hover:text-[#FC8019] text-sm font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('home.editPlan')}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4-Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-[#686B78]">{t('home.weeklyBudget')}</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
              {formatInr(weeklySpendPaise)}
            </span>
            <span className="text-xs font-mono text-[#686B78] tabular-nums">
              / {formatInr(persona.weeklyBudgetPaise)}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                rawBudgetPct > 100 ? 'bg-[#D92D20]' : 'bg-[#FC8019]'
              }`}
              style={{ width: `${Math.min(100, rawBudgetPct)}%` }}
            />
          </div>
          <p className={`text-[11px] mt-1.5 tabular-nums ${rawBudgetPct > 100 ? 'text-[#D92D20] font-semibold' : 'text-[#686B78]'}`}>
            {t('home.used', { percent: rawBudgetPct })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('nutrition')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>{t('home.mealStreak')}</span>
            <Flame className="w-4 h-4 text-[#FC8019]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
            {t('home.mealsDays', { count: streakCurrent })}
          </div>
          <p className="text-[11px] text-[#1BA672] font-medium mt-2">
            {streakCurrent >= 7 ? t('home.couponReady') : t('home.daysToCoupon', { days: 7 - streakCurrent })}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nutrition')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>{t('home.foodVariety')}</span>
            <Sparkles className="w-4 h-4 text-[#1BA672]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
            {diversityMetrics.foodGroupDiversityScore} / 100
          </div>
          <p className="text-[11px] text-[#686B78] mt-2">{t('home.foodGroupsTracked')}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>{t('home.slot930')}</span>
            <Users className="w-4 h-4 text-[#171A29]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
              {dinnerSlot ? `${dinnerSlot.joinedCount}/${dinnerSlot.maxOrders}` : '—'}
          </div>
          <p className="text-[11px] text-[#1BA672] font-medium mt-2">{t('home.sharedDelivery')}</p>
        </button>
      </div>

      {/* Today's Meals + Smart Tip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-[#171A29]">{t('home.todaysMeals')} (Fri)</h2>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="text-xs font-semibold text-[#FC8019] hover:text-[#E56E0C] min-h-[40px] px-2 inline-flex items-center gap-1 cursor-pointer"
            >
              {t('home.fullWeek')}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {todayMeals.map((meal) => {
              const item = catalogById.get(meal.menuItemId);
              if (!item) return null;
              return (
                <div key={meal.id} className="py-3.5 flex items-center gap-3.5">
                  <DishThumb seedKey={item.seedKey ?? `menu:${item.id}`} alt={item.name} className="w-14 h-14" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#686B78]">
                      <VegMark veg={item.veg} />
                      <span className="font-medium text-[#171A29] capitalize">
                        {t(MEAL_KEYS[meal.mealType])}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{meal.targetTime}</span>
                      {meal.status === 'SKIPPED' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">{t('common.skipped')}</span>
                        </>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-[#171A29] truncate mt-0.5">
                      {item.name}
                    </div>
                    <div className="text-xs text-[#686B78] truncate">
                      {item.restaurantName} · {formatInr(item.pricePaise)}
                    </div>
                  </div>

                  {meal.status === 'PLANNED' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('plan')}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#FC8019] text-xs font-medium text-[#171A29] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t('home.swap')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#FC8019]">{t('home.smartTip')}</div>
            <h2 className="text-base font-bold text-[#171A29]">
              {t('home.smartTipTitle')}
            </h2>
            <p className="text-sm text-[#535665] leading-relaxed">
              {t('home.smartTipBody', { percent: Math.round(diversityMetrics.friedShare * 100), budget: formatInr(persona.weeklyBudgetPaise) })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('nutrition')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {t('home.viewSwaps')}
            </button>
            <button
              type="button"
              onClick={onTriggerGeneratePlan}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:border-[#FC8019] text-[#171A29] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {t('home.refreshWeek')}
            </button>
          </div>
        </section>
      </div>

      <SimulatedRibbon compact />
    </div>
  );
}
