import mongoose from 'mongoose';
import { MealPlan } from './plan.model.mjs';
import { MealPlanVersion } from './version.model.mjs';
import { PlannedMeal } from './plannedMeal.model.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { UserBudget } from '../budget/budget.model.mjs';
import { Restaurant } from '../catalog/restaurant.model.mjs';
import { MenuItem } from '../catalog/menuItem.model.mjs';
import { generateMeals, emptyMeals, validateDraft, slotIdFor, DEFAULT_SLOT_MEALS } from './engine.mjs';
import { AppError, conflict, notFound, policyViolation, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { weekRange, monthRange, eachDay, assertValidTimeZone, zonedDateOnly, toDateOnlyUTC } from '../../shared/utils/utils.mjs';

export function resolvePeriod(periodType, dateStr, timeZone, now = new Date()) {
  assertValidTimeZone(timeZone);
  if (periodType === 'WEEK') {
    const anchor = dateStr ? new Date(`${dateStr}T12:00:00Z`) : now;
    if (Number.isNaN(anchor.getTime())) throw validationError('Invalid date.');
    const { start, end } = weekRange(anchor, timeZone);
    return { start, end };
  }
  const zoned = dateStr || zonedDateOnly(now, timeZone);
  const [y, m] = zoned.split('-').map(Number);
  if (!y || !m) throw validationError('Invalid date.');
  return monthRange(y, m);
}

export function daySlots(start, end, timeZone) {
  return eachDay(start, end).map((d) => ({
    date: d,
    label: zonedDateOnly(new Date(d.getTime() + 12 * 3_600_000), timeZone),
  }));
}

async function loadContext(userId) {
  const [profile, prefs, budget] = await Promise.all([
    StudentProfile.findOne({ userId }).lean().exec(),
    UserPreferences.findOne({ userId }).lean().exec(),
    UserBudget.findOne({ userId }).lean().exec(),
  ]);
  if (!profile) throw new AppError('CONFLICT', 'Complete your student profile before planning meals.', { retryable: false });
  return {
    profile,
    prefs: prefs || { dietType: 'VEG', allergens: [], dislikedIngredients: [], cuisineExclude: [] },
    budget: budget || null,
    timeZone: profile.timeZone || 'Asia/Kolkata',
  };
}

async function loadCatalog(campusId) {
  const restaurants = await Restaurant.find({ status: 'ACTIVE', ...(campusId ? { campusIds: campusId } : {}) }).lean().exec();
  const restIds = new Set(restaurants.map((r) => String(r._id)));
  const filter = { availabilityStatus: 'AVAILABLE' };
  if (campusId) filter.campusIds = campusId;
  const items = (await MenuItem.find(filter).lean().exec()).filter((i) => restIds.has(String(i.restaurantId)));
  const restById = new Map(restaurants.map((r) => [String(r._id), r]));
  return { restaurants, items, restById };
}

function snapshotFor(meal, item, restaurant) {
  return {
    mealSlotId: meal.mealSlotId,
    date: meal.date,
    dateLabel: meal.dateLabel,
    mealType: meal.mealType,
    plannedTime: meal.plannedTime || '',
    menuItemId: meal.menuItemId || null,
    menuItemName: item?.name || '',
    restaurantId: item?.restaurantId || null,
    restaurantName: restaurant?.name || item?.restaurantName || '',
    pricePaise: item?.pricePaise || 0,
    dietLabels: item?.dietLabels || [],
    allergensDeclared: item?.allergensDeclared || [],
    allergensMayContain: item?.allergensMayContain || [],
    allergenKnown: item?.allergenKnown ?? false,
    allergenSource: item?.allergenSource || 'UNKNOWN',
    nutrition: item?.nutrition || {},
    nutritionQuality: item?.nutrition?.quality || 'UNKNOWN',
    status: meal.status || 'PLANNED',
    reason: meal.reason || '',
  };
}

async function persistDraft(plan, meals, items, restById, prefs, budget, source, userId, notes, tx) {
  const itemsById = new Map(items.map((i) => [String(i._id), i]));
  const validation = validateDraft(meals, itemsById, prefs, budget, plan.periodType);
  const snapshots = meals.map((m) => {
    const item = m.menuItemId ? itemsById.get(String(m.menuItemId)) : null;
    return snapshotFor(m, item, item ? restById.get(String(item.restaurantId)) : null);
  });
  const nextVersion = plan.currentDraftVersion + 1;
  const docs = await MealPlanVersion.create([{
    planId: plan._id, userId, version: nextVersion, state: 'DRAFT', source,
    createdBy: userId, meals: snapshots, validation,
    totalPaise: validation.totalPaise, notes: notes || '',
  }], sessionOpt(tx));
  await MealPlan.updateOne(
    { _id: plan._id },
    { $set: { currentDraftVersion: nextVersion, state: 'DRAFT', staleValidation: false } },
    sessionOpt(tx),
  ).exec();
  return { version: docs[0], validation };
}

export async function generatePlan(userId, { periodType, date, slotMeals, seedOffset = 0 }) {
  const ctx = await loadContext(userId);
  const { start, end } = resolvePeriod(periodType, date, ctx.timeZone);
  const todayLabel = zonedDateOnly(new Date(), ctx.timeZone);
  if (toDateOnlyUTC(end) < todayLabel) throw validationError('Cannot generate a plan for a past period.');
  const slots = slotMeals || DEFAULT_SLOT_MEALS;
  const { items, restById } = await loadCatalog(ctx.profile.campusId);

  return withTransaction(async (tx) => {
    let plan = await MealPlan.findOne({ userId, periodType, periodStart: start }).session(tx || null).exec();
    if (!plan) {
      const created = await MealPlan.create([{
        userId, periodType, periodStart: start, periodEnd: end,
        timeZone: ctx.timeZone, state: 'DRAFT', currentDraftVersion: 0, currentApprovedVersion: 0,
      }], sessionOpt(tx));
      plan = created[0];
    }
    // Carry skipped/cancelled slots from the latest draft so regeneration keeps them.
    const latest = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).session(tx || null).lean().exec();
    const carry = (latest?.meals || []).filter((m) => m.status === 'SKIPPED' || m.status === 'CANCELLED')
      .map((m) => ({ mealSlotId: m.mealSlotId, status: m.status, date: m.date, dateLabel: m.dateLabel, mealType: m.mealType, menuItemId: m.menuItemId, reason: m.reason }));
    const days = daySlots(start, end, ctx.timeZone);
    const meals = generateMeals({ days, slotMeals: slots, items, prefs: ctx.prefs, budget: ctx.budget, seedOffset, carryMeals: carry });
    if (meals.every((m) => !m.menuItemId && m.status === 'PLANNED')) {
      throw policyViolation('No eligible menu items match your diet, allergies and budget for this period.', [
        { path: 'catalog', message: 'Try widening cuisine choices or raising the per-meal cap.' },
      ]);
    }
    const { version, validation } = await persistDraft(plan, meals, items, restById, ctx.prefs, ctx.budget, 'SYSTEM', userId, '', tx);
    const fresh = await MealPlan.findById(plan._id).session(tx || null).lean().exec();
    return { plan: fresh, draft: version, validation };
  });
}

// Manual planning from scratch: same plan document and draft lifecycle as
// generatePlan, but with an empty slot skeleton the student fills by hand.
// Blocked when an editable DRAFT already exists so a blank can never silently
// overwrite in-progress work.
export async function startBlankDraft(userId, { periodType, date, slotMeals }) {
  const ctx = await loadContext(userId);
  const { start, end } = resolvePeriod(periodType, date, ctx.timeZone);
  const todayLabel = zonedDateOnly(new Date(), ctx.timeZone);
  if (toDateOnlyUTC(end) < todayLabel) throw validationError('Cannot start a plan for a past period.');
  const slots = slotMeals || DEFAULT_SLOT_MEALS;

  return withTransaction(async (tx) => {
    let plan = await MealPlan.findOne({ userId, periodType, periodStart: start }).session(tx || null).exec();
    if (!plan) {
      const created = await MealPlan.create([{
        userId, periodType, periodStart: start, periodEnd: end,
        timeZone: ctx.timeZone, state: 'DRAFT', currentDraftVersion: 0, currentApprovedVersion: 0,
      }], sessionOpt(tx));
      plan = created[0];
    } else if (plan.state === 'DRAFT') {
      const existing = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).session(tx || null).lean().exec();
      if (existing && existing.state === 'DRAFT') {
        throw conflict('STATE_CONFLICT', 'A draft already exists for this period. Continue editing it or discard it first.');
      }
    }
    const days = daySlots(start, end, ctx.timeZone);
    // A new revision of an approved plan starts as a copy of the approved
    // meals (history stays immutable); otherwise start from an empty skeleton.
    const { items, restById } = await loadCatalog(ctx.profile.campusId);
    let meals = emptyMeals(days, slots);
    let notes = 'Blank draft started manually';
    if (plan.currentApprovedVersion > 0) {
      const approved = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentApprovedVersion }).session(tx || null).lean().exec();
      if (approved && approved.state === 'APPROVED' && Array.isArray(approved.meals) && approved.meals.length > 0) {
        meals = approved.meals.map((m) => ({
          mealSlotId: m.mealSlotId, date: m.date, dateLabel: m.dateLabel, mealType: m.mealType,
          plannedTime: m.plannedTime || '', menuItemId: m.menuItemId || null, status: m.status || 'PLANNED', reason: m.reason || '',
        }));
        notes = `Revision of approved v${approved.version} started manually`;
      }
    }
    const { version, validation } = await persistDraft(plan, meals, items, restById, ctx.prefs, ctx.budget, 'USER', userId, notes, tx);
    const fresh = await MealPlan.findById(plan._id).session(tx || null).lean().exec();
    return { plan: fresh, draft: version, validation };
  });
}

async function ownerPlanOrThrow(userId, planId) {
  const plan = await MealPlan.findOne({ _id: planId, userId }).exec();
  if (!plan) throw notFound('Meal plan was not found.');
  return plan;
}

function checkExpected(plan, expectedVersion) {
  if (plan.currentDraftVersion !== expectedVersion) {
    throw conflict('PLAN_VERSION_CONFLICT', `This draft changed (expected v${expectedVersion}, current v${plan.currentDraftVersion}). Refresh and retry.`);
  }
}

export async function getPlanDetail(userId, planId) {
  const plan = await ownerPlanOrThrow(userId, planId);
  const [draft, approved, versions] = await Promise.all([
    MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).lean().exec(),
    plan.currentApprovedVersion > 0
      ? MealPlanVersion.findOne({ planId: plan._id, version: plan.currentApprovedVersion }).lean().exec() : null,
    MealPlanVersion.find({ planId: plan._id }).sort({ version: -1 }).select('version state source createdAt totalPaise').lean().exec(),
  ]);
  return { plan, draft, approved, versions };
}

export async function listPlans(userId, { from, to, status }) {
  const filter = { userId };
  if (status) filter.state = status;
  if (from || to) {
    filter.periodStart = {};
    if (from) filter.periodStart.$gte = new Date(`${from}T00:00:00Z`);
    if (to) filter.periodStart.$lte = new Date(`${to}T00:00:00Z`);
  }
  return MealPlan.find(filter).sort({ periodStart: -1 }).lean().exec();
}

export async function currentPlan(userId, { period, date }) {
  const ctx = await loadContext(userId);
  const anchor = date ? new Date(`${date}T12:00:00Z`) : new Date();
  // periodEnd is stored as UTC midnight at the START of the last local day, so
  // compare it against the start of the anchor's UTC day — otherwise the plan
  // wrongly disappears for the whole last day of the period (Sundays, month-ends).
  const anchorDayStart = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate()));
  const filter = { userId, periodStart: { $lte: anchor }, periodEnd: { $gte: anchorDayStart } };
  if (period) filter.periodType = period;
  const plan = await MealPlan.findOne(filter).sort({ periodStart: -1 }).exec();
  if (!plan) return { plan: null, draft: null, approved: null };
  return getPlanDetail(userId, String(plan._id));
}

export async function patchDraft(userId, planId, { expectedVersion, meals, notes }) {
  const ctx = await loadContext(userId);
  const plan = await ownerPlanOrThrow(userId, planId);
  checkExpected(plan, expectedVersion);
  const { items, restById } = await loadCatalog(ctx.profile.campusId);
  const itemsById = new Map(items.map((i) => [String(i._id), i]));

  return withTransaction(async (tx) => {
    let draft = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).session(tx || null).exec();
    if (!draft) throw conflict('STATE_CONFLICT', 'There is no editable draft on this plan.');
    if (draft.state === 'APPROVED' || draft.state === 'SUPERSEDED') {
      // Editing an approved plan forks a new draft; history stays immutable.
      const nextVersion = plan.currentDraftVersion + 1;
      const forked = await MealPlanVersion.create([{
        planId: plan._id, userId, version: nextVersion, state: 'DRAFT', source: 'USER',
        createdBy: userId, meals: draft.meals.map((m) => (m.toObject ? m.toObject() : m)),
        validation: draft.validation, totalPaise: draft.totalPaise, notes: `Forked from v${draft.version}`,
      }], sessionOpt(tx));
      await MealPlan.updateOne(
        { _id: plan._id },
        { $set: { currentDraftVersion: nextVersion, state: 'DRAFT', staleValidation: false } },
        sessionOpt(tx),
      ).exec();
      plan.currentDraftVersion = nextVersion;
      draft = forked[0];
    }
    if (draft.state !== 'DRAFT') throw conflict('STATE_CONFLICT', 'There is no editable draft on this plan.');
    const bySlot = new Map(draft.meals.map((m) => [m.mealSlotId, m.toObject ? m.toObject() : m]));
    for (const patch of meals) {
      const slot = bySlot.get(patch.mealSlotId);
      if (!slot) throw validationError(`Unknown meal slot ${patch.mealSlotId}.`);
      if (patch.menuItemId !== undefined) {
        if (patch.menuItemId === null) {
          slot.menuItemId = null; slot.menuItemName = ''; slot.pricePaise = 0;
        } else {
          const item = itemsById.get(String(patch.menuItemId));
          if (!item) throw validationError(`Menu item ${patch.menuItemId} is not available for your campus.`);
          if (!(item.mealTypes || []).includes(slot.mealType)) {
            throw validationError(`${item.name} is not served for ${slot.mealType}.`);
          }
          const updated = snapshotFor({ ...slot, menuItemId: item._id, status: patch.status || slot.status, reason: patch.reason ?? slot.reason }, item, restById.get(String(item.restaurantId)));
          bySlot.set(patch.mealSlotId, { ...slot, ...updated });
          continue;
        }
      }
      if (patch.status) slot.status = patch.status;
      if (patch.reason !== undefined) slot.reason = patch.reason;
      if (patch.plannedTime !== undefined) slot.plannedTime = patch.plannedTime;
      bySlot.set(patch.mealSlotId, slot);
    }
    const nextMeals = [...bySlot.values()];
    const plain = nextMeals.map((m) => ({ mealSlotId: m.mealSlotId, dateLabel: m.dateLabel, mealType: m.mealType, menuItemId: m.menuItemId, status: m.status }));
    const itemsForValidation = new Map(items.map((i) => [String(i._id), i]));
    // Re-snapshot to keep names/prices consistent with current catalog.
    const resnap = nextMeals.map((m) => {
      if (!m.menuItemId) return m;
      const item = itemsForValidation.get(String(m.menuItemId));
      if (!item) return m;
      return snapshotFor({ mealSlotId: m.mealSlotId, date: m.date, dateLabel: m.dateLabel, mealType: m.mealType, plannedTime: m.plannedTime, menuItemId: item._id, status: m.status, reason: m.reason }, item, restById.get(String(item.restaurantId)));
    });
    const validation = validateDraft(plain, itemsForValidation, ctx.prefs, ctx.budget, plan.periodType);
    draft.meals = resnap;
    draft.validation = validation;
    draft.totalPaise = validation.totalPaise;
    if (notes !== undefined) draft.notes = notes;
    await draft.save({ session: tx || undefined });
    await MealPlan.updateOne({ _id: plan._id }, { $set: { staleValidation: false } }, sessionOpt(tx)).exec();
    return { plan: await MealPlan.findById(plan._id).lean().exec(), draft: draft.toObject(), validation };
  });
}

export async function replaceMeal(userId, planId, { expectedVersion, mealSlotId, menuItemId }) {
  return patchDraft(userId, planId, { expectedVersion, meals: [{ mealSlotId, menuItemId }] });
}

export async function setMealStatus(userId, planId, mealSlotId, status, expectedVersion) {
  return patchDraft(userId, planId, { expectedVersion, meals: [{ mealSlotId, status }] });
}

export async function copyDay(userId, planId, { expectedVersion, fromDate, toDates }) {
  const plan = await ownerPlanOrThrow(userId, planId);
  checkExpected(plan, expectedVersion);
  const draft = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).lean().exec();
  if (!draft) throw conflict('STATE_CONFLICT', 'There is no editable draft on this plan.');
  const template = draft.meals.filter((m) => m.dateLabel === fromDate && m.status === 'PLANNED' && m.menuItemId);
  if (template.length === 0) throw validationError(`No planned meals found on ${fromDate} to copy.`);
  const patches = [];
  for (const to of toDates) {
    for (const t of template) {
      const targetSlot = slotIdFor(to, t.mealType);
      if (draft.meals.some((m) => m.mealSlotId === targetSlot)) {
        patches.push({ mealSlotId: targetSlot, menuItemId: String(t.menuItemId), reason: `Copied from ${fromDate}` });
      }
    }
  }
  if (patches.length === 0) throw validationError('None of the target dates have matching meal slots.');
  return patchDraft(userId, planId, { expectedVersion, meals: patches });
}

export async function validatePlanDraft(userId, planId) {
  const ctx = await loadContext(userId);
  const plan = await ownerPlanOrThrow(userId, planId);
  const draft = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).lean().exec();
  if (!draft) throw notFound('Draft was not found.');
  const { items } = await loadCatalog(ctx.profile.campusId);
  const itemsById = new Map(items.map((i) => [String(i._id), i]));
  const plain = draft.meals.map((m) => ({ mealSlotId: m.mealSlotId, dateLabel: m.dateLabel, mealType: m.mealType, menuItemId: m.menuItemId, status: m.status }));
  const validation = validateDraft(plain, itemsById, ctx.prefs, ctx.budget, plan.periodType);
  await MealPlanVersion.updateOne({ _id: draft._id }, { $set: { validation, totalPaise: validation.totalPaise } }).exec();
  await MealPlan.updateOne({ _id: plan._id }, { $set: { staleValidation: false } }).exec();
  return { plan, draft: { ...draft, validation }, validation };
}

export async function approvePlan(userId, planId, expectedVersion) {
  const ctx = await loadContext(userId);
  return withTransaction(async (tx) => {
    const plan = await MealPlan.findOne({ _id: planId, userId }).session(tx || null).exec();
    if (!plan) throw notFound('Meal plan was not found.');
    checkExpected(plan, expectedVersion);
    const draft = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).session(tx || null).exec();
    if (!draft || draft.state !== 'DRAFT') throw conflict('STATE_CONFLICT', 'There is no draft waiting for approval.');
    const { items, restById } = await loadCatalog(ctx.profile.campusId);
    const itemsById = new Map(items.map((i) => [String(i._id), i]));
    const plain = draft.meals.map((m) => ({ mealSlotId: m.mealSlotId, dateLabel: m.dateLabel, mealType: m.mealType, menuItemId: m.menuItemId, status: m.status }));
    const validation = validateDraft(plain, itemsById, ctx.prefs, ctx.budget, plan.periodType);
    if (!validation.ok) {
      draft.validation = validation;
      await draft.save({ session: tx || undefined });
      throw policyViolation('This draft has issues that block approval.', validation.violations.slice(0, 20).map((v) => ({ path: v.mealSlotId, message: `${v.code}: ${v.message}` })));
    }
    // Re-snapshot at approval time so the immutable record reflects current catalog facts.
    const approvedMeals = draft.meals.map((m) => {
      const item = m.menuItemId ? itemsById.get(String(m.menuItemId)) : null;
      const obj = m.toObject ? m.toObject() : m;
      if (!item) return obj;
      return snapshotFor({ mealSlotId: obj.mealSlotId, date: obj.date, dateLabel: obj.dateLabel, mealType: obj.mealType, plannedTime: obj.plannedTime, menuItemId: item._id, status: obj.status, reason: obj.reason }, item, restById.get(String(item.restaurantId)));
    });
    // OCC guard: only one approval per base draft version can win.
    const guarded = await MealPlan.findOneAndUpdate(
      { _id: plan._id, userId, currentDraftVersion: expectedVersion },
      { $set: { state: 'APPROVED', currentApprovedVersion: draft.version, staleValidation: false } },
      { ...sessionOpt(tx), returnDocument: 'after' },
    ).exec();
    if (!guarded) throw conflict('PLAN_VERSION_CONFLICT', 'This draft changed while you were approving it. Refresh and retry.');
    draft.state = 'APPROVED';
    draft.meals = approvedMeals;
    draft.validation = validation;
    draft.totalPaise = validation.totalPaise;
    await draft.save({ session: tx || undefined });
    if (plan.currentApprovedVersion > 0) {
      await MealPlanVersion.updateOne(
        { planId: plan._id, version: plan.currentApprovedVersion, state: 'APPROVED' },
        { $set: { state: 'SUPERSEDED' } },
        sessionOpt(tx),
      ).exec();
    }
    const ops = approvedMeals.map((m) => ({
      updateOne: {
        filter: { planId: plan._id, mealSlotId: m.mealSlotId },
        update: {
          $set: {
            userId: new mongoose.Types.ObjectId(userId), planId: plan._id, mealSlotId: m.mealSlotId,
            approvedVersionId: draft._id, approvedVersion: draft.version, date: m.date,
            mealType: m.mealType, menuItemId: m.menuItemId, menuSnapshot: m, status: m.status,
          },
        },
        upsert: true,
      },
    }));
    if (ops.length > 0) await PlannedMeal.bulkWrite(ops, sessionOpt(tx));
    return { plan: guarded.toObject(), draft: draft.toObject(), approved: draft.toObject(), validation };
  });
}

export async function setPaused(userId, planId, paused, expectedVersion) {
  const plan = await ownerPlanOrThrow(userId, planId);
  checkExpected(plan, expectedVersion);
  if (paused && plan.state !== 'APPROVED') throw conflict('STATE_CONFLICT', 'Only an approved plan can be paused.');
  if (!paused && plan.state !== 'PAUSED') throw conflict('STATE_CONFLICT', 'Only a paused plan can be resumed.');
  plan.state = paused ? 'PAUSED' : 'APPROVED';
  await plan.save();
  return plan.toObject();
}

export async function discardDraft(userId, planId, expectedVersion) {
  const plan = await ownerPlanOrThrow(userId, planId);
  checkExpected(plan, expectedVersion);
  // Drafts that were never approved can be removed; otherwise reset draft pointer to approved.
  if (plan.currentApprovedVersion === 0) {
    await MealPlanVersion.deleteOne({ planId: plan._id, version: plan.currentDraftVersion }).exec();
    plan.currentDraftVersion = 0;
    plan.state = 'ARCHIVED';
    await plan.save();
    return { plan: plan.toObject(), draft: null };
  }
  await MealPlanVersion.deleteOne({ planId: plan._id, version: plan.currentDraftVersion, state: 'DRAFT' }).exec();
  plan.currentDraftVersion = plan.currentApprovedVersion;
  plan.state = 'APPROVED';
  plan.staleValidation = false;
  await plan.save();
  const draft = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentDraftVersion }).lean().exec();
  return { plan: plan.toObject(), draft };
}
