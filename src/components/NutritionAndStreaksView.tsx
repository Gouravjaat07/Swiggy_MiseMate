import React, { useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Drumstick,
  Flame,
  Gift,
  Info,
  Medal,
  Pause,
  Salad,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Trophy,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react';
import {
  DiversityMetrics,
  NutritionRecommendation,
  StudentPersona,
} from '../domain/types';
import { formatInr, formatDate } from '../app/format';
import { useTranslation } from '../i18n/useTranslation';
import type { TranslationKey } from '../i18n/types';
import { Money, StatusBadge } from '../app/ui';

export interface ServerStreakDay {
  date: string;
  status: 'COMPLETE' | 'PAUSED' | 'MISSED';
  evidence: string;
}

export interface ServerStreak {
  current: number;
  best: number;
  days: ServerStreakDay[];
}

export interface ServerReward {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  milestoneDays: number;
  rewardType: string;
  discountPaise: number;
  minOrderPaise: number;
  validTo: string | null;
  eligible: boolean;
  claimed: unknown | null;
}

interface NutritionAndStreaksViewProps {
  persona: StudentPersona;
  metrics: DiversityMetrics;
  lowCoverageDemo: boolean;
  onToggleLowCoverageDemo: () => void;
  recommendations: NutritionRecommendation[];
  onApproveRecommendation: (recId: string) => void;
  onDismissRecommendation: (recId: string) => void;
  serverStreak: ServerStreak | null;
  serverRewards: ServerReward[] | null;
  onClaimReward: (rewardId: string) => void;
  onPauseDay: (date: string, reason: string) => void;
  onSelfReport: () => void;
  streakBusy: boolean;
  /** Render only the given workspace sections (defaults to all). */
  sections?: NutritionSection[];
}

export type NutritionSection = 'nutrition' | 'streaks' | 'rewards';

const ALL_NUTRITION_SECTIONS: NutritionSection[] = ['nutrition', 'streaks', 'rewards'];

function friendlyTag(factId: string, t: (key: TranslationKey) => string): string {
  if (factId.startsWith('F-FRIED')) return t('nutrition.lighterOption');
  if (factId.startsWith('F-PROT')) return t('nutrition.moreProtein');
  return t('nutrition.moreVariety');
}

function formatDateLabel(iso: string): string {
  try {
    return formatDate(iso.slice(0, 10));
  } catch {
    return iso.slice(0, 10);
  }
}

/** Local SVG medal artwork; color follows the reward state. Never a remote image. */
function RewardMedal({ milestoneDays, state }: { milestoneDays: number; state: 'locked' | 'claimable' | 'claimed' }) {
  const { t } = useTranslation();
  const palette = state === 'claimed'
    ? { ring: '#1BA672', fill: '#E7F6F0', ribbon: '#1BA672', text: '#0E6E4E' }
    : state === 'claimable'
      ? { ring: '#FC8019', fill: '#FFF4EB', ribbon: '#FC8019', text: '#C25305' }
      : { ring: '#CBD5E1', fill: '#F1F5F9', ribbon: '#94A3B8', text: '#64748B' };
  return (
    <svg viewBox="0 0 72 84" className="w-16 h-[4.5rem] shrink-0" aria-hidden="true">
      <path d="M24 0h8l-6 26h-8z" fill={palette.ribbon} opacity="0.85" />
      <path d="M40 0h8l-6 26h-8z" fill={palette.ribbon} opacity="0.6" />
      <circle cx="36" cy="52" r="26" fill={palette.fill} stroke={palette.ring} strokeWidth="3" />
      <circle cx="36" cy="52" r="20" fill="none" stroke={palette.ring} strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      <text x="36" y="50" textAnchor="middle" fontSize="17" fontWeight="800" fill={palette.text}>{milestoneDays}</text>
      <text x="36" y="62" textAnchor="middle" fontSize="8" fontWeight="700" fill={palette.text} opacity="0.8">{t('rewards.daysBadge')}</text>
    </svg>
  );
}

type RewardVisual = 'locked' | 'claimable' | 'claimed';

function rewardVisual(r: ServerReward): RewardVisual {
  if (r.claimed) return 'claimed';
  if (r.eligible) return 'claimable';
  return 'locked';
}

const REWARD_TYPE_ICON: Record<string, typeof Gift> = {
  COUPON: Ticket,
  OFFER: Gift,
  BADGE: Medal,
  PREMIUM: Trophy,
  FEE_BENEFIT: Star,
};

function MetricShell({ icon, tint, label, children }: {
  icon: React.ReactNode;
  tint: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col gap-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${tint}`} aria-hidden>
          {icon}
        </span>
        <div className="text-xs font-semibold text-[#535665] truncate">{label}</div>
      </div>
      {children}
    </div>
  );
}

function ProgressBar({ pct, tone, label }: { pct: number; tone: 'green' | 'orange' | 'amber'; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const color = tone === 'green' ? 'bg-[#1BA672]' : tone === 'orange' ? 'bg-[#FC8019]' : 'bg-[#D97706]';
  return (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={label}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function NutritionAndStreaksView({
  persona,
  metrics,
  lowCoverageDemo,
  onToggleLowCoverageDemo,
  recommendations,
  onApproveRecommendation,
  onDismissRecommendation,
  serverStreak,
  serverRewards,
  onClaimReward,
  onPauseDay,
  onSelfReport,
  streakBusy,
  sections = ALL_NUTRITION_SECTIONS,
}: NutritionAndStreaksViewProps) {
  const { t, language } = useTranslation();
  const show = (s: NutritionSection) => sections.includes(s);
  const [showFormula, setShowFormula] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [pauseDate, setPauseDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [pauseReason, setPauseReason] = useState('EXAM');

  const effectiveHasMacroData = !lowCoverageDemo && metrics.hasEnoughMacroData;
  const effectiveCoveragePct = lowCoverageDemo ? 42 : Math.round(metrics.macroCoverage * 100);
  const hasMealData = metrics.totalMeals > 0;
  const friedPct = Math.round(metrics.friedShare * 100);
  const rewards = serverRewards || [];
  const availableCount = rewards.filter((r) => r.eligible && !r.claimed).length;
  const claimedCount = rewards.filter((r) => !!r.claimed).length;

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2400);
    } catch {
      /* clipboard unavailable; code remains visible for manual copy */
    }
  };

  return (
    <div className="space-y-6">
      {show('nutrition') && (
      <section aria-labelledby="nutrition-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 id="nutrition-heading" className="text-xl sm:text-2xl font-bold text-[#171A29] inline-flex items-center gap-2">
              <Salad className="w-6 h-6 text-[#1BA672]" aria-hidden />
              {t('nutrition.title')}
            </h1>
            <p className="text-xs sm:text-sm text-[#535665] mt-0.5">
              {t('nutrition.disclaimer')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLowCoverageDemo}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#FC8019] text-xs font-medium text-[#171A29] cursor-pointer whitespace-nowrap"
            >
              {lowCoverageDemo ? t('nutrition.showFull') : t('nutrition.testLow')}
            </button>
            <button
              type="button"
              onClick={() => setShowFormula((v) => !v)}
              aria-expanded={showFormula}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#171A29] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5" aria-hidden />
              {t('nutrition.howItWorks')}
              {showFormula ? <ChevronUp className="w-3.5 h-3.5" aria-hidden /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden />}
            </button>
          </div>
        </div>

        {showFormula && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs text-[#535665]">
            <ul className="space-y-1">
              <li>• {t('nutrition.foodVarietyFormula')}</li>
              <li>• {t('nutrition.cuisineFormula')}</li>
              <li>• {t('nutrition.honestData')}</li>
            </ul>
          </div>
        )}

        {/* 4 Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <MetricShell icon={<Salad className="w-4 h-4" aria-hidden />} tint="bg-[#E7F6F0] text-[#1BA672]" label={t('home.foodVariety')}>
            <div className="font-mono text-2xl font-bold text-[#171A29] tabular-nums">
              {metrics.foodGroupDiversityScore}
              <span className="text-sm font-normal text-[#686B78]"> / 100</span>
            </div>
            <ProgressBar pct={metrics.foodGroupDiversityScore} tone="green" label={`${metrics.foodGroupDiversityScore}/100`} />
            <p className="text-[11px] text-[#686B78]">{t('home.foodGroupsTracked')}</p>
          </MetricShell>

          <MetricShell icon={<UtensilsCrossed className="w-4 h-4" aria-hidden />} tint="bg-[#FFF4EB] text-[#C25305]" label={t('nutrition.cuisineMix')}>
            <div className="font-mono text-2xl font-bold text-[#171A29] tabular-nums">
              {metrics.cuisineEntropy.toFixed(2)}
            </div>
            <ProgressBar pct={metrics.cuisineEntropy * 100} tone="orange" label={metrics.cuisineEntropy.toFixed(2)} />
            <p className="text-[11px] text-[#686B78]">{t('nutrition.entropyHint')}</p>
          </MetricShell>

          <MetricShell icon={<Flame className="w-4 h-4" aria-hidden />} tint="bg-[#FEF3E2] text-[#D97706]" label={t('nutrition.friedMeals')}>
            <div className="font-mono text-2xl font-bold text-[#D97706] tabular-nums">
              {friedPct}%
            </div>
            <ProgressBar pct={friedPct} tone="amber" label={`${friedPct}%`} />
            <p className="text-[11px] text-[#686B78] truncate">
              {t('nutrition.top', { name: metrics.topDishName })}
            </p>
          </MetricShell>

          <MetricShell icon={<Drumstick className="w-4 h-4" aria-hidden />} tint="bg-[#EEF2FF] text-[#3B5BFD]" label={t('nutrition.dailyProtein')}>
            {effectiveHasMacroData && metrics.avgDailyProteinG !== null ? (
              <>
                <div className="font-mono text-2xl font-bold text-[#171A29] tabular-nums">
                  {t('nutrition.proteinEnergy', { protein: metrics.avgDailyProteinG, energy: metrics.avgDailyEnergyKcal ?? 0 })}
                </div>
                <p className="text-[11px] text-[#686B78]">{t('nutrition.proteinGoal', { amount: persona.proteinTargetG })}</p>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-[#D97706]">{t('nutrition.notEnough')}</div>
                <ProgressBar pct={effectiveCoveragePct} tone="amber" label={`${effectiveCoveragePct}%`} />
                <p className="text-[11px] text-[#686B78]">
                  {t('nutrition.coverage', { percent: effectiveCoveragePct })}
                </p>
              </>
            )}
          </MetricShell>
        </div>

        {/* Suggested Swaps */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#171A29] inline-flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#FC8019]" aria-hidden />
            {t('nutrition.suggestedSwaps')}
          </h2>

          {!hasMealData ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 text-center space-y-2">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-[#E7F6F0] text-[#1BA672] flex items-center justify-center">
                <Wheat className="w-5 h-5" aria-hidden />
              </div>
              <h3 className="text-base font-bold text-[#171A29]">{t('nutrition.noDataTitle')}</h3>
              <p className="text-sm text-[#686B78] max-w-md mx-auto">{t('nutrition.noDataBody')}</p>
            </div>
          ) : recommendations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-[#686B78]">
              {t('nutrition.wellBalanced')}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {recommendations.map((rec) => (
                <article
                  key={rec.id}
                  className="min-w-0 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#686B78]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#FC8019]">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden />
                        {friendlyTag(rec.factId, t)}
                      </span>
                      <span className="tabular-nums whitespace-nowrap">
                        <strong className="font-mono text-[#171A29]">
                          {formatInr(rec.costDeltaPaise, true)}
                        </strong>
                        {rec.proteinDeltaG !== null && (
                          <>
                            {' '}·{' '}
                            <strong className="font-mono text-[#1BA672]">
                              {t('nutrition.proteinDelta', { amount: `${rec.proteinDeltaG >= 0 ? '+' : ''}${rec.proteinDeltaG}` })}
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
                          {t('nutrition.addDraft')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissRecommendation(rec.id)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#686B78] hover:text-[#171A29] cursor-pointer"
                        >
                          {t('common.dismiss')}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#1BA672] inline-flex items-center gap-1.5">
                        <Check className="w-4 h-4" aria-hidden />
                        {rec.status === 'APPROVED' ? t('nutrition.addedDraft') : t('rewards.dismissed')}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {(show('streaks') || show('rewards')) && (
      <section aria-labelledby="streaks-heading" className="space-y-5 pt-1">
        {show('streaks') && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="streaks-heading" className="text-lg font-bold text-[#171A29] inline-flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#FC8019]" aria-hidden />
                {t('streak.title')}
              </h2>
              <p className="text-xs text-[#686B78] mt-0.5">
                {t('streak.serverNote')}
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="text-center rounded-2xl bg-[#FFF4EB] border border-[#FC8019]/25 px-4 py-2.5 min-w-[92px]">
                <div className="font-mono text-2xl font-bold text-[#C25305] tabular-nums leading-none">
                  {serverStreak?.current ?? 0}
                </div>
                <div className="text-[10px] font-bold text-[#9A5B13] uppercase tracking-wide mt-1">{t('streak.currentLabel')}</div>
              </div>
              <div className="text-center rounded-2xl bg-[#F5F6F8] border border-slate-200/80 px-4 py-2.5 min-w-[92px]">
                <div className="font-mono text-2xl font-bold text-[#171A29] tabular-nums leading-none">
                  {serverStreak?.best ?? 0}
                </div>
                <div className="text-[10px] font-bold text-[#686B78] uppercase tracking-wide mt-1">{t('streak.bestLabel')}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div className="lg:col-span-3 min-w-0 space-y-2.5">
              <h3 className="text-xs font-bold text-[#535665] uppercase tracking-wide">{t('streak.weekActivity')}</h3>
              {!serverStreak || (serverStreak.current === 0 && serverStreak.best === 0 && (serverStreak.days || []).length === 0) ? (
                <p className="text-xs text-[#686B78] rounded-xl bg-[#F5F6F8] px-4 py-3">{t('streak.logToStart')}</p>
              ) : (
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {(serverStreak.days || []).slice(-7).map((d) => {
                    const colorClass =
                      d.status === 'COMPLETE'
                        ? 'bg-[#1BA672] text-white border-[#1BA672]'
                        : d.status === 'PAUSED'
                          ? 'bg-slate-100 text-[#171A29] border-slate-200'
                          : 'bg-[#FEF2F2] text-[#D92D20] border-[#D92D20]/30';
                    const dayStateLabel = d.status === 'COMPLETE'
                      ? t('streak.done')
                      : d.status === 'PAUSED'
                        ? t('common.paused')
                        : t('streak.missed');
                    let dayShort = d.date.slice(5);
                    try {
                      dayShort = new Intl.DateTimeFormat(language.locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`));
                    } catch { /* keep fallback */ }
                    return (
                      <div
                        key={d.date}
                        title={`${formatDate(d.date)} · ${dayStateLabel}`}
                        className={`rounded-xl border p-2 sm:p-2.5 text-center min-w-0 ${colorClass}`}
                      >
                        <div className="text-[11px] font-medium truncate">{dayShort}</div>
                        <div className="mt-1 text-[10px] font-bold truncate">
                          {dayStateLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                disabled={streakBusy}
                onClick={onSelfReport}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:border-[#FC8019] cursor-pointer disabled:opacity-50"
              >
                {t('streak.selfReport')}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!pauseDate) return;
                onPauseDay(pauseDate, pauseReason);
              }}
              className="lg:col-span-2 min-w-0 rounded-2xl bg-[#F5F6F8] border border-slate-200/80 p-4 space-y-2.5 h-fit"
            >
              <div className="text-xs font-bold text-[#171A29] inline-flex items-center gap-1.5">
                <Pause className="w-3.5 h-3.5 text-[#FC8019]" aria-hidden />
                {t('streak.pauseTomorrow')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                <label className="block text-xs text-[#535665]">{t('streak.pauseDate')}
                  <input
                    type="date"
                    value={pauseDate}
                    onChange={(e) => setPauseDate(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs text-[#171A29]"
                  />
                </label>
                <label className="block text-xs text-[#535665]">{t('streak.pauseReason')}
                  <select
                    value={pauseReason}
                    onChange={(e) => setPauseReason(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-xs text-[#171A29] bg-white"
                  >
                    {['EXAM', 'TRAVEL', 'HEALTH', 'FESTIVAL', 'OTHER'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="submit"
                disabled={streakBusy}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] hover:bg-[#282C3F] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {t('streak.pauseAdd')}
              </button>
            </form>
          </div>
        </div>
        )}

        {show('rewards') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#171A29] inline-flex items-center gap-2">
                <Award className="w-5 h-5 text-[#FC8019]" aria-hidden />
                {t('rewards.title')}
              </h2>
              <p className="text-xs text-[#686B78] mt-0.5">{t('rewards.demoNote')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusBadge tone={availableCount > 0 ? 'success' : 'neutral'}>
                {t('rewards.summaryAvailable')}: {availableCount}
              </StatusBadge>
              <StatusBadge tone="info">
                {t('rewards.summaryClaimed')}: {claimedCount}
              </StatusBadge>
              <StatusBadge tone="neutral">
                {t('rewards.daysProgress', { current: serverStreak?.best ?? 0 })}
              </StatusBadge>
            </div>
          </div>

          {rewards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 text-center space-y-2">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-[#FFF4EB] text-[#FC8019] flex items-center justify-center">
                <Gift className="w-5 h-5" aria-hidden />
              </div>
              <p className="text-sm text-[#686B78]">{t('rewards.empty')}</p>
            </div>
          ) : (
            <>
              <h3 className="text-sm font-bold text-[#535665] uppercase tracking-wide">{t('rewards.milestonesTitle')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {rewards.map((r) => {
                  const visual = rewardVisual(r);
                  const TypeIcon = REWARD_TYPE_ICON[r.rewardType] || Gift;
                  const progressPct = r.milestoneDays > 0 ? Math.min(100, ((serverStreak?.best ?? 0) / r.milestoneDays) * 100) : 0;
                  return (
                    <article key={r.id} className="min-w-0 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col gap-3">
                      <div className="flex items-start gap-4">
                        <RewardMedal milestoneDays={r.milestoneDays} state={visual} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#686B78]">
                            <TypeIcon className="w-3.5 h-3.5 text-[#FC8019]" aria-hidden />
                            {t('rewards.day', { count: r.milestoneDays })}
                          </div>
                          <h4 className="text-base font-bold text-[#171A29] leading-snug">{r.title}</h4>
                          <p className="font-mono text-xs font-bold tracking-wider text-[#535665]">{r.code}</p>
                          {r.subtitle && <p className="text-xs text-[#686B78] leading-relaxed">{r.subtitle}</p>}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <ProgressBar pct={progressPct} tone={visual === 'locked' ? 'amber' : 'green'} label={`${Math.round(progressPct)}%`} />
                        <p className="text-[11px] text-[#686B78] tabular-nums">
                          {visual === 'locked'
                            ? t('rewards.unlockAt', { count: r.milestoneDays })
                            : t('rewards.daysProgress', { current: serverStreak?.best ?? 0 })}
                        </p>
                      </div>
                      <div className="pt-1">
                        {r.claimed ? (
                          <StatusBadge tone="success">
                            <Check className="w-3.5 h-3.5" aria-hidden /> {t('rewards.claimed')}
                          </StatusBadge>
                        ) : r.eligible ? (
                          <button
                            type="button"
                            disabled={streakBusy}
                            onClick={() => onClaimReward(r.id)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Ticket className="w-4 h-4" aria-hidden />
                            {t('rewards.claim')}
                          </button>
                        ) : (
                          <StatusBadge tone="neutral">{t('rewards.locked')}</StatusBadge>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <h3 className="text-sm font-bold text-[#535665] uppercase tracking-wide pt-2">{t('rewards.couponsTitle')}</h3>
              {rewards.filter((r) => r.eligible || r.claimed).length === 0 ? (
                <p className="text-sm text-[#686B78] bg-white rounded-2xl border border-slate-200/80 p-5">{t('rewards.couponsEmpty')}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {rewards.filter((r) => r.eligible || r.claimed).map((r) => (
                    <article key={`coupon-${r.id}`} className="min-w-0 relative overflow-hidden bg-white rounded-2xl border border-slate-200/80">
                      <span aria-hidden className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F5F6F8] border-r border-slate-200/80" />
                      <span aria-hidden className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F5F6F8] border-l border-slate-200/80" />
                      <div className="flex flex-col sm:flex-row">
                        <div className="shrink-0 sm:w-32 bg-[#171A29] text-white p-4 flex sm:flex-col items-center justify-center gap-1 text-center">
                          <Ticket className="w-5 h-5 text-[#FC8019]" aria-hidden />
                          <div className="font-mono text-lg font-bold tabular-nums leading-tight">
                            <Money paise={r.discountPaise} />
                          </div>
                          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-300">{t('rewards.day', { count: r.milestoneDays })}</div>
                        </div>
                        <div className="flex-1 min-w-0 p-4 sm:border-l sm:border-dashed border-slate-200 space-y-1.5 border-t sm:border-t-0 border-dashed">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold tracking-wider text-[#171A29]">{r.code}</span>
                            <button
                              type="button"
                              onClick={() => copyCode(r.code)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C25305] hover:text-[#FC8019] cursor-pointer min-h-[28px] px-1"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden />
                              {copiedCode === r.code ? t('rewards.copied') : t('rewards.copyCode')}
                            </button>
                          </div>
                          <p className="text-xs text-[#535665] font-semibold">{r.title}</p>
                          <p className="text-[11px] text-[#686B78] tabular-nums">
                            {t('rewards.minOrder')}: <Money paise={r.minOrderPaise} />
                            {' · '}
                            {r.validTo ? t('rewards.expiresOn', { date: formatDateLabel(r.validTo) }) : t('rewards.noExpiry')}
                          </p>
                          <div>
                            {r.claimed ? (
                              <StatusBadge tone="success">{t('rewards.claimed')}</StatusBadge>
                            ) : (
                              <StatusBadge tone="info">{t('rewards.earned')}</StatusBadge>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        )}
      </section>
      )}
    </div>
  );
}
