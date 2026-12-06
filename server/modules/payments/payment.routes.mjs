import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import {
  methodCreateSchema, mandateCreateSchema, mandateStatusSchema, simulateSchema,
  refundSchema, idParam, paymentIdParam,
} from './payment.schema.mjs';
import {
  listMethods, createMethod, currentMandate, createMandate, setMandateStatus,
  resolvePayment, simulateRefund, paymentHistory,
} from './payment.service.mjs';
import { MockMandate } from './mockMandate.model.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { requireIdempotencyKey } from '../../shared/idempotency/service.mjs';
import { notFound } from '../../shared/errors/AppError.mjs';

export const paymentsRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

paymentsRouter.get('/methods', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { items: await listMethods(req.auth.user._id) });
}));

paymentsRouter.post('/methods', requireAuth, originCheck, csrf, validate({ body: methodCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { item: await createMethod(String(req.auth.user._id), req.body) }, {}, 201);
}));

paymentsRouter.get('/mandates/current', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { item: await currentMandate(req.auth.user._id) });
}));

paymentsRouter.post('/mandates', requireAuth, originCheck, csrf, validate({ body: mandateCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, {
    item: await createMandate(String(req.auth.user._id), req.body, res.locals.requestId),
    disclosure: 'SIMULATED MANDATE — DEMO AUTHORIZATION ONLY. NO REAL MONEY WILL BE MOVED.',
  }, {}, 201);
}));

async function mandateById(req) {
  const mandate = await MockMandate.findOne({ _id: req.params.id, userId: req.auth.user._id }).exec();
  if (!mandate) throw notFound('Mandate was not found.');
  return mandate;
}

for (const [action, to] of [['revoke', 'REVOKED'], ['suspend', 'SUSPENDED'], ['activate', 'ACTIVE']]) {
  paymentsRouter.post(`/mandates/:id/${action}`, requireAuth, originCheck, csrf,
    validate({ params: idParam, body: mandateStatusSchema }), asyncHandler(async (req, res) => {
      requireDb();
      await mandateById(req);
      sendOk(res, { item: await setMandateStatus(String(req.auth.user._id), req.params.id, to, req.body.reason, res.locals.requestId) });
    }));
}

paymentsRouter.get('/history', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await paymentHistory(req.auth.user._id, req.query));
}));

paymentsRouter.post('/:paymentId/simulate', requireAuth, originCheck, csrf,
  validate({ params: paymentIdParam, body: simulateSchema }), asyncHandler(async (req, res) => {
    requireDb();
    sendOk(res, {
      item: await resolvePayment(String(req.auth.user._id), req.params.paymentId, req.body.scenario, res.locals.requestId),
      simulated: true, provider: 'MOCK',
    });
  }));

paymentsRouter.post('/:paymentId/refund-simulate', requireAuth, originCheck, csrf,
  validate({ params: paymentIdParam, body: refundSchema }), asyncHandler(async (req, res) => {
    requireDb();
    const idempotencyKey = requireIdempotencyKey(req);
    sendOk(res, {
      ...(await simulateRefund(String(req.auth.user._id), req.params.paymentId, { ...req.body, idempotencyKey }, res.locals.requestId)),
      simulated: true, provider: 'MOCK',
    });
  }));
