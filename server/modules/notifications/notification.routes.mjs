import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { objectIdString } from '../auth/auth.schema.mjs';
import { listNotifications, markRead, markAllRead } from './notification.service.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const notificationsRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

const listQuery = z.object({
  unread: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

notificationsRouter.get('/', requireAuth, validate({ query: listQuery }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await listNotifications(String(req.auth.user._id), req.query));
}));

notificationsRouter.patch('/read-all', requireAuth, originCheck, csrf, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await markAllRead(String(req.auth.user._id)));
}));

notificationsRouter.patch('/:notificationId/read', requireAuth, originCheck, csrf,
  validate({ params: z.object({ notificationId: objectIdString }).strict() }), asyncHandler(async (req, res) => {
    requireDb();
    sendOk(res, { item: await markRead(String(req.auth.user._id), req.params.notificationId) });
  }));
