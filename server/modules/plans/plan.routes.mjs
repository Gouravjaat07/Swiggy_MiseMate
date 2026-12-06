import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import {
  planIdParam, generateSchema, blankSchema, currentQuerySchema, listQuerySchema, draftPatchSchema,
  replaceMealSchema, copyDaySchema, expectedVersionSchema, slotParamSchema,
} from './plan.schema.mjs';
import {
  generatePlan, startBlankDraft, getPlanDetail, listPlans, currentPlan, patchDraft, replaceMeal,
  setMealStatus, copyDay, validatePlanDraft, approvePlan, setPaused, discardDraft,
} from './plan.service.mjs';
import { MealPlanVersion } from './version.model.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { notFound } from '../../shared/errors/AppError.mjs';

export const plansRouter = Router();
const mutate = [requireAuth, originCheck, csrf];

plansRouter.post('/generate', mutate, validate({ body: generateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const out = await generatePlan(String(req.auth.user._id), req.body);
  sendOk(res, out, {}, 201);
}));

plansRouter.post('/blank', mutate, validate({ body: blankSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const out = await startBlankDraft(String(req.auth.user._id), req.body);
  sendOk(res, out, {}, 201);
}));

plansRouter.get('/current', requireAuth, validate({ query: currentQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await currentPlan(String(req.auth.user._id), req.query));
}));

plansRouter.get('/', requireAuth, validate({ query: listQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  const items = await listPlans(String(req.auth.user._id), req.query);
  sendOk(res, { items });
}));

plansRouter.get('/:planId', requireAuth, validate({ params: planIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await getPlanDetail(String(req.auth.user._id), req.params.planId));
}));

plansRouter.get('/:planId/versions/:version', requireAuth, validate({ params: planIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  const detail = await getPlanDetail(String(req.auth.user._id), req.params.planId);
  const v = Number(req.params.version);
  const found = await MealPlanVersion.findOne({ planId: detail.plan._id, version: v }).lean().exec();
  if (!found) throw notFound('Plan version was not found.');
  sendOk(res, { version: found });
}));

plansRouter.patch('/:planId/draft', mutate, validate({ params: planIdParam, body: draftPatchSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await patchDraft(String(req.auth.user._id), req.params.planId, req.body));
}));

plansRouter.post('/:planId/draft/replace-meal', mutate, validate({ params: planIdParam, body: replaceMealSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await replaceMeal(String(req.auth.user._id), req.params.planId, req.body));
}));

plansRouter.post('/:planId/draft/copy-day', mutate, validate({ params: planIdParam, body: copyDaySchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await copyDay(String(req.auth.user._id), req.params.planId, req.body));
}));

plansRouter.post('/:planId/draft/validate', mutate, validate({ params: planIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await validatePlanDraft(String(req.auth.user._id), req.params.planId));
}));

plansRouter.post('/:planId/approve', mutate, validate({ params: planIdParam, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await approvePlan(String(req.auth.user._id), req.params.planId, req.body.expectedVersion));
}));

plansRouter.post('/:planId/draft/discard', mutate, validate({ params: planIdParam, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await discardDraft(String(req.auth.user._id), req.params.planId, req.body.expectedVersion));
}));

plansRouter.post('/:planId/meals/:mealSlotId/skip', mutate, validate({ params: slotParamSchema, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await setMealStatus(String(req.auth.user._id), req.params.planId, req.params.mealSlotId, 'SKIPPED', req.body.expectedVersion));
}));

plansRouter.post('/:planId/meals/:mealSlotId/restore', mutate, validate({ params: slotParamSchema, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await setMealStatus(String(req.auth.user._id), req.params.planId, req.params.mealSlotId, 'PLANNED', req.body.expectedVersion));
}));

plansRouter.post('/:planId/pause', mutate, validate({ params: planIdParam, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const { setPaused } = await import('./plan.service.mjs');
  sendOk(res, { plan: await setPaused(String(req.auth.user._id), req.params.planId, true, req.body.expectedVersion) });
}));

plansRouter.post('/:planId/resume', mutate, validate({ params: planIdParam, body: expectedVersionSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const { setPaused } = await import('./plan.service.mjs');
  sendOk(res, { plan: await setPaused(String(req.auth.user._id), req.params.planId, false, req.body.expectedVersion) });
}));
