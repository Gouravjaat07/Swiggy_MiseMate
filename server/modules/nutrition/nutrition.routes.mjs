import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { objectIdString } from '../auth/auth.schema.mjs';
import { NutritionRecord } from './mealLog.model.mjs';
import { NutritionRecommendation } from './recommendation.model.mjs';
import { MenuItem } from '../catalog/menuItem.model.mjs';
import { Restaurant } from '../catalog/restaurant.model.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { UserBudget } from '../budget/budget.model.mjs';
import { summarizeLogs, buildRecommendations } from './nutrition.engine.mjs';
import { candidateItems, allergenCheck, isDietCompatible } from '../plans/engine.mjs';
import { asyncHandler, parsePagination } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { notFound, policyViolation, validationError } from '../../shared/errors/AppError.mjs';

export const nutritionRouter = Router();
const mutate = [requireAuth, originCheck, csrf];

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const summaryQuery = z.object({ from: dateStr.optional(), to: dateStr.optional() }).strict();
const historyQuery = z.object({
  from: dateStr.optional(), to: dateStr.optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();
const recQuery = z.object({
  status: z.enum(['PENDING', 'APPLIED', 'DISMISSED', 'EXPIRED']).optional(),
}).strict();

const mealLogCreate = z.object({
  menuItemId: objectIdString.optional(),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT', 'SNACK']),
  recordedAt: z.string().datetime({ offset: true }).optional(),
  dateLabel: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  customName: z.string().trim().min(1).max(200).optional(),
  nutrition: z.object({
    energyKcal: z.number().min(0).max(5000).nullable().optional(),
    carbG: z.number().min(0).max(1000).nullable().optional(),
    proteinG: z.number().min(0).max(1000).nullable().optional(),
    fatG: z.number().min(0).max(1000).nullable().optional(),
    fibreG: z.number().min(0).max(1000).nullable().optional(),
  }).strict().optional(),
  note: z.string().max(500).optional(),
}).strict().refine((v) => v.menuItemId || v.customName, { message: 'Provide menuItemId or customName.' });

const mealLogPatch = z.object({
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT', 'SNACK']).optional(),
  nutrition: z.object({
    energyKcal: z.number().min(0).max(5000).nullable().optional(),
    carbG: z.number().min(0).max(1000).nullable().optional(),
    proteinG: z.number().min(0).max(1000).nullable().optional(),
    fatG: z.number().min(0).max(1000).nullable().optional(),
    fibreG: z.number().min(0).max(1000).nullable().optional(),
  }).strict().optional(),
  note: z.string().max(500).optional(),
}).strict();

const recApply = z.object({
  planId: objectIdString,
  mealSlotId: z.string().min(1).max(120),
  expectedVersion: z.number().int().min(1),
}).strict();

nutritionRouter.get('/summary', requireAuth, validate({ query: summaryQuery }), asyncHandler(async (req, res) => {
  requireDb();
  const filter = { userId: req.auth.user._id };
  if (req.query.from || req.query.to) {
    filter.recordedAt = {};
    if (req.query.from) filter.recordedAt.$gte = new Date(`${req.query.from}T00:00:00Z`);
    if (req.query.to) filter.recordedAt.$lte = new Date(`${req.query.to}T23:59:59Z`);
  }
  const logs = await NutritionRecord.find(filter).sort({ recordedAt: 1 }).lean().exec();
  sendOk(res, { summary: summarizeLogs(logs), count: logs.length });
}));

nutritionRouter.get('/history', requireAuth, validate({ query: historyQuery }), asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = { userId: req.auth.user._id };
  if (req.query.from || req.query.to) {
    filter.recordedAt = {};
    if (req.query.from) filter.recordedAt.$gte = new Date(`${req.query.from}T00:00:00Z`);
    if (req.query.to) filter.recordedAt.$lte = new Date(`${req.query.to}T23:59:59Z`);
  }
  const [items, total] = await Promise.all([
    NutritionRecord.find(filter).sort({ recordedAt: -1 }).skip(skip).limit(limit).lean().exec(),
    NutritionRecord.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

nutritionRouter.post('/meal-logs', mutate, validate({ body: mealLogCreate }), asyncHandler(async (req, res) => {
  requireDb();
  const userId = req.auth.user._id;
  let snapshot = {};
  let facts = {};
  let quality = 'UNKNOWN';
  let menuItemId = null;
  if (req.body.menuItemId) {
    const item = await MenuItem.findById(req.body.menuItemId).lean().exec();
    if (!item) throw validationError('Menu item was not found.');
    const rest = await Restaurant.findById(item.restaurantId).lean().exec();
    menuItemId = item._id;
    snapshot = {
      name: item.name, restaurantName: rest?.name || '', cuisine: (item.cuisineLabels || [])[0] || '',
      pricePaise: item.pricePaise, foodGroups: item.nutrition?.foodGroups || [],
      fried: !!item.nutrition?.fried, grainRole: item.nutrition?.grainRole || null,
    };
    facts = {
      energyKcal: item.nutrition?.energyKcal ?? null, carbG: item.nutrition?.carbG ?? null,
      proteinG: item.nutrition?.proteinG ?? null, fatG: item.nutrition?.fatG ?? null,
      fibreG: item.nutrition?.fibreG ?? null,
    };
    quality = item.nutrition?.quality || 'UNKNOWN';
  } else {
    snapshot = { name: req.body.customName, restaurantName: 'Self-reported', cuisine: 'Other' };
  }
  if (req.body.nutrition) facts = { ...facts, ...req.body.nutrition };
  const recordedAt = req.body.recordedAt ? new Date(req.body.recordedAt) : new Date();
  if (Number.isNaN(recordedAt.getTime())) throw validationError('Invalid recordedAt.');
  const created = await NutritionRecord.create({
    userId, menuItemId, mealSnapshot: snapshot, nutritionFacts: facts, quality,
    provenance: 'SELF_REPORTED', recordedAt,
    dateLabel: req.body.dateLabel || recordedAt.toISOString().slice(0, 10),
    mealType: req.body.mealType, note: req.body.note || '',
  });
  sendOk(res, { item: created }, {}, 201);
}));

nutritionRouter.patch('/meal-logs/:id', mutate, validate({
  params: z.object({ id: objectIdString }).strict(), body: mealLogPatch,
}), asyncHandler(async (req, res) => {
  requireDb();
  const log = await NutritionRecord.findOne({ _id: req.params.id, userId: req.auth.user._id }).exec();
  if (!log) throw notFound('Meal log was not found.');
  if (req.body.mealType) log.mealType = req.body.mealType;
  if (req.body.note !== undefined) log.note = req.body.note;
  if (req.body.nutrition) {
    log.nutritionFacts = { ...(log.nutritionFacts || {}), ...req.body.nutrition };
    log.provenance = 'USER_CORRECTED';
    log.correctedAt = new Date();
  }
  await log.save();
  sendOk(res, { item: log });
}));

nutritionRouter.delete('/meal-logs/:id', mutate, validate({
  params: z.object({ id: objectIdString }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  const deleted = await NutritionRecord.findOneAndDelete({ _id: req.params.id, userId: req.auth.user._id }).exec();
  if (!deleted) throw notFound('Meal log was not found.');
  sendOk(res, { deleted: true });
}));

nutritionRouter.get('/recommendations', requireAuth, validate({ query: recQuery }), asyncHandler(async (req, res) => {
  requireDb();
  const filter = { userId: req.auth.user._id };
  if (req.query.status) filter.status = req.query.status;
  const items = await NutritionRecommendation.find(filter).sort({ generatedAt: -1 }).limit(50).lean().exec();
  sendOk(res, { items });
}));

nutritionRouter.post('/recommendations/generate', mutate, asyncHandler(async (req, res) => {
  requireDb();
  const userId = req.auth.user._id;
  const [profile, prefs, budget] = await Promise.all([
    StudentProfile.findOne({ userId }).lean().exec(),
    UserPreferences.findOne({ userId }).lean().exec(),
    UserBudget.findOne({ userId }).lean().exec(),
  ]);
  const logs = await NutritionRecord.find({ userId }).sort({ recordedAt: 1 }).limit(60).lean().exec();
  const itemFilter = { availabilityStatus: 'AVAILABLE' };
  if (profile?.campusId) itemFilter.campusIds = profile.campusId;
  const allItems = await MenuItem.find(itemFilter).lean().exec();
  const restNames = new Map((await Restaurant.find({ status: 'ACTIVE' }).select('name').lean().exec()).map((r) => [String(r._id), r.name]));
  const effectivePrefs = prefs || { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  // Only recommend items that already satisfy diet/allergy/budget rules.
  const eligible = allItems.filter((i) => isDietCompatible(effectivePrefs.dietType, i)
    && allergenCheck(effectivePrefs.allergens, i).safe
    && (budget?.perMealPaise == null || i.pricePaise <= budget.perMealPaise))
    .map((i) => ({ ...i, restaurantName: restNames.get(String(i.restaurantId)) || '' }));
  const built = buildRecommendations({
    logs, items: eligible,
    proteinTargetG: profile?.proteinTargetG || 55,
    perMealCap: budget?.perMealPaise ?? null,
  });
  await NutritionRecommendation.updateMany({ userId, status: 'PENDING' }, { $set: { status: 'EXPIRED' } }).exec();
  const docs = built.length > 0 ? await NutritionRecommendation.insertMany(built.map((b) => ({
    userId, triggerFacts: b.triggerFacts, fromItemId: b.fromItemId, fromItemName: b.fromItemName,
    toItemId: b.toItemId, toItemName: b.toItemName, toRestaurantName: b.toRestaurantName,
    headline: b.headline, reason: b.reason, costDeltaPaise: b.costDeltaPaise,
    proteinDeltaG: b.proteinDeltaG, quality: b.quality, status: 'PENDING', generatedAt: new Date(),
  }))) : [];
  sendOk(res, { items: docs }, {}, 201);
}));

nutritionRouter.post('/recommendations/:id/dismiss', mutate, validate({
  params: z.object({ id: objectIdString }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  const rec = await NutritionRecommendation.findOne({ _id: req.params.id, userId: req.auth.user._id }).exec();
  if (!rec) throw notFound('Recommendation was not found.');
  rec.status = 'DISMISSED';
  rec.decidedAt = new Date();
  await rec.save();
  sendOk(res, { item: rec });
}));

nutritionRouter.post('/recommendations/:id/approve', mutate, validate({
  params: z.object({ id: objectIdString }).strict(), body: recApply,
}), asyncHandler(async (req, res) => {
  requireDb();
  const userId = String(req.auth.user._id);
  const rec = await NutritionRecommendation.findOne({ _id: req.params.id, userId: req.auth.user._id }).exec();
  if (!rec) throw notFound('Recommendation was not found.');
  if (rec.status !== 'PENDING') throw policyViolation('This recommendation is no longer pending.');
  // Revalidate against CURRENT prefs/budget/prices before touching any draft.
  const [prefs, budget] = await Promise.all([
    UserPreferences.findOne({ userId }).lean().exec(),
    UserBudget.findOne({ userId }).lean().exec(),
  ]);
  const item = await MenuItem.findById(rec.toItemId).lean().exec();
  if (!item || item.availabilityStatus !== 'AVAILABLE') {
    throw policyViolation('The recommended item is no longer available.');
  }
  const eff = prefs || { dietType: 'VEG', allergens: [] };
  if (!isDietCompatible(eff.dietType, item)) throw policyViolation('The recommended item no longer matches your diet.');
  if (!allergenCheck(eff.allergens, item).safe) throw policyViolation('The recommended item no longer passes your allergy rules.');
  if (budget?.perMealPaise != null && item.pricePaise > budget.perMealPaise) {
    throw policyViolation('The recommended item no longer fits your per-meal budget.');
  }
  const { patchDraft } = await import('../plans/plan.service.mjs');
  const out = await patchDraft(userId, req.body.planId, {
    expectedVersion: req.body.expectedVersion,
    meals: [{ mealSlotId: req.body.mealSlotId, menuItemId: String(item._id), reason: `Nutrition recommendation: ${rec.headline}` }],
    notes: `Applied recommendation ${rec._id}`,
  });
  rec.status = 'APPLIED';
  rec.decidedAt = new Date();
  rec.planId = req.body.planId;
  await rec.save();
  sendOk(res, { item: rec, plan: out.plan, draft: out.draft, validation: out.validation });
}));
