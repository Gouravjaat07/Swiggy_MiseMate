import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { enableSchema, disableSchema } from './autoOrder.schema.mjs';
import { getSettings, enableAutoOrder, disableAutoOrder } from './autoOrder.service.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const autoOrderRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

autoOrderRouter.get('/settings', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await getSettings(String(req.auth.user._id)));
}));

autoOrderRouter.post('/enable', requireAuth, originCheck, csrf, validate({ body: enableSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, {
    ...(await enableAutoOrder(String(req.auth.user._id), req.body, res.locals.requestId)),
    simulated: true,
    disclosure: 'SIMULATED AUTO-ORDER — schedules demo orders only. Disable anytime.',
  });
}));

autoOrderRouter.post('/disable', requireAuth, originCheck, csrf, validate({ body: disableSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await disableAutoOrder(String(req.auth.user._id), req.body.reason, res.locals.requestId));
}));
