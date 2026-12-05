import React, { useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Info,
  Pause,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  DiversityMetrics,
  NutritionRecommendation,
  RewardMilestone,
  StreakDay,
  StudentPersona,
} from '../domain/types';
import { formatInr } from '../domain/planner';

interface NutritionAndStreaksViewProps {
  persona: StudentPersona;
  metrics: DiversityMetrics;
  lowCoverageDemo: boolean;
  onToggleLowCoverageDemo: () => void;
  recommendations: NutritionRecommendation[];
  onApproveRecommendation: (recId: string) => void;
  onDismissRecommendation: (recId: string) => void;
  streakDays: StreakDay[];
  streakCurrent: number;
  streakBest: number;
  milestones: RewardMilestone[];
  redeemedCoupons: string[];
  onDeclareAdvancePause: (reason: string) => void;
  onRedeemCoupon: (code: string) => void;
}

function friendlyTag(factId: string): string {
  if (factId.startsWith('F-FRIED')) return 'Lighter Option';
  if (factId.startsWith('F-PROT')) return 'More Protein';
  return 'More Variety';
}

export function NutritionAndStreaksView({
  persona,
  metrics,
  lowCoverageDemo,
  onToggleLowCoverageDemo,
  recommendations,
  onApproveRecommendation,
  onDismissRecommendation,
  streakDays,
  streakCurrent,
  streakBest,
  milestones,
  redeemedCoupons,
  onDeclareAdvancePause,
  onRedeemCoupon,
}: NutritionAndStreaksViewProps) {
  const [showFormula, setShowFormula] = useState(false);
  const [pauseReason, setPauseReason] = useState('Exam week');
  const [pauseSubmitted, setPauseSubmitted] = useState(false);

  const effectiveHasMacroData = !lowCoverageDemo && metrics.hasEnoughMacroData;
  const effectiveCoveragePct = lowCoverageDemo ? 42 : Math.round(metrics.macroCoverage * 100);

  return (
    <div className="space-y-6">
      {/* Section 1: Nutrition & Food Variety */}
      <section aria-labelledby="nutrition-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 id="nutrition-heading" className="text-xl sm:text-2xl font-bold text-[#171A29]">
              Nutrition &amp; Variety
            </h1>
            <p className="text-xs sm:text-sm text-[#535665] mt-0.5">
              Informational meal insights — not medical advice.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLowCoverageDemo}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#FC8019] text-xs font-medium text-[#171A29] cursor-pointer whitespace-nowrap"
            >
              {lowCoverageDemo ? 'Show Full Data' : 'Test Low Data'}
            </button>
            <button
              type="button"
              onClick={() => setShowFormula((v) => !v)}
              aria-expanded={showFormula}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#171A29] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5" />
              How It Works
              {showFormula ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {showFormula && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs text-[#535665]">
            <ul className="space-y-1">
              <li>• <strong>Food Variety (0–100):</strong> Counts how many food groups you eat each day out of 6.</li>
              <li>• <strong>Cuisine Mix (0–1):</strong> Higher score means more variety across cuisines.</li>
              <li>• <strong>Honest Data:</strong> If fewer than 60% of meals have nutrition info, we hide calorie and protein totals instead of guessing.</li>
            </ul>
          </div>
        )}

        {/* 4 Key Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs text-[#686B78]">Food Variety</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#171A29] tabular-nums">
              {metrics.foodGroupDiversityScore}
              <span className="text-sm font-normal text-[#686B78]"> / 100</span>
            </div>
            <p className="text-[11px] text-[#686B78] mt-1.5">6 food groups</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs text-[#686B78]">Cuisine Mix</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#171A29] tabular-nums">
              {metrics.cuisineEntropy.toFixed(2)}
            </div>
            <p className="text-[11px] text-[#686B78] mt-1.5">0 = single · 1 = diverse</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs text-[#686B78]">Fried Meals</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#D97706] tabular-nums">
              {Math.round(metrics.friedShare * 100)}%
            </div>
            <p className="text-[11px] text-[#686B78] mt-1.5 truncate">
              Top: {metrics.topDishName}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs text-[#686B78]">Daily Protein</div>
            {effectiveHasMacroData && metrics.avgDailyProteinG !== null ? (
              <>
                <div className="mt-1.5 font-mono text-2xl font-bold text-[#171A29] tabular-nums">
                  {metrics.avgDailyProteinG}g
                  <span className="text-xs font-normal text-[#686B78]"> · {metrics.avgDailyEnergyKcal} kcal</span>
                </div>
                <p className="text-[11px] text-[#686B78] mt-1.5">Goal: {persona.proteinTargetG}g/day</p>
              </>
            ) : (
              <>
                <div className="mt-1.5 text-sm font-bold text-[#D97706]">Not enough data</div>
                <p className="text-[11px] text-[#686B78] mt-1.5">
                  Only {effectiveCoveragePct}% of meals have info
                </p>
              </>
            )}
          </div>
        </div>

        {/* Suggested Swaps */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#171A29]">Suggested Swaps</h2>

          {recommendations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-[#686B78]">
              Your recent meals look well balanced.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {recommendations.map((rec) => (
                <article
                  key={rec.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#686B78]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#FC8019]">
                        <Sparkles className="w-3.5 h-3.5" />
                        {friendlyTag(rec.factId)}
                      </span>
                      <span className="tabular-nums">
                        <strong className="font-mono text-[#171A29]">
                          {formatInr(rec.costDeltaPaise, true)}
                        </strong>
                        {rec.proteinDeltaG !== null && (
                          <>
                            {' '}·{' '}
                            <strong className="font-mono text-[#1BA672]">
                              {rec.proteinDeltaG >= 0 ? `+${rec.proteinDeltaG}g` : `${rec.proteinDeltaG}g`} protein
                            </strong>
                          </>
                        )}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#171A29]">{rec.headline}</h3>
                    <p className="text-xs text-[#535665] leading-relaxed">{rec.explanation}</p>
                  </div>

                  <div className="flex items-center gap-2.5 pt-3 border-t border-slate-100">
                    {rec.status === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onApproveRecommendation(rec.id)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Add to Draft Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissRecommendation(rec.id)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#686B78] hover:text-[#171A29] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#1BA672] inline-flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        {rec.status === 'APPROVED' ? 'Added to Draft Plan' : 'Dismissed'}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Streaks & Rewards */}
      <section aria-labelledby="streaks-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="streaks-heading" className="text-lg font-bold text-[#171A29]">
                Meal Streak
              </h2>
              <p className="text-xs text-[#686B78]">
                Restaurant outages and planned pauses never break your streak.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="inline-flex items-center gap-1.5 font-mono text-2xl font-bold text-[#171A29] tabular-nums">
                <Flame className="w-5 h-5 text-[#FC8019]" />
                {streakCurrent}d
              </div>
              <div className="text-[11px] text-[#686B78] tabular-nums">Best: {streakBest}d</div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {streakDays.slice(-7).map((d) => {
              const colorClass =
                d.status === 'COMPLETE'
                  ? 'bg-[#1BA672] text-white border-[#1BA672]'
                  : d.status === 'EXCUSED'
                    ? 'bg-[#FFF4EB] text-[#C25305] border-[#FC8019]/40'
                    : d.status === 'PAUSED'
                      ? 'bg-slate-100 text-[#171A29] border-slate-200'
                      : 'bg-[#FEF2F2] text-[#D92D20] border-[#D92D20]/30';
              return (
                <div
                  key={d.istDate}
                  title={d.note ?? d.status}
                  className={`rounded-xl border p-2.5 text-center ${colorClass}`}
                >
                  <div className="text-[11px] font-medium">{d.dayShort}</div>
                  <div className="mt-1 text-[10px] font-bold">
                    {d.status === 'COMPLETE'
                      ? 'Done'
                      : d.status === 'EXCUSED'
                        ? 'Excused'
                        : d.status === 'PAUSED'
                          ? 'Paused'
                          : 'Missed'}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pauseReason.trim()) return;
              onDeclareAdvancePause(pauseReason.trim());
              setPauseSubmitted(true);
            }}
            className="pt-3 border-t border-slate-100 space-y-2"
          >
            <div className="text-xs font-semibold text-[#171A29] inline-flex items-center gap-1.5">
              <Pause className="w-3.5 h-3.5 text-[#FC8019]" />
              Pause Tomorrow (keeps streak safe)
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="pause-reason-input" className="sr-only">
                Pause reason
              </label>
              <input
                id="pause-reason-input"
                type="text"
                value={pauseReason}
                onChange={(e) => {
                  setPauseReason(e.target.value);
                  setPauseSubmitted(false);
                }}
                placeholder="Reason (e.g., Going home)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-xs text-[#171A29]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Pause Tomorrow
              </button>
            </div>
            {pauseSubmitted && (
              <p className="text-xs text-[#1BA672] font-medium">
                Tomorrow paused — your streak stays safe.
              </p>
            )}
          </form>
        </div>

        {/* Rewards Wallet */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#171A29] inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[#FC8019]" />
              Rewards
            </h3>
            <span className="text-xs font-mono text-[#686B78] tabular-nums">
              {streakCurrent} / 30 days
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {milestones.map((m) => {
              const unlocked = streakCurrent >= m.days;
              const isRedeemed = m.couponCode ? redeemedCoupons.includes(m.couponCode) : false;

              return (
                <div key={m.days} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-mono font-bold tabular-nums ${
                        unlocked ? 'text-[#1BA672]' : 'text-[#686B78]'
                      }`}
                    >
                      Day {m.days}
                    </div>
                    <div className="text-sm font-semibold text-[#171A29]">{m.title}</div>
                  </div>

                  {m.couponCode && unlocked && (
                    <button
                      type="button"
                      disabled={isRedeemed}
                      onClick={() => onRedeemCoupon(m.couponCode!)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        isRedeemed
                          ? 'bg-slate-100 text-[#1BA672] cursor-default'
                          : 'bg-[#FFF4EB] text-[#C25305] hover:bg-[#FC8019] hover:text-white transition-colors'
                      }`}
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      {isRedeemed ? 'Applied' : 'Claim'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
