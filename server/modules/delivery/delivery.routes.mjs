import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { ensureBatchForSlot } from './delivery.service.mjs';
import { rateLimit } from '../../middleware/rateLimit.mjs';
import { slotsQuerySchema, slotIdParam, batchIdParam, joinSchema, leaveSchema, verifySchema, regenSchema } from './delivery.schema.mjs';
import { listSlots, joinSlotInternal, leaveSlot, getBatchForMember, verifyPickup, regenerateCode } from './delivery.service.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb, withTransaction } from '../../shared/db/transact.mjs';
import { requireIdempotencyKey, beginIdempotent } from '../../shared/idempotency/service.mjs';
import { Order } from '../orders/order.model.mjs';
import { notFound } from '../../shared/errors/AppError.mjs';

export const deliveryRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

deliveryRouter.get('/campus-slots', requireAuth, validate({ query: slotsQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { items: await listSlots(String(req.auth.user._id), req.query) });
}));

// Standalone join for an existing CAMPUS_SLOT order (order creation joins inline).
deliveryRouter.post('/campus-slots/:slotId/join', requireAuth, originCheck, csrf,
  validate({ params: slotIdParam, body: joinSchema }), asyncHandler(async (req, res) => {
    requireDb();
    const userId = String(req.auth.user._id);
    const key = requireIdempotencyKey(req);
    const { replay, finish } = await beginIdempotent({ userId, scope: `slots.join:${req.params.slotId}`, key, body: req.body });
    if (replay) return res.status(replay.status).json({ data: replay.body, meta: { requestId: res.locals.requestId, replayed: true } });
    try {
      const order = await Order.findOne({ _id: req.body.orderId, userId }).exec();
      if (!order) throw notFound('Order was not found.');
      await ensureBatchForSlot(req.params.slotId, order.restaurantId);
      const out = await withTransaction((tx) => joinSlotInternal({
        userId, slotId: req.params.slotId, restaurantId: order.restaurantId,
        planId: order.planId, mealSlotId: order.mealSlotId, orderId: order._id,
        idempotencyKey: key, requestId: res.locals.requestId,
      }, tx));
      const body = { ...out, simulated: true };
      await finish(true, 200, body);
      sendOk(res, body);
    } catch (err) {
      await finish(false);
      throw err;
    }
  }));

deliveryRouter.post('/campus-slots/:slotId/leave', requireAuth, originCheck, csrf,
  validate({ params: slotIdParam, body: leaveSchema }), asyncHandler(async (req, res) => {
    requireDb();
    const userId = String(req.auth.user._id);
    const key = requireIdempotencyKey(req);
    const { replay, finish } = await beginIdempotent({ userId, scope: `slots.leave:${req.params.slotId}`, key, body: req.body });
    if (replay) return res.status(replay.status).json({ data: replay.body, meta: { requestId: res.locals.requestId, replayed: true } });
    try {
      const out = await leaveSlot(userId, req.params.slotId, req.body.orderId, res.locals.requestId);
      await finish(true, 200, out);
      sendOk(res, out);
    } catch (err) {
      await finish(false);
      throw err;
    }
  }));

deliveryRouter.get('/batches/:batchId', requireAuth, validate({ params: batchIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  const isAdmin = req.auth.user.role === 'ADMIN';
  sendOk(res, await getBatchForMember(String(req.auth.user._id), req.params.batchId, isAdmin));
}));

const verifyLimit = rateLimit({ windowMs: 60_000, max: 10, key: (req) => `pickup:${req.auth?.user?._id || req.ip}` });

deliveryRouter.post('/batches/:batchId/verify-pickup', requireAuth, verifyLimit, originCheck, csrf,
  validate({ params: batchIdParam, body: verifySchema }), asyncHandler(async (req, res) => {
    requireDb();
    sendOk(res, {
      ...(await verifyPickup(String(req.auth.user._id), req.params.batchId, req.body.orderId, req.body.code, res.locals.requestId)),
      simulated: true,
    });
  }));

deliveryRouter.post('/batches/:batchId/regenerate-code', requireAuth, originCheck, csrf,
  validate({ params: batchIdParam, body: regenSchema }), asyncHandler(async (req, res) => {
    requireDb();
    sendOk(res, {
      ...(await regenerateCode(String(req.auth.user._id), req.params.batchId, req.body.orderId, res.locals.requestId)),
      simulated: true,
      notice: 'Previous codes for this order are now invalid. This code is shown once.',
    });
  }));
