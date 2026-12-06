import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Search, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import { useRouteParam, type RouteId } from '../app/router';
import { mandateToLegacy } from '../app/selectors';
import { Button, EmptyState, ErrorState, FoodImage, LoadingState, Modal, Money, OperationProgress, PageHeader, SegmentedTabs } from '../app/ui';
import { mealTypeLabel } from '../app/labels';
import { PlanView } from '../components/PlanView';
import { MealTimeEditor } from '../components/MealTimeEditor';
import type { MenuItem, PlannedMeal } from '../domain/types';

type Backend = ReturnType<typeof useBackend>;

function CatalogPicker({ items, mealType, onPick, onClose }: {
  items: MenuItem[];
  mealType: string;
  onPick: (itemId: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const eligible = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.mealTypes.includes(mealType as MenuItem['mealTypes'][number])) return false;
      if (!query) return true;
      return `${item.name} ${item.cuisine} ${item.restaurantName}`.toLowerCase().includes(query);
    });
  }, [items, mealType, q]);
  return (
    <Modal title={t('plan.pickDish')} onClose={onClose}>
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AE]" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('catalog.searchPh')}
          aria-label={t('catalog.search')}
          className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white"
        />
      </div>
      <p className="text-[11px] text-[#686B78]">{t('plan.pickEligibilityNote')}</p>
      {eligible.length === 0 ? (
        <p className="text-sm text-[#686B78] text-center py-4">{t('plan.noEligibleItems')}</p>
      ) : (
        <ul className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
          {eligible.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={!item.available}
                onClick={() => onPick(item.id)}
                className="w-full flex items-center gap-3 rounded-2xl border border-slate-200/80 p-2.5 text-left transition-colors cursor-pointer hover:border-[#FC8019]/60 hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:border-slate-200/80 disabled:hover:shadow-none min-h-[44px]"
              >
                <FoodImage name={item.name} seedKey={item.seedKey} category={item.cuisine} className="w-14 h-14 rounded-xl shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold truncate">{item.name}</span>
                  <span className="block text-[11px] text-[#686B78] truncate">{item.restaurantName} · {item.cuisine}</span>
                  {!item.available && <span className="block text-[11px] font-bold text-[#D92D20]">{t('catalog.unavailable')}</span>}
                </span>
                <Money paise={item.pricePaise} className="text-sm font-bold shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function ManualPlanner({ backend, showToast, planLoading, planLoadError, onRetryLoad }: {
  backend: Backend;
  showToast: (msg: string) => void;
  planLoading: boolean;
  planLoadError: string | null;
  onRetryLoad: () => void;
}) {
  const { t } = useTranslation();
  const [pickFor, setPickFor] = useState<PlannedMeal | null>(null);
  const [timeFor, setTimeFor] = useState<PlannedMeal | null>(null);
  const meals = backend.draftMeals ?? [];
  const validation = backend.plan.draft?.validation ?? null;

  const days = useMemo(() => {
    const map = new Map<string, PlannedMeal[]>();
    for (const meal of meals) {
      const list = map.get(meal.istDate) ?? [];
      list.push(meal);
      map.set(meal.istDate, list);
    }
    return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  }, [meals]);

  const handleStartBlank = async () => {
    const result = await backend.startBlank();
    if (result === 'created') showToast(t('toast.blankReady'));
    else if (result === 'resumed') showToast(t('toast.draftResumed'));
  };

  if (!backend.plan.plan || !backend.plan.draft || backend.draftMeals === null) {
    if (planLoading) return <LoadingState label={t('common.loadingData')} lines={3} />;
    if (planLoadError) {
      return <ErrorState message={planLoadError} retryLabel={t('common.retry')} onRetry={onRetryLoad} />;
    }
    return (
      <div className="space-y-4">
        <EmptyState
          icon={<UtensilsCrossed className="w-5 h-5" aria-hidden />}
          title={t('plan.manualEmptyTitle')}
          body={t('plan.manualEmptyBody')}
          action={(
            <Button onClick={handleStartBlank} loading={backend.actionBusy} loadingLabel={t('plan.blankStarting')}>
              {t('plan.manualStart')}
            </Button>
          )}
        />
        {backend.actionError && (
          <ErrorState
            message={backend.actionError}
            retryLabel={t('common.retry')}
            onRetry={handleStartBlank}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-[#686B78]">{t('plan.manualHint')}</p>
      {validation && !validation.ok && (
        <div role="alert" className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 space-y-1">
          <p className="font-bold">{t('plan.validationIssues', { count: validation.violations.length })}</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {validation.violations.slice(0, 6).map((v, i) => (
              <li key={i}>{v.message}</li>
            ))}
          </ul>
        </div>
      )}
      {days.map(([date, slots]) => (
        <section key={date} aria-label={date} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
          <h3 className="text-sm font-bold">
            {slots[0]?.dayLabel} <span className="font-mono font-medium text-[#686B78] tabular-nums">{date}</span>
          </h3>
          {slots.map((meal) => {
            const item = meal.menuItemId ? backend.catalogById.get(meal.menuItemId) : undefined;
            const skipped = meal.status === 'SKIPPED';
            return (
              <div key={meal.id} className={`flex items-center gap-3 rounded-xl border p-2.5 ${skipped ? 'border-dashed border-slate-300 opacity-75' : 'border-slate-200/80'}`}>
                {item && <FoodImage name={item.name} seedKey={item.seedKey} category={item.cuisine} className="w-12 h-12 rounded-xl shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold text-[#686B78]">{meal.mealType} · {meal.targetTime}</div>
                  <div className="text-sm font-bold truncate">{skipped ? t('plan.skipped') : item?.name || t('plan.noSelection')}</div>
                  {!skipped && item && <Money paise={item.pricePaise} className="text-xs text-[#686B78]" />}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {!skipped && (
                    <Button variant="outline" onClick={() => setTimeFor(meal)} disabled={backend.actionBusy}>
                      {t('plan.changeTime')}
                    </Button>
                  )}
                  {!skipped && (
                    <Button variant="outline" onClick={() => setPickFor(meal)} disabled={backend.actionBusy}>
                      {meal.menuItemId ? t('plan.changeDish') : t('plan.pickDish')}
                    </Button>
                  )}
                  {skipped ? (
                    <Button variant="ghost" onClick={() => backend.restore(meal.id)} disabled={backend.actionBusy}>
                      {t('plan.restore')}
                    </Button>
                  ) : (
                    <Button variant="ghost" onClick={() => backend.skip(meal.id)} disabled={backend.actionBusy}>
                      {t('plan.skip')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button variant="dark" onClick={() => backend.validate()} loading={backend.actionBusy} loadingLabel={t('plan.validating')}>
          {t('plan.validate')}
        </Button>
        <Button onClick={() => backend.approve()} loading={backend.actionBusy} loadingLabel={t('plan.approving')}>
          {t('plan.approve')}
        </Button>
        <Button variant="outline" onClick={() => backend.discard()} disabled={backend.actionBusy}>
          {t('plan.discard')}
        </Button>
      </div>
      {pickFor && (
        <CatalogPicker
          items={backend.catalog}
          mealType={pickFor.mealType}
          onClose={() => setPickFor(null)}
          onPick={(itemId) => {
            setPickFor(null);
            backend.replace(pickFor.id, itemId);
          }}
        />
      )}
      {timeFor && (
        <MealTimeEditor
          mealLabel={mealTypeLabel(t, timeFor.mealType)}
          currentTime={timeFor.targetTime}
          otherCount={meals.filter((m) => m.mealType === timeFor.mealType && m.id !== timeFor.id && m.status !== 'SKIPPED' && m.status !== 'CANCELLED').length}
          onClose={() => setTimeFor(null)}
          onSave={async (time, applyToAll) => {
            const patches = applyToAll
              ? meals.filter((m) => m.mealType === timeFor.mealType && m.status !== 'SKIPPED' && m.status !== 'CANCELLED')
                  .map((m) => ({ mealSlotId: m.id, plannedTime: time }))
              : [{ mealSlotId: timeFor.id, plannedTime: time }];
            const ok = await backend.setMealTimes(patches);
            if (ok) showToast(t('plan.timeSaved'));
            return ok;
          }}
        />
      )}
    </div>
  );
}

export function PlanningPage({ backend, phase2, go, showToast }: {
  backend: Backend;
  phase2: Phase2;
  go: (id: RouteId, param?: string) => void;
  showToast: (msg: string) => void;
}) {
  const { t } = useTranslation();
  // Sub-route driven modes: #/plan (or #/plan/ai) and #/plan/manual.
  // Deep links and refresh preserve the selected workflow.
  const param = useRouteParam();
  const mode: 'ai' | 'manual' = param === 'manual' ? 'manual' : 'ai';
  const setMode = (next: 'ai' | 'manual') => go('plan', next);
  const planDoc = backend.plan.plan;
  const validation = backend.plan.draft?.validation ?? backend.plan.approved?.validation ?? null;
  const [planLoading, setPlanLoading] = useState(false);
  const [planLoadError, setPlanLoadError] = useState<string | null>(null);

  // Authoritative reload on page entry so navigation return, refresh and
  // multi-tab edits always render the persisted server state.
  useEffect(() => {
    const controller = new AbortController();
    setPlanLoading(true);
    setPlanLoadError(null);
    backend.refreshPlan(controller.signal).then((error) => {
      if (controller.signal.aborted || error === 'cancelled') return;
      setPlanLoading(false);
      setPlanLoadError(error);
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retryLoad = () => {
    setPlanLoading(true);
    setPlanLoadError(null);
    backend.refreshPlan().then((error) => {
      setPlanLoading(false);
      setPlanLoadError(error === 'cancelled' ? null : error);
    });
  };

  const handleGenerate = async () => {
    const ok = await backend.generate();
    if (ok) showToast(t('toast.draftReady'));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('plan.title')}
        subtitle={t('plan.subtitle')}
        actions={(
          <SegmentedTabs
            label={t('plan.modeLabel')}
            value={mode}
            onChange={(id) => setMode(id as 'ai' | 'manual')}
            options={[
              { id: 'ai', label: t('plan.modeAi') },
              { id: 'manual', label: t('plan.modeManual') },
            ]}
          />
        )}
      />

      {mode === 'manual' ? (
        <ManualPlanner backend={backend} showToast={showToast} planLoading={planLoading} planLoadError={planLoadError} onRetryLoad={retryLoad} />
      ) : !planDoc ? (
        planLoading ? (
          <LoadingState label={t('common.loadingData')} lines={3} />
        ) : planLoadError ? (
          <ErrorState message={planLoadError} retryLabel={t('common.retry')} onRetry={retryLoad} />
        ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-10 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF4EB] text-[#FC8019] flex items-center justify-center">
              <CalendarDays className="w-6 h-6" aria-hidden />
            </div>
            <h2 className="text-lg font-extrabold">{t('plan.emptyTitle')}</h2>
            <p className="text-sm text-[#686B78] max-w-md mx-auto">{t('plan.emptyBody')}</p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Button onClick={handleGenerate} loading={backend.actionBusy} loadingLabel={t('plan.generating')}>
                <Sparkles className="w-4 h-4" aria-hidden /> {t('plan.generateAi')}
              </Button>
              <Button variant="outline" onClick={() => setMode('manual')}>
                {t('plan.createManual')}
              </Button>
            </div>
          </div>
          {backend.actionError && (
            <ErrorState
              message={backend.actionError}
              retryLabel={t('common.retry')}
              onRetry={handleGenerate}
            />
          )}
        </div>
        )
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 bg-white rounded-xl border border-slate-200/80" role="tablist" aria-label={t('plan.periodLabel')}>
              {(['WEEK', 'MONTH'] as const).map((p) => (
                <button
                  key={p}
                  role="tab"
                  aria-selected={backend.periodType === p}
                  onClick={() => backend.setPeriodType(p)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${backend.periodType === p ? 'bg-[#171A29] text-white' : 'text-[#535665] hover:bg-slate-100'}`}
                >
                  {p === 'WEEK' ? t('plan.periodWeek') : t('plan.periodMonth')}
                </button>
              ))}
            </div>
          </div>
          {backend.actionBusy && backend.plan.plan && !backend.plan.draft && (
            <OperationProgress
              title={t('plan.generatingTitle')}
              steps={[
                { key: 'prefs', label: t('plan.stepPrefs'), state: 'active' },
                { key: 'allergy', label: t('plan.stepAllergy'), state: 'todo' },
                { key: 'menu', label: t('plan.stepMenu'), state: 'todo' },
                { key: 'budget', label: t('plan.stepBudget'), state: 'todo' },
                { key: 'save', label: t('plan.stepSave'), state: 'todo' },
              ]}
            />
          )}
          <PlanView
            persona={backend.persona}
            approvedMeals={backend.approvedMeals}
            draftMeals={backend.draftMeals}
            approvedVersion={planDoc.currentApprovedVersion}
            planPaused={planDoc.state === 'PAUSED'}
            autoOrderActive={phase2.autoOrder.data.settings?.enabled ?? false}
            mandateState={mandateToLegacy(phase2.mandate.data?.status)}
            catalog={backend.catalog}
            catalogById={backend.catalogById}
            onGenerateAiPlan={handleGenerate}
            onApproveDraft={async () => {
              const ok = await backend.approve();
              if (ok) showToast(t('toast.planApproved'));
            }}
            onDiscardDraft={() => { backend.discard().then((ok) => { if (ok) showToast(t('toast.draftDiscarded')); }); }}
            onReplaceMeal={(mealId, newItemId) => { backend.replace(mealId, newItemId); }}
            onChangeMealTime={async (mealId, time, applyToAll) => {
              const list = backend.draftMeals ?? backend.approvedMeals;
              const target = list.find((m) => m.id === mealId);
              if (!target) return false;
              const patches = applyToAll
                ? list.filter((m) => m.mealType === target.mealType && m.status !== 'SKIPPED' && m.status !== 'CANCELLED')
                    .map((m) => ({ mealSlotId: m.id, plannedTime: time }))
                : [{ mealSlotId: mealId, plannedTime: time }];
              const ok = await backend.setMealTimes(patches);
              if (ok) showToast(t('plan.timeSaved'));
              return ok;
            }}
            onSkipMeal={(mealId) => { backend.skip(mealId).then((ok) => { if (ok) showToast(t('toast.mealSkipped')); }); }}
            onRestoreMeal={(mealId) => { backend.restore(mealId).then((ok) => { if (ok) showToast(t('toast.mealRestored')); }); }}
            onCopyMondayToWeek={() => { backend.copyMonday().then((ok) => { if (ok) showToast(t('toast.copyMonday')); }); }}
            onTogglePausePlan={() => { backend.togglePause(); }}
            onToggleAutoOrder={() => go('auto-order')}
            onNavigateOrders={() => go('orders')}
            periodType={backend.periodType}
            periodBudgetPaise={backend.periodType === 'MONTH' ? backend.persona.monthlyBudgetPaise : backend.persona.weeklyBudgetPaise}
            serverValidation={validation}
            onValidate={() => { backend.validate(); }}
          />
        </>
      )}
    </div>
  );
}
