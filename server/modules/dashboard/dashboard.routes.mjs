import { Router } from 'express';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { UserBudget } from '../budget/budget.model.mjs';
import { Campus } from '../catalog/campus.model.mjs';
import { MealPlan } from '../plans/plan.model.mjs';
import { MealPlanVersion } from '../plans/version.model.mjs';
import { PlannedMeal } from '../plans/plannedMeal.model.mjs';
import { NutritionRecord } from '../nutrition/mealLog.model.mjs';
import { summarizeLogs } from '../nutrition/nutrition.engine.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const dashboardRouter = Router();
dashboardRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const userId = req.auth.user._id;
  const [profile, preferences, budget] = await Promise.all([
    StudentProfile.findOne({ userId }).lean().exec(),
    UserPreferences.findOne({ userId }).lean().exec(),
    UserBudget.findOne({ userId }).lean().exec(),
  ]);
  const campus = profile?.campusId ? await Campus.findById(profile.campusId).lean().exec() : null;
  const now = new Date();
  const plans = await MealPlan.find({ userId }).sort({ periodStart: -1 }).limit(4).lean().exec();
  const currentPlan = plans.find((p) => p.periodStart <= now && p.periodEnd >= now) || plans[0] || null;

  let draft = null;
  let approved = null;
  if (currentPlan) {
    [draft, approved] = await Promise.all([
      MealPlanVersion.findOne({ planId: currentPlan._id, version: currentPlan.currentDraftVersion }).lean().exec(),
      currentPlan.currentApprovedVersion > 0
        ? MealPlanVersion.findOne({ planId: currentPlan._id, version: currentPlan.currentApprovedVersion }).lean().exec()
        : null,
    ]);
  }
  const upcoming = currentPlan
    ? await PlannedMeal.find({ planId: currentPlan._id, userId, status: 'PLANNED', date: { $gte: new Date(now.toISOString().slice(0, 10)) } })
      .sort({ date: 1 }).limit(6).lean().exec()
    : [];

  const weekAgo = new Date(now.getTime() - 7 * 24 * 3_600_000);
  const recentLogs = await NutritionRecord.find({ userId, recordedAt: { $gte: weekAgo } }).sort({ recordedAt: 1 }).lean().exec();
  const nutrition = summarizeLogs(recentLogs);

  const activeVersion = draft || approved;
  const spend = activeVersion?.totalPaise || 0;
  const alerts = [];
  if (currentPlan?.staleValidation) {
    alerts.push({ code: 'STALE_VALIDATION', message: 'Your preferences or budget changed. Revalidate your draft before approving.' });
  }
  for (const v of (activeVersion?.validation?.violations || []).slice(0, 5)) {
    alerts.push({ code: v.code, message: v.message });
  }

  sendOk(res, {
    profile: profile ? {
      displayName: profile.displayName, program: profile.program, timeZone: profile.timeZone,
      localeId: profile.localeId, campus: campus ? { id: campus._id, name: campus.name, slug: campus.slug } : null,
    } : null,
    hasProfile: !!profile,
    hasPreferences: !!preferences,
    hasBudget: !!budget,
    hasPlan: !!currentPlan,
    plan: currentPlan ? {
      id: currentPlan._id, periodType: currentPlan.periodType, periodStart: currentPlan.periodStart,
      periodEnd: currentPlan.periodEnd, state: currentPlan.state,
      currentDraftVersion: currentPlan.currentDraftVersion, currentApprovedVersion: currentPlan.currentApprovedVersion,
      totalPaise: activeVersion?.totalPaise || 0,
      activeMeals: activeVersion?.validation?.activeMeals || 0,
      violations: activeVersion?.validation?.violations || [],
      warnings: activeVersion?.validation?.warnings || [],
    } : null,
    upcomingMeals: upcoming.map((m) => ({
      mealSlotId: m.mealSlotId, date: m.date, mealType: m.mealType,
      name: m.menuSnapshot?.menuItemName || '', restaurantName: m.menuSnapshot?.restaurantName || '',
      pricePaise: m.menuSnapshot?.pricePaise || 0,
    })),
    budget: budget ? {
      dailyPaise: budget.dailyPaise, weeklyPaise: budget.weeklyPaise,
      monthlyPaise: budget.monthlyPaise, perMealPaise: budget.perMealPaise,
      plannedSpendPaise: spend,
    } : null,
    nutrition: { ...nutrition, logsCount: recentLogs.length },
    alerts,
    // Phase 2 placeholders: honestly reported as not connected.
    orders: { connected: false, message: 'Ordering unlocks in Phase 2.' },
    streaks: { connected: false, message: 'Streaks unlock in Phase 2.' },
  });
}));
