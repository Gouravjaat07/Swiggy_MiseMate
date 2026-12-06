import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { orderCreateSchema, orderIdParam, emptyBodySchema, ordersQuerySchema } from './order.schema.mjs';
import { createOrder, createDirectOrder, createGroupOrder, getOrderForUser, listOrders, getTimeline, advanceOrder, cancelOrder, reconcileOrder } from './order.service.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { beginIdempotent, requireIdempotencyKey } from '../../shared/idempotency/service.mjs';

export const ordersRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

ordersRouter.get('/', requireAuth, validate({ query: ordersQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await listOrders(String(req.auth.user._id), req.query));
}));

ordersRouter.post('/', requireAuth, originCheck, csrf, validate({ body: orderCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const userId = String(req.auth.user._id);
  const key = requireIdempotencyKey(req);
  const { replay, finish } = await beginIdempotent({ userId, scope: 'orders.create', key, body: req.body });
  if (replay) return res.status(replay.status).json({ data: replay.body, meta: { requestId: res.locals.requestId, replayed: true } });
  try {
    const out = req.body.orderKind === 'DIRECT'
      ? await createDirectOrder(userId, req.body, { idempotencyKey: key, requestId: res.locals.requestId })
      : await createOrder(userId, req.body, { idempotencyKey: key, requestId: res.locals.requestId });
    await finish(true, 201, out);
    sendOk(res, { ...out, simulated: true, provider: 'MOCK' }, {}, 201);
  } catch (err) {
    await finish(false);
    throw err;
  }
}));

// Grouped multi-restaurant checkout: one transaction, one child DIRECT order
// per restaurant. Registered before /:orderId so 'group' is not a param.
ordersRouter.post('/group', requireAuth, originCheck, csrf, validate({ body: orderCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const userId = String(req.auth.user._id);
  const key = requireIdempotencyKey(req);
  const { replay, finish } = await beginIdempotent({ userId, scope: 'orders.group', key, body: req.body });
  if (replay) return res.status(replay.status).json({ data: replay.body, meta: { requestId: res.locals.requestId, replayed: true } });
  try {
    const out = await createGroupOrder(userId, req.body, { idempotencyKey: key, requestId: res.locals.requestId });
    await finish(true, 201, out);
    sendOk(res, { ...out, simulated: true, provider: 'MOCK' }, {}, 201);
  } catch (err) {
    await finish(false);
    throw err;
  }
}));

ordersRouter.get('/:orderId', requireAuth, validate({ params: orderIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await getOrderForUser(String(req.auth.user._id), req.params.orderId));
}));

ordersRouter.get('/:orderId/timeline', requireAuth, validate({ params: orderIdParam }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await getTimeline(String(req.auth.user._id), req.params.orderId));
}));

ordersRouter.post('/:orderId/cancel', requireAuth, originCheck, csrf,
  validate({ params: orderIdParam, body: emptyBodySchema }), asyncHandler(async (req, res) => {
    requireDb();
    const userId = String(req.auth.user._id);
    const key = requireIdempotencyKey(req);
    const { replay, finish } = await beginIdempotent({ userId, scope: `orders.cancel:${req.params.orderId}`, key, body: req.body });
    if (replay) return res.status(replay.status).json({ data: replay.body, meta: { requestId: res.locals.requestId, replayed: true } });
    try {
      const out = await cancelOrder(userId, req.params.orderId, { idempotencyKey: key, requestId: res.locals.requestId });
      await finish(true, 200, out);
      sendOk(res, { ...out, simulated: true });
    } catch (err) {
      await finish(false);
      throw err;
    }
  }));

// Demo simulation stepper: exactly one legal forward transition per call.
ordersRouter.post('/:orderId/advance', requireAuth, originCheck, csrf,
  validate({ params: orderIdParam, body: emptyBodySchema }), asyncHandler(async (req, res) => {
    requireDb();
    sendOk(res, {
      order: await advanceOrder(String(req.auth.user._id), req.params.orderId, { requestId: res.locals.requestId }),
      simulated: true,
    });
  }));

ordersRouter.post('/:orderId/reconcile', requireAuth, originCheck, csrf,
  validate({ params: orderIdParam, body: emptyBodySchema }), asyncHandler(async (req, res) => {
    requireDb();
    // Owner-scoped: reconcile only your own uncertain orders.
    await getOrderForUser(String(req.auth.user._id), req.params.orderId);
    sendOk(res, {
      order: await reconcileOrder(req.params.orderId, { actorType: 'STUDENT', actorId: String(req.auth.user._id), requestId: res.locals.requestId }),
      simulated: true,
    });
  }));
