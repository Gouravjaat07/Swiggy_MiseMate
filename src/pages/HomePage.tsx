import React, { useMemo } from 'react';
import { ArrowRight, Bell, CalendarDays, Flame, ShoppingBag, Sparkles, Wallet } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import type { RouteId } from '../app/router';
import { Button, Money } from '../app/ui';
import { HomeView } from '../components/HomeView';
import { DiscoverySection } from '../components/Discovery';
import { mandateToLegacy, deliverySlotsToCampusSlots } from '../app/selectors';

type Backend = ReturnType<typeof useBackend>;

interface NextAction {
  titleKey: string;
  bodyKey: string;
  ctaKey: string;
  route: RouteId;
}

function greetingKey(hour: number): string {
  if (hour < 12) return 'home.goodMorning';
  if (hour < 17) return 'home.goodAfternoon';
  return 'home.goodEvening';
}

const ACTIVE_ORDER_STATES = new Set(['CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP']);

export function HomePage({ backend, phase2, go, showToast }: {
  backend: Backend;
  phase2: Phase2;
  go: (id: RouteId, param?: string) => void;
  showToast: (msg: string) => void;
}) {
  const { t, language } = useTranslation();
  const dash = backend.dashboard;
  const now = new Date();
  const hour = now.getHours();
  const displayName = dash?.profile?.displayName || backend.persona.name || '';
  const campusName = dash?.profile?.campus?.name || backend.persona.campusName || '';
  const dateLabel = (() => {
    try {
      return new Intl.DateTimeFormat(language.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(now);
    } catch {
      return now.toDateString();
    }
  })();

  const nextAction: NextAction | null = useMemo(() => {
    if (!dash) return null;
    if (!dash.hasPreferences) {
      return { titleKey: 'home.nextPrefsTitle', bodyKey: 'home.nextPrefsBody', ctaKey: 'home.nextPrefsCta', route: 'profile' };
    }
    if (!dash.hasBudget) {
      return { titleKey: 'home.nextBudgetTitle', bodyKey: 'home.nextBudgetBody', ctaKey: 'home.nextBudgetCta', route: 'budget' };
    }
    if (!dash.hasPlan) {
      return { titleKey: 'home.nextPlanTitle', bodyKey: 'home.nextPlanBody', ctaKey: 'home.nextPlanCta', route: 'plan' };
    }
    if ((dash.plan?.violations?.length || 0) > 0) {
      return { titleKey: 'home.nextReviewTitle', bodyKey: 'home.nextReviewBody', ctaKey: 'home.nextReviewCta', route: 'plan' };
    }
    const activeOrder = phase2.orders.data.find((o) => ACTIVE_ORDER_STATES.has(o.status));
    if (activeOrder) {
      return { titleKey: 'home.nextOrderTitle', bodyKey: 'home.nextOrderBody', ctaKey: 'home.nextOrderCta', route: 'orders' };
    }
    if (phase2.notifications.data.unread > 0) {
      return { titleKey: 'home.nextNotifTitle', bodyKey: 'home.nextNotifBody', ctaKey: 'home.nextNotifCta', route: 'notifications' };
    }
    return { titleKey: 'home.nextExploreTitle', bodyKey: 'home.nextExploreBody', ctaKey: 'home.nextExploreCta', route: 'catalog' };
  }, [dash, phase2.orders.data, phase2.notifications.data.unread]);

  const attention: Array<{ key: string; text: string; route: RouteId }> = useMemo(() => {
    const items: Array<{ key: string; text: string; route: RouteId }> = [];
    if (!dash) return items;
    if (!dash.hasPreferences) items.push({ key: 'prefs', text: t('home.attPrefs'), route: 'profile' });
    if (!dash.hasBudget) items.push({ key: 'budget', text: t('home.attBudget'), route: 'budget' });
    if (!dash.hasPlan) items.push({ key: 'plan', text: t('home.attPlan'), route: 'plan' });
    const violations = dash.plan?.violations?.length || 0;
    if (violations > 0) items.push({ key: 'violations', text: t('home.attViolations', { count: violations }), route: 'plan' });
    const failedPayments = phase2.payments.data.filter((p) => p.status === 'FAILED').length;
    if (failedPayments > 0) items.push({ key: 'payfail', text: t('home.attPayFailed', { count: failedPayments }), route: 'budget' });
    const unknownOrders = phase2.orders.data.filter((o) => o.status === 'SUBMISSION_UNKNOWN').length;
    if (unknownOrders > 0) items.push({ key: 'unknown', text: t('home.attUnknown', { count: unknownOrders }), route: 'orders' });
    if (phase2.notifications.data.unread > 0) {
      items.push({ key: 'unread', text: t('home.attUnread', { count: phase2.notifications.data.unread }), route: 'notifications' });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dash, phase2.payments.data, phase2.orders.data, phase2.notifications.data.unread, language.locale]);

  const meals = backend.draftMeals ?? backend.approvedMeals;
  const validation = backend.plan.draft?.validation ?? backend.plan.approved?.validation ?? null;
  const budgetCap = dash?.budget?.monthlyPaise ?? null;
  const plannedSpend = dash?.budget?.plannedSpendPaise ?? null;
  const remaining = budgetCap !== null && plannedSpend !== null ? budgetCap - plannedSpend : null;
  const activeOrders = phase2.orders.data.filter((o) => ACTIVE_ORDER_STATES.has(o.status)).length;
  const eligibleRewards = phase2.rewards.data.filter((r) => r.eligible && !r.claimed).length;
  const recentActivity = phase2.notifications.data.items.slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {t(greetingKey(hour) as 'home.goodMorning')}{displayName ? `, ${displayName.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-[#686B78]">
            {dateLabel}{campusName ? ` · ${campusName}` : ''}
          </p>
        </div>
      </div>

      {nextAction && (
        <section aria-labelledby="next-action-heading" className="bg-[#171A29] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-[#FC8019]/20 text-[#FC8019] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <h2 id="next-action-heading" className="text-base font-bold">{t(nextAction.titleKey as 'home.nextPlanTitle')}</h2>
            <p className="text-sm text-slate-300 mt-0.5">{t(nextAction.bodyKey as 'home.nextPlanBody')}</p>
          </div>
          <Button variant="primary" onClick={() => go(nextAction.route)} className="shrink-0">
            {t(nextAction.ctaKey as 'home.nextPlanCta')} <ArrowRight className="w-4 h-4" aria-hidden />
          </Button>
        </section>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button type="button" onClick={() => go('budget')} className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-[#FC8019]/60 hover:shadow-md transition-all cursor-pointer min-h-[44px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#686B78]"><Wallet className="w-4 h-4 text-[#FC8019]" aria-hidden />{t('home.cardBudget')}</div>
          <div className="mt-1.5 text-lg font-extrabold tabular-nums">
            {remaining === null ? <span className="text-sm font-semibold text-[#9AA0AE]">{t('home.noBudget')}</span> : <Money paise={remaining} />}
          </div>
          <div className="text-[11px] text-[#686B78]">{t('home.cardBudgetSub')}</div>
        </button>
        <button type="button" onClick={() => go('plan')} className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-[#FC8019]/60 hover:shadow-md transition-all cursor-pointer min-h-[44px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#686B78]"><CalendarDays className="w-4 h-4 text-[#FC8019]" aria-hidden />{t('home.cardPlan')}</div>
          <div className="mt-1.5 text-lg font-extrabold">{dash?.plan ? t(`planState.${dash.plan.state}` as 'planState.APPROVED') : t('home.noPlan')}</div>
          <div className="text-[11px] text-[#686B78] tabular-nums">
            {dash?.plan ? t('home.mealsCount', { count: dash.plan.activeMeals }) : t('home.cardPlanSub')}
          </div>
        </button>
        <button type="button" onClick={() => go('orders')} className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-[#FC8019]/60 hover:shadow-md transition-all cursor-pointer min-h-[44px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#686B78]"><ShoppingBag className="w-4 h-4 text-[#FC8019]" aria-hidden />{t('home.cardOrders')}</div>
          <div className="mt-1.5 text-lg font-extrabold tabular-nums">{activeOrders}</div>
          <div className="text-[11px] text-[#686B78]">{t('home.cardOrdersSub')}</div>
        </button>
        <button type="button" onClick={() => go('rewards')} className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-[#FC8019]/60 hover:shadow-md transition-all cursor-pointer min-h-[44px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#686B78]"><Flame className="w-4 h-4 text-[#FC8019]" aria-hidden />{t('home.cardStreak')}</div>
          <div className="mt-1.5 text-lg font-extrabold tabular-nums">
            {phase2.streak.data ? t('streak.days', { count: phase2.streak.data.streak.current }) : t('home.noStreak')}
          </div>
          <div className="text-[11px] text-[#686B78]">{t('home.rewardsAvailable', { count: eligibleRewards })}</div>
        </button>
      </div>

      <DiscoverySection go={go} onPlanSaved={() => backend.reload()} />

      {attention.length > 0 && (
        <section aria-labelledby="attention-heading" className="bg-white rounded-2xl border border-[#F79009]/40 p-5">
          <h2 id="attention-heading" className="text-sm font-bold text-[#B54708] flex items-center gap-2">
            <Bell className="w-4 h-4" aria-hidden /> {t('home.attentionTitle')}
          </h2>
          <ul className="mt-2.5 space-y-1.5">
            {attention.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => go(item.route)}
                  className="w-full text-left text-sm text-[#282C3F] hover:text-[#FC8019] rounded-lg px-2 py-1.5 -mx-2 hover:bg-[#FFF4EB] transition-colors cursor-pointer flex items-center gap-2 min-h-[44px]"
                >
                  <span aria-hidden className="text-[#F79009]">•</span>
                  <span className="flex-1">{item.text}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <HomeView
        persona={backend.persona}
        personas={[backend.persona]}
        onSelectPersona={() => {}}
        meals={meals}
        catalogById={backend.catalogById}
        weeklySpendPaise={validation?.totalPaise ?? 0}
        autoOrderActive={phase2.autoOrder.data.settings?.enabled ?? false}
        mandateState={mandateToLegacy(phase2.mandate.data?.status)}
        approvedVersion={backend.plan.plan?.currentApprovedVersion ?? 0}
        streakCurrent={phase2.streak.data?.streak.current ?? 0}
        diversityMetrics={backend.metrics}
        slots={deliverySlotsToCampusSlots(phase2.slots.data)}
        onSkipMeal={(id) => { backend.skip(id).then((ok) => { if (ok) showToast(t('toast.mealSkipped')); }); }}
        onToggleSlotForMeal={() => go('orders')}
        onNavigate={go}
        onTriggerGeneratePlan={() => go('plan')}
        onLogMeal={(id) => {
          const meal = meals.find((m) => m.id === id);
          if (!meal || !meal.menuItemId) return;
          backend.logMeal(meal.menuItemId, meal.mealType).then(() => showToast(t('home.logged')));
        }}
      />

      <section aria-labelledby="activity-heading" className="bg-white rounded-2xl border border-slate-200/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="activity-heading" className="text-base font-bold text-[#171A29]">{t('home.activityTitle')}</h2>
          <button type="button" onClick={() => go('notifications')} className="text-xs font-bold text-[#FC8019] hover:underline cursor-pointer min-h-[32px]">
            {t('home.viewAll')}
          </button>
        </div>
        {recentActivity.length === 0 ? (
          <p className="mt-2 text-sm text-[#686B78]">{t('home.activityEmpty')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {recentActivity.map((n) => (
              <li key={n._id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-[#282C3F]">{n.translationKey ? t(n.translationKey as 'notify.orderCreated', n.params as Record<string, string | number>) : n.eventType}</span>
                <span className="text-[11px] text-[#686B78] font-mono shrink-0 tabular-nums">{new Date(n.createdAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
