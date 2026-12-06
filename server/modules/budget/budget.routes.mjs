import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { UserBudget } from './budget.model.mjs';
import { asyncHandler, assertPaise } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const budgetRouter = Router();
const paiseOrNull = z.number().int().min(0).max(100_000_000).nullable().optional();

const budgetSchema = z.object({
  dailyPaise: paiseOrNull,
  weeklyPaise: paiseOrNull,
  monthlyPaise: paiseOrNull,
  perMealPaise: paiseOrNull,
}).strict().refine((v) => Object.values(v).some((x) => x !== undefined), {
  message: 'Provide at least one budget limit.',
});

budgetRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const budget = await UserBudget.findOne({ userId: req.auth.user._id }).lean().exec();
  sendOk(res, { budget });
}));

budgetRouter.put('/', requireAuth, originCheck, csrf, validate({ body: budgetSchema }), asyncHandler(async (req, res) => {
  requireDb();
  for (const [k, v] of Object.entries(req.body)) {
    if (v !== undefined && v !== null) assertPaise(v, k);
  }
  const budget = await UserBudget.findOneAndUpdate(
    { userId: req.auth.user._id },
    { $set: { ...req.body, currency: 'INR', effectiveFrom: new Date() }, $inc: { version: 1 } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  ).exec();
  // Budget changes revalidate drafts: mark stale so approval must re-run validation.
  const { MealPlan } = await import('../plans/plan.model.mjs');
  await MealPlan.updateMany(
    { userId: req.auth.user._id, state: 'DRAFT' },
    { $set: { staleValidation: true } },
  ).exec();
  sendOk(res, { budget });
}));
