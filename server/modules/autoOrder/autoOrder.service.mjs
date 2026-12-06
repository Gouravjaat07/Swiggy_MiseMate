import { AutoOrderSettings } from './autoOrderSettings.model.mjs';
import { MockMandate } from '../payments/mockMandate.model.mjs';
import { MealPlan } from '../plans/plan.model.mjs';
import { MealPlanVersion } from '../plans/version.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { ScheduledJob } from '../../jobs/scheduledJob.model.mjs';
import { zonedInstant } from '../delivery/delivery.service.mjs';
import { AppError, notFound, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';
import { config } from '../../config/env.mjs';

const DEFAULT_MEAL_TIMES = { BREAKFAST: '08:30', LUNCH: '13:00', EVENING: '17:30', DINNER: '20:30', LATE_NIGHT: '23:00' };

export async function getSettings(userId) {
  const settings = await AutoOrderSettings.findOne({ userId }).lean().exec();
  const pendingJobs = settings ? await ScheduledJob.countDocuments({
    userId, jobType: 'AUTO_ORDER_DUE', state: { $in: ['SCHEDULED', 'FAILED_RETRYABLE'] },
  }).exec() : 0;
  return { settings, pendingJobs };
}

// Schedule AUTO_ORDER_DUE jobs for eligible future meals of approved plans.
// Stable identity (plan, slot, approved version) => re-enable never duplicates.
export async function scheduleEligibleJobs(userId, settings, tx = null) {
  const sess = tx || null;
  const now = new Date();
  const horizon = new Date(now.getTime() + config.autoOrderMaxDaysAhead * 86400000);
  const prefs = await UserPreferences.findOne({ userId }).session(sess).lean().exec();
  const mealTimes = { ...DEFAULT_MEAL_TIMES, ...(prefs?.mealTimes || {}) };
  const plans = await MealPlan.find({
    userId, state: { $in: ['APPROVED', 'DRAFT'] }, currentApprovedVersion: { $gt: 0 },
    periodEnd: { $gte: now },
  }).session(sess).lean().exec();

  let skipped = 0;
  const pending = [];
  for (const plan of plans) {
    // eslint-disable-next-line no-await-in-loop
    const approved = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentApprovedVersion }).session(sess).lean().exec();
    if (!approved) continue;
    for (const meal of approved.meals) {
      if (meal.status !== 'PLANNED' || !meal.menuItemId) { skipped += 1; continue; }
      const wallTime = mealTimes[meal.mealType] || '12:00';
      const dueAt = new Date(zonedInstant(meal.dateLabel, wallTime, plan.timeZone).getTime() - settings.leadMinutesBeforeMeal * 60000);
      if (dueAt <= now || dueAt > horizon) { skipped += 1; continue; }
      const revision = `plan:${plan._id}:slot:${meal.mealSlotId}:v${plan.currentApprovedVersion}`;
      pending.push({
        revision,
        doc: {
          jobType: 'AUTO_ORDER_DUE', aggregateType: 'PlannedMeal', aggregateId: `${plan._id}:${meal.mealSlotId}`,
          revision, userId, dueAt, businessTimeZone: plan.timeZone, serviceDate: meal.dateLabel,
          state: 'SCHEDULED', payload: {
            planId: String(plan._id), mealSlotId: meal.mealSlotId, approvedVersion: plan.currentApprovedVersion,
            paymentScenario: settings.paymentScenario,
          },
          maxAttempts: config.workerMaxAttempts, nextAttemptAt: dueAt,
        },
      });
    }
  }
  if (pending.length === 0) return { scheduled: 0, skipped };
  // Pre-filter already-scheduled revisions with one read. A 11000 caught
  // inside a transaction aborts it, so duplicates must be skipped BEFORE
  // writing — never catch-and-continue per item.
  const existing = await ScheduledJob.find({
    jobType: 'AUTO_ORDER_DUE', revision: { $in: pending.map((p) => p.revision) },
  }).session(sess).select('revision').lean().exec();
  const have = new Set(existing.map((e) => e.revision));
  const missing = pending.filter((p) => !have.has(p.revision));
  skipped += pending.length - missing.length;
  if (missing.length === 0) return { scheduled: 0, skipped };
  try {
    await ScheduledJob.insertMany(missing.map((p) => p.doc), sessionOpt(tx));
  } catch (err) {
    if (err?.code === 11000 || (err?.writeErrors || []).some((w) => w?.code === 11000)) {
      // Lost a race with a concurrent enabler; enable is idempotent — retry.
      // Thrown immediately: no further ops may run on this transaction.
      throw new AppError('CONFLICT', 'Scheduling conflicted with a concurrent update. Retry.', { retryable: true });
    }
    throw err;
  }
  return { scheduled: missing.length, skipped };
}

export async function enableAutoOrder(userId, input, requestId = '') {
  if (input.consentConfirmed !== true) {
    throw new AppError('AUTO_ORDER_CONSENT_REQUIRED', 'Explicit Auto-Order consent is required.', { retryable: false });
  }
  return withTransaction(async (tx) => {
    const mandate = await MockMandate.findOne({ _id: input.mandateId, userId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!mandate) throw new AppError('MANDATE_NOT_ACTIVE', 'An active demo mandate is required.', { retryable: false });
    // Auto-Order caps cannot exceed mandate caps.
    const capPairs = [['perOrderCapPaise', 'perOrderPaise'], ['dailyCapPaise', 'dailyPaise'], ['weeklyCapPaise', 'weeklyPaise'], ['monthlyCapPaise', 'monthlyPaise']];
    for (const [mandateKey, inputKey] of capPairs) {
      if (input.caps[inputKey] > mandate[mandateKey]) {
        throw validationError(`Auto-Order ${inputKey} cannot exceed the mandate cap.`);
      }
    }
    const settings = await AutoOrderSettings.findOneAndUpdate(
      { userId },
      {
        $set: {
          enabled: true, mandateId: mandate._id, consentVersion: input.consentVersion, consentedAt: new Date(),
          perOrderCapPaise: input.caps.perOrderPaise, dailyCapPaise: input.caps.dailyPaise,
          weeklyCapPaise: input.caps.weeklyPaise, monthlyCapPaise: input.caps.monthlyPaise,
          paymentScenario: input.paymentScenario || config.mockPaymentScenario,
          leadMinutesBeforeMeal: input.leadMinutesBeforeMeal || 45,
          disabledAt: null, disableReason: '',
        },
      },
      { ...sessionOpt(tx), upsert: true, returnDocument: 'after' },
    ).exec();
    const { scheduled, skipped } = await scheduleEligibleJobs(userId, settings, tx);
    await audit('AUTO_ORDER_ENABLED', { actorId: userId, actorRole: 'STUDENT', targetType: 'AutoOrderSettings', targetId: settings._id, requestId, metadata: { scheduled, skipped }, session: tx });
    return { settings: settings.toObject(), scheduled, skipped };
  });
}

export async function disableAutoOrder(userId, reason = '', requestId = '') {
  return withTransaction(async (tx) => {
    const settings = await AutoOrderSettings.findOneAndUpdate(
      { userId },
      { $set: { enabled: false, disabledAt: new Date(), disableReason: (reason || 'USER_DISABLED').slice(0, 64) } },
      { ...sessionOpt(tx), returnDocument: 'after' },
    ).exec();
    if (!settings) throw notFound('Auto-Order settings were not found.');
    // Cancel eligible future jobs; leased/in-flight jobs re-check settings before acting.
    const res = await ScheduledJob.updateMany(
      { userId, jobType: 'AUTO_ORDER_DUE', state: { $in: ['SCHEDULED', 'FAILED_RETRYABLE'] } },
      { $set: { state: 'CANCELLED', leaseOwner: null, leaseToken: null, leaseUntil: null } },
      sessionOpt(tx),
    ).exec();
    await emitOutbox([{
      aggregateType: 'AutoOrderSettings', aggregateId: settings._id, eventType: 'AUTO_ORDER_DISABLED',
      eventKey: `ao:${settings._id}:disabled:${Date.now()}`, userId, payload: { cancelledJobs: res.modifiedCount || 0 },
    }], tx);
    await audit('AUTO_ORDER_DISABLED', { actorId: userId, actorRole: 'STUDENT', targetType: 'AutoOrderSettings', targetId: settings._id, requestId, metadata: { cancelledJobs: res.modifiedCount || 0 }, session: tx });
    return { settings: settings.toObject(), cancelledJobs: res.modifiedCount || 0 };
  });
}
