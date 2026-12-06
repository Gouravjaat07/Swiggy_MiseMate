import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { objectIdString } from '../auth/auth.schema.mjs';
import { getStreakView, createPause, recordSelfReport, listRewards, claimReward, recomputeStreak } from './rewards.service.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { requireIdempotencyKey } from '../../shared/idempotency/service.mjs';

export const rewardsRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const pauseSchema = z.object({
  serviceDate: dateStr,
  reason: z.enum(['EXAM', 'TRAVEL', 'HEALTH', 'FESTIVAL', 'OTHER']),
}).strict();
const selfReportSchema = z.object({ serviceDate: dateStr }).strict();

rewardsRouter.get('/streaks', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await getStreakView(String(req.auth.user._id)));
}));

rewardsRouter.post('/streaks/pauses', requireAuth, originCheck, csrf, validate({ body: pauseSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { item: await createPause(String(req.auth.user._id), req.body, res.locals.requestId) }, {}, 201);
}));

rewardsRouter.post('/streaks/self-report', requireAuth, originCheck, csrf, validate({ body: selfReportSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const profile = await StudentProfile.findOne({ userId: req.auth.user._id }).lean().exec();
  const item = await recordSelfReport(String(req.auth.user._id), { serviceDate: req.body.serviceDate, timeZone: profile?.timeZone || 'Asia/Kolkata' });
  await recomputeStreak(String(req.auth.user._id));
  sendOk(res, { item, evidence: 'SELF_REPORTED' }, {}, 201);
}));

rewardsRouter.get('/rewards', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await listRewards(String(req.auth.user._id)));
}));

rewardsRouter.post('/rewards/:rewardId/claim', requireAuth, originCheck, csrf,
  validate({ params: z.object({ rewardId: objectIdString }).strict(), body: z.object({}).strict() }),
  asyncHandler(async (req, res) => {
    requireDb();
    const key = requireIdempotencyKey(req);
    sendOk(res, {
      item: await claimReward(String(req.auth.user._id), req.params.rewardId, key, res.locals.requestId),
      simulated: true,
    });
  }));
