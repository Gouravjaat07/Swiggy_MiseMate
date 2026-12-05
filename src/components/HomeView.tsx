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
import { formatInr } from '../domain/planner';
import { DishThumb, SimulatedRibbon, VegMark } from './SwiggyVisuals';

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
  onNavigate: (tab: 'home' | 'plan' | 'orders' | 'nutrition') => void;
  onTriggerGeneratePlan: () => void;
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
}: HomeViewProps) {
  const todayMeals = meals.filter((m) => m.dayIndex === 4);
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
          aria-label="Switch student persona"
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
              <span>{autoOrderActive ? 'Next Auto-Order' : 'Next Planned Meal'}</span>
              <span className="font-mono text-[#FC8019] tabular-nums">
                {nextMeal ? `${nextMeal.dayLabel} ${nextMeal.targetTime}` : 'No meals'}
              </span>
            </div>

            {nextMeal && nextItem ? (
              <div className="flex items-center gap-4">
                <DishThumb
                  kind={nextItem.dishKind}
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
                    ({formatInr(nextItem.pricePaise)} + {nextMeal.useCampusSlot ? '₹20 slot' : '₹30 delivery'})
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-3">
                <h1 id="next-meal-heading" className="text-2xl font-bold text-white">
                  Plan your weekly meals
                </h1>
                <p className="text-sm text-slate-300 mt-1">
                  Pick a budget and let SmartPlan handle daily meals.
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
              Order Now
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
                    {nextMeal.useCampusSlot ? 'Standard Delivery' : '9:30 PM Slot (Save ₹10)'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('plan')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Swap Dish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSkipMeal(nextMeal.id)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Skip
                </button>
              </>
            )}
          </div>
        </section>

        {/* Student Profile Summary + Roadmap Link */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#171A29]">{persona.name}&apos;s Settings</h2>
              <span className="text-xs font-mono text-[#686B78] tabular-nums">
                Max {formatInr(persona.perMealCeilingPaise)}/meal
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">Allergies Blocked</div>
                <div className="font-semibold text-[#171A29] mt-0.5 capitalize">
                  {persona.allergens.length > 0 ? persona.allergens.join(', ') : 'None'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#686B78]">Auto-Pay</div>
                <div className="font-semibold text-[#171A29] mt-0.5">
                  {mandateState === 'ACTIVE' ? 'Active' : 'Off'}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#686B78]">Monthly Budget</div>
              <div className="text-sm font-semibold text-[#171A29] tabular-nums">
                {formatInr(persona.monthlyBudgetPaise)} / month · {persona.diet === 'NON_VEG' ? 'Non-Veg' : persona.diet === 'EGGETARIAN' ? 'Eggetarian' : 'Veg'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:border-[#FC8019] hover:text-[#FC8019] text-sm font-semibold text-[#171A29] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Plan
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4-Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-[#686B78]">Weekly Budget</div>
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
            {rawBudgetPct}% used
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('nutrition')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>Meal Streak</span>
            <Flame className="w-4 h-4 text-[#FC8019]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
            {streakCurrent} days
          </div>
          <p className="text-[11px] text-[#1BA672] font-medium mt-2">
            {streakCurrent >= 7 ? '₹40 coupon ready' : `${7 - streakCurrent}d to ₹40 off`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nutrition')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>Food Variety</span>
            <Sparkles className="w-4 h-4 text-[#1BA672]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
            {diversityMetrics.foodGroupDiversityScore} / 100
          </div>
          <p className="text-[11px] text-[#686B78] mt-2">6 food groups tracked</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-[#FC8019]/50 p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#686B78]">
            <span>9:30 PM Slot</span>
            <Users className="w-4 h-4 text-[#171A29]" />
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[#171A29] tabular-nums">
            {dinnerSlot ? `${dinnerSlot.joinedCount}/${dinnerSlot.maxOrders}` : '—'}
          </div>
          <p className="text-[11px] text-[#1BA672] font-medium mt-2">₹20 shared delivery</p>
        </button>
      </div>

      {/* Today's Meals + Smart Tip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-[#171A29]">Today&apos;s Meals (Fri)</h2>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="text-xs font-semibold text-[#FC8019] hover:text-[#E56E0C] min-h-[40px] px-2 inline-flex items-center gap-1 cursor-pointer"
            >
              Full Week
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {todayMeals.map((meal) => {
              const item = catalogById.get(meal.menuItemId);
              if (!item) return null;
              return (
                <div key={meal.id} className="py-3.5 flex items-center gap-3.5">
                  <DishThumb kind={item.dishKind} alt={item.name} className="w-14 h-14" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#686B78]">
                      <VegMark veg={item.veg} />
                      <span className="font-medium text-[#171A29] capitalize">
                        {meal.mealType.toLowerCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{meal.targetTime}</span>
                      {meal.status === 'SKIPPED' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">Skipped</span>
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
                      Swap
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#FC8019]">Smart Tip</div>
            <h2 className="text-base font-bold text-[#171A29]">
              Frequent fried dinners this week
            </h2>
            <p className="text-sm text-[#535665] leading-relaxed">
              {Math.round(diversityMetrics.friedShare * 100)}% of your recent meals were fried. Try a lighter swap that stays within your {formatInr(persona.weeklyBudgetPaise)} budget.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('nutrition')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              View Swaps
            </button>
            <button
              type="button"
              onClick={onTriggerGeneratePlan}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:border-[#FC8019] text-[#171A29] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Refresh Week
            </button>
          </div>
        </section>
      </div>

      <SimulatedRibbon compact />
    </div>
  );
}
