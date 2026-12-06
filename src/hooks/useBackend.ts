import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, friendlyMessage } from '../api/client';
import * as api from '../api/misemate.api';
import { toDiversityMetrics, toMenuItem, toPersona, toPlannedMeal, toRecommendation } from '../api/mappers';
import type { DashboardDto, MenuItemDto, PlanDetail, BudgetDto } from '../api/types';
import type { DiversityMetrics, MenuItem, NutritionRecommendation, PlannedMeal, StudentPersona } from '../domain/types';
import { useAuth } from './useAuth';

export type PeriodType = 'WEEK' | 'MONTH';

interface BackendState {
  status: 'loading' | 'ready' | 'error';
  fatal: string | null;
  actionError: string | null;
  actionBusy: boolean;
  dashboard: DashboardDto | null;
  catalog: MenuItem[];
  catalogById: Map<string, MenuItem>;
  plan: PlanDetail;
  budget: BudgetDto | null;
  persona: StudentPersona;
  approvedMeals: PlannedMeal[];
  draftMeals: PlannedMeal[] | null;
  recommendations: NutritionRecommendation[];
  metrics: DiversityMetrics;
  periodType: PeriodType;
  setPeriodType: (p: PeriodType) => void;
  reload: () => Promise<void>;
  clearActionError: () => void;
  // plan actions
  generate: () => Promise<boolean>;
  startBlank: () => Promise<'created' | 'resumed' | false>;
  refreshPlan: (signal?: AbortSignal) => Promise<string | null>;
  replace: (mealSlotId: string, menuItemId: string) => Promise<boolean>;
  setMealTimes: (patches: Array<{ mealSlotId: string; plannedTime: string }>) => Promise<boolean>;
  skip: (mealSlotId: string) => Promise<boolean>;
  restore: (mealSlotId: string) => Promise<boolean>;
  copyMonday: () => Promise<boolean>;
  validate: () => Promise<boolean>;
  approve: () => Promise<boolean>;
  discard: () => Promise<boolean>;
  togglePause: () => Promise<boolean>;
  // nutrition actions
  logMeal: (menuItemId: string, mealType: string) => Promise<void>;
  refreshRecommendations: () => Promise<void>;
  approveRecommendation: (recId: string) => Promise<void>;
  dismissRecommendation: (recId: string) => Promise<void>;
  // settings actions
  saveBudget: (b: { dailyPaise?: number | null; weeklyPaise?: number | null; monthlyPaise?: number | null; perMealPaise?: number | null }) => Promise<void>;
}

const EMPTY_PLAN: PlanDetail = { plan: null, draft: null, approved: null };

export function useBackend(locale: string): BackendState {
  const { user, profile, preferences } = useAuth();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fatal, setFatal] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null);
  const [rawCatalog, setRawCatalog] = useState<MenuItemDto[]>([]);
  const [restNames, setRestNames] = useState<Map<string, string>>(new Map());
  const [plan, setPlan] = useState<PlanDetail>(EMPTY_PLAN);
  const [budget, setBudget] = useState<BudgetDto | null>(null);
  const [rawRecs, setRawRecs] = useState<import('../api/types').RecommendationDto[]>([]);
  const [periodType, setPeriodTypeState] = useState<PeriodType>('WEEK');
  const periodRef = useRef<PeriodType>('WEEK');
  const seedOffset = useRef(1);

  const fail = useCallback((err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return;
    setActionError(err instanceof ApiError || err instanceof Error ? err.message : fallback);
  }, []);

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setStatus('loading');
    setFatal(null);
    try {
      const [dash, menu, current, bud, recs, rests] = await Promise.all([
        api.getDashboard(signal),
        api.getMenuItems({ limit: '100' }, signal),
        api.getCurrentPlan({ period: periodRef.current }, signal),
        api.getBudget(signal),
        api.getRecommendations('PENDING', signal),
        api.getRestaurants({ limit: '100' }, signal),
      ]);
      setDashboard(dash);
      setRawCatalog(menu.items);
      setRestNames(new Map(rests.items.map((r) => [r._id, r.name])));
      setPlan(current.plan ? current : EMPTY_PLAN);
      setBudget(bud.budget);
      setRawRecs(recs.items);
      setStatus('ready');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return;
      setFatal(friendlyMessage(err));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [user, loadAll]);

  const setPeriodType = useCallback((p: PeriodType) => {
    periodRef.current = p;
    setPeriodTypeState(p);
    setPlan(EMPTY_PLAN);
    api.getCurrentPlan({ period: p })
      .then((d) => setPlan(d.plan ? d : EMPTY_PLAN))
      .catch((err) => fail(err, 'Could not load the plan.'));
  }, [fail]);

  const reload = useCallback(async () => {
    await loadAll();
  }, [loadAll]);

  const refreshDashboard = useCallback(async () => {
    try {
      setDashboard(await api.getDashboard());
    } catch { /* plan state is already authoritative; dashboard retries next load */ }
  }, []);

  const runPlanAction = useCallback(async (fn: (planId: string, expected: number) => Promise<PlanDetail>, opts?: { conflictNote?: string }) => {
    if (!plan.plan) {
      setActionError('Generate a plan first.');
      return false;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      const out = await fn(plan.plan._id, plan.plan.currentDraftVersion);
      if (!out.plan) {
        setPlan(EMPTY_PLAN);
        await refreshDashboard();
        return true;
      }
      // The mutation response is persisted truth: install it first so a failed
      // follow-up refresh can never wipe the confirmed result from the UI.
      const optimistic = { ...out, versions: out.versions ?? plan.versions };
      setPlan(optimistic);
      try {
        setPlan(await api.getPlan(out.plan._id));
      } catch {
        setPlan(optimistic);
      }
      await refreshDashboard();
      return true;
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'PLAN_VERSION_CONFLICT' || err.code === 'STATE_CONFLICT')) {
        try {
          if (plan.plan) setPlan(await api.getPlan(plan.plan._id));
        } catch { /* keep stale state; user retries */ }
        setActionError(opts?.conflictNote || 'This plan changed elsewhere. It was refreshed — please retry.');
      } else {
        fail(err, 'Plan action failed.');
      }
      return false;
    } finally {
      setActionBusy(false);
    }
  }, [plan, refreshDashboard, fail]);

  const installPersisted = useCallback(async (out: PlanDetail) => {
    // The mutation response is persisted truth: install it first so a failed
    // follow-up refresh can never wipe the confirmed result from the UI.
    if (!out.plan) {
      setPlan(EMPTY_PLAN);
      return;
    }
    setPlan(out);
    try {
      setPlan(await api.getPlan(out.plan._id));
    } catch {
      setPlan(out);
    }
  }, []);

  const generate = useCallback(async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      seedOffset.current += 1;
      const out = await api.generatePlan({ periodType: periodRef.current, seedOffset: seedOffset.current });
      await installPersisted(out);
      await refreshDashboard();
      return true;
    } catch (err) {
      fail(err, 'Could not generate a plan.');
      return false;
    } finally {
      setActionBusy(false);
    }
  }, [fail, refreshDashboard, installPersisted]);

  const startBlank = useCallback(async (): Promise<'created' | 'resumed' | false> => {
    setActionBusy(true);
    setActionError(null);
    try {
      const out = await api.startBlankPlan({ periodType: periodRef.current });
      await installPersisted(out);
      await refreshDashboard();
      return 'created';
    } catch (err) {
      // A 409 means a valid draft already exists (possibly created elsewhere):
      // recover by loading it instead of failing.
      if (err instanceof ApiError && (err.code === 'STATE_CONFLICT' || err.code === 'CONFLICT')) {
        try {
          const current = await api.getCurrentPlan({ period: periodRef.current });
          if (current.plan) {
            setPlan(current.plan ? current : EMPTY_PLAN);
            await refreshDashboard();
            return 'resumed';
          }
        } catch {
          /* fall through to the original error */
        }
      }
      fail(err, 'Could not start a blank plan.');
      return false;
    } finally {
      setActionBusy(false);
    }
  }, [fail, refreshDashboard, installPersisted]);

  // Authoritative plan reload for page entry: guarantees navigation return and
  // refresh always render the persisted server state, never stale memory.
  // Resolves to an error message on failure (null on success) without toasting,
  // so callers render an inline error instead of a fake empty state.
  const refreshPlan = useCallback(async (signal?: AbortSignal): Promise<string | null> => {
    try {
      const current = await api.getCurrentPlan({ period: periodRef.current }, signal);
      if (signal?.aborted) return 'cancelled';
      setPlan(current.plan ? current : EMPTY_PLAN);
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return 'cancelled';
      return err instanceof ApiError || err instanceof Error ? err.message : 'Could not load the plan.';
    }
  }, []);

  const catalog = useMemo(
    () => rawCatalog.map((dto) => toMenuItem(dto, restNames.get(dto.restaurantId) || 'Campus kitchen')),
    [rawCatalog, restNames],
  );
  const catalogById = useMemo(() => new Map(catalog.map((m) => [m.id, m])), [catalog]);

  const persona: StudentPersona = useMemo(() => {
    if (!user) {
      return {
        id: 'guest', name: 'Guest', age: 20, program: '', residence: '', campusName: '',
        dropPoint: '', diet: 'VEG', allergens: [], monthlyBudgetPaise: 450000,
        weeklyBudgetPaise: 112500, perMealCeilingPaise: 13500, proteinTargetG: 55,
        messDays: [], goal: '', fear: '',
      };
    }
    return toPersona(user, profile, preferences, budget, dashboard?.profile?.campus?.name || 'Campus');
  }, [user, profile, preferences, budget, dashboard]);

  const mealTimes = preferences?.mealTimes as Record<string, string> | undefined;

  const approvedMeals: PlannedMeal[] = useMemo(() => {
    if (!plan.plan || !plan.approved) return [];
    return plan.approved.meals.map((s) => toPlannedMeal(s, plan.plan!.periodStart, mealTimes, locale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.plan, plan.approved, locale, preferences]);

  const draftMeals: PlannedMeal[] | null = useMemo(() => {
    if (!plan.plan || !plan.draft) return null;
    if (plan.draft.state !== 'DRAFT') return null;
    if (plan.plan.currentApprovedVersion > 0 && plan.draft.version === plan.plan.currentApprovedVersion) return null;
    return plan.draft.meals.map((s) => toPlannedMeal(s, plan.plan!.periodStart, mealTimes, locale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.plan, plan.draft, locale, preferences]);

  const recommendations: NutritionRecommendation[] = useMemo(() => rawRecs.map(toRecommendation), [rawRecs]);

  const metrics: DiversityMetrics = useMemo(
    () => (dashboard ? toDiversityMetrics(dashboard.nutrition) : toDiversityMetrics({
      totalMeals: 0, dishRepeatRate: 0, topDishName: '—', topDishCount: 0, restaurantConcentration: 0,
      topRestaurantName: '—', cuisineEntropy: 0, foodGroupDiversityScore: 0, friedShare: 0, macroCoverage: 0,
      avgDailyEnergyKcal: null, avgDailyProteinG: null, avgDailyCarbG: null, avgDailyFatG: null,
      hasEnoughMacroData: false, missingDataPct: 100, loggedDays: 0, logsCount: 0,
    })),
    [dashboard],
  );

  const copyMonday = useCallback(async () => {
    if (!plan.plan || !plan.draft) {
      setActionError('Generate a plan first.');
      return false;
    }
    const labels = [...new Set(plan.draft.meals.map((m) => m.dateLabel))].sort();
    if (labels.length < 2) {
      setActionError('Not enough days in this plan to copy.');
      return false;
    }
    const fromDate = labels[0];
    const toDates = labels.slice(1, 8);
    return runPlanAction((id, expected) => api.copyDay(id, { expectedVersion: expected, fromDate, toDates }));
  }, [plan, runPlanAction]);

  const approveRecommendation = useCallback(async (recId: string) => {
    if (!plan.plan) {
      setActionError('Generate a plan first, then apply recommendations to it.');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      const raw = rawRecs.find((r) => r._id === recId);
      const draftMealsNow = plan.draft?.meals || [];
      const target = (raw?.fromItemId && draftMealsNow.find((m) => m.menuItemId === raw.fromItemId && m.status === 'PLANNED'))
        || draftMealsNow.find((m) => m.status === 'PLANNED' && (m.mealType === 'DINNER' || m.mealType === 'LUNCH'));
      if (!target) {
        setActionError('No planned meal slot is available for this swap.');
        return;
      }
      const out = await api.approveRecommendation(recId, {
        planId: plan.plan._id, mealSlotId: target.mealSlotId, expectedVersion: plan.plan.currentDraftVersion,
      });
      setRawRecs((prev) => prev.filter((r) => r._id !== recId));
      if (out.plan) setPlan(await api.getPlan(out.plan._id));
      await refreshDashboard();
    } catch (err) {
      fail(err, 'Could not apply the recommendation.');
    } finally {
      setActionBusy(false);
    }
  }, [plan, rawRecs, fail, refreshDashboard]);

  return {
    status, fatal, actionError, actionBusy, dashboard, catalog, catalogById, plan, budget,
    persona, approvedMeals, draftMeals, recommendations, metrics, periodType, setPeriodType,
    reload, clearActionError: () => setActionError(null),
    generate, startBlank, refreshPlan,
    replace: (slot, item) => runPlanAction((id, expected) => api.replaceMeal(id, { expectedVersion: expected, mealSlotId: slot, menuItemId: item })),
    setMealTimes: (patches) => runPlanAction((id, expected) => api.patchDraft(id, { expectedVersion: expected, meals: patches })),
    skip: (slot) => runPlanAction((id, expected) => api.skipMeal(id, slot, expected)),
    restore: (slot) => runPlanAction((id, expected) => api.restoreMeal(id, slot, expected)),
    copyMonday,
    validate: () => runPlanAction(async (id) => api.validateDraft(id)),
    approve: () => runPlanAction((id, expected) => api.approvePlan(id, expected)),
    discard: () => runPlanAction((id, expected) => api.discardDraft(id, expected)),
    togglePause: async () => {
      if (!plan.plan) return false;
      setActionBusy(true);
      try {
        if (plan.plan.state === 'PAUSED') await api.resumePlan(plan.plan._id, plan.plan.currentDraftVersion);
        else await api.pausePlan(plan.plan._id, plan.plan.currentDraftVersion);
        setPlan(await api.getPlan(plan.plan._id));
        return true;
      } catch (err) {
        fail(err, 'Could not change pause state.');
        return false;
      } finally {
        setActionBusy(false);
      }
    },
    logMeal: async (menuItemId: string, mealType: string) => {
      setActionBusy(true);
      setActionError(null);
      try {
        await api.createMealLog({ menuItemId, mealType });
        await refreshDashboard();
      } catch (err) {
        fail(err, 'Could not record the meal.');
      } finally {
        setActionBusy(false);
      }
    },
    refreshRecommendations: async () => {
      setActionBusy(true);
      try {
        const out = await api.generateRecommendations();
        setRawRecs(out.items);
      } catch (err) {
        fail(err, 'Could not refresh recommendations.');
      } finally {
        setActionBusy(false);
      }
    },
    approveRecommendation,
    dismissRecommendation: async (recId: string) => {
      try {
        await api.dismissRecommendation(recId);
        setRawRecs((prev) => prev.filter((r) => r._id !== recId));
      } catch (err) {
        fail(err, 'Could not dismiss the recommendation.');
      }
    },
    saveBudget: async (b) => {
      setActionBusy(true);
      try {
        const out = await api.putBudget(b);
        setBudget(out.budget);
        await refreshDashboard();
      } catch (err) {
        fail(err, 'Could not save the budget.');
      } finally {
        setActionBusy(false);
      }
    },
  };
}
