import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth, requireRole } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { objectIdString } from '../auth/auth.schema.mjs';
import { overview, adminResolvePayment, adminForceVerify, replayJob } from './admin.service.mjs';
import { DeliverySlot } from '../delivery/deliverySlot.model.mjs';
import { CampusBatch } from '../delivery/campusBatch.model.mjs';
import { assertSlotTimes, transitionBatch } from '../delivery/delivery.service.mjs';
import { Order } from '../orders/order.model.mjs';
import { MockPayment } from '../payments/mockPayment.model.mjs';
import { MockRefund } from '../payments/mockRefund.model.mjs';
import { applyRefund } from '../payments/payment.service.mjs';
import { Coupon } from '../rewards/coupon.model.mjs';
import { RewardClaim } from '../rewards/rewardClaim.model.mjs';
import { SupportTicket, TICKET_TRANSITIONS } from '../support/supportTicket.model.mjs';
import { ScheduledJob } from '../../jobs/scheduledJob.model.mjs';
import { PickupPoint } from '../catalog/pickupPoint.model.mjs';
import { AuditLog, audit } from '../../shared/audit/audit.mjs';
import { asyncHandler, parsePagination } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb, withTransaction } from '../../shared/db/transact.mjs';
import { requireIdempotencyKey } from '../../shared/idempotency/service.mjs';
import { AppError, notFound } from '../../shared/errors/AppError.mjs';

export const adminRouter = Router();
// Per-route auth+role only: unknown paths must fall through to JSON 404.
const admin = [requireAuth, requireRole('ADMIN')];
const adminMutate = [requireAuth, requireRole('ADMIN'), originCheck, csrf];
const idParam = (name) => z.object({ [name]: objectIdString }).strict();

adminRouter.get('/overview', admin, asyncHandler(async (_req, res) => {
  requireDb();
  sendOk(res, await overview());
}));

// ---- Pickup points ----
adminRouter.get('/pickup-points', admin, asyncHandler(async (req, res) => {
  requireDb();
  const filter = {};
  if (req.query.campusId) filter.campusId = req.query.campusId;
  sendOk(res, { items: await PickupPoint.find(filter).sort({ name: 1 }).lean().exec() });
}));

adminRouter.patch('/pickup-points/:id', adminMutate, validate({
  params: idParam('id'),
  body: z.object({ name: z.string().trim().min(1).max(160).optional(), instructions: z.string().max(1000).optional(), status: z.enum(['ACTIVE', 'INACTIVE']).optional() }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  const updated = await PickupPoint.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Pickup point was not found.');
  await audit('PICKUP_POINT_UPDATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'PickupPoint', targetId: updated._id, requestId: res.locals.requestId });
  sendOk(res, { item: updated });
}));

// ---- Delivery slots ----
const slotBody = z.object({
  campusId: objectIdString.optional(),
  pickupPointId: objectIdString.nullable().optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT']).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  cutoffTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  timeZone: z.string().min(1).max(64).optional(),
  feePaise: z.number().int().min(0).max(100000).optional(),
  individualFeePaise: z.number().int().min(0).max(100000).optional(),
  minBatch: z.number().int().min(1).max(10000).optional(),
  maxCapacity: z.number().int().min(1).max(10000).optional(),
  eligibleRestaurantIds: z.array(objectIdString).max(200).optional(),
  status: z.enum(['ACTIVE', 'CANCELLED', 'CLOSED']).optional(),
}).strict();

adminRouter.get('/delivery-slots', admin, asyncHandler(async (req, res) => {
  requireDb();
  const filter = {};
  if (req.query.campusId) filter.campusId = req.query.campusId;
  if (req.query.date) filter.serviceDate = req.query.date;
  sendOk(res, { items: await DeliverySlot.find(filter).sort({ serviceDate: -1 }).limit(100).lean().exec() });
}));

adminRouter.post('/delivery-slots', adminMutate, validate({ body: slotBody }), asyncHandler(async (req, res) => {
  requireDb();
  assertSlotTimes(req.body);
  try {
    const created = await DeliverySlot.create(req.body);
    await ScheduledJob.create({
      jobType: 'BATCH_CLOSE', aggregateType: 'DeliverySlot', aggregateId: String(created._id),
      revision: `close:${created._id}`, dueAt: new Date(`${created.serviceDate}T${created.cutoffTime}:00Z`),
      businessTimeZone: created.timeZone, serviceDate: created.serviceDate, state: 'SCHEDULED',
      payload: { slotId: String(created._id) }, nextAttemptAt: new Date(`${created.serviceDate}T${created.cutoffTime}:00Z`),
    });
    await audit('SLOT_CREATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'DeliverySlot', targetId: created._id, requestId: res.locals.requestId });
    sendOk(res, { item: created }, {}, 201);
  } catch (err) {
    if (err?.code === 11000) throw new AppError('CONFLICT', 'A conflicting slot already exists.', { retryable: false });
    throw err;
  }
}));

adminRouter.patch('/delivery-slots/:id', adminMutate, validate({ params: idParam('id'), body: slotBody }), asyncHandler(async (req, res) => {
  requireDb();
  const updated = await DeliverySlot.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Slot was not found.');
  await audit('SLOT_UPDATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'DeliverySlot', targetId: updated._id, requestId: res.locals.requestId });
  sendOk(res, { item: updated });
}));

// ---- Batches ----
adminRouter.get('/batches', admin, asyncHandler(async (req, res) => {
  requireDb();
  const filter = {};
  if (req.query.slotId) filter.slotId = req.query.slotId;
  if (req.query.state) filter.state = req.query.state;
  sendOk(res, { items: await CampusBatch.find(filter).sort({ createdAt: -1 }).limit(100).lean().exec() });
}));

adminRouter.post('/batches/:id/transition', adminMutate, validate({
  params: idParam('id'),
  body: z.object({ to: z.enum(['OPEN', 'CLOSING', 'LOCKED', 'PREPARING', 'READY', 'AT_DROP_POINT', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED']) }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { item: await transitionBatch(req.params.id, req.body.to, { actorType: 'ADMIN', actorId: String(req.auth.user._id), requestId: res.locals.requestId }) });
}));

adminRouter.post('/batches/:id/force-verify', adminMutate, validate({
  params: idParam('id'),
  body: z.object({ membershipId: objectIdString }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, await adminForceVerify(String(req.auth.user._id), req.params.id, req.body.membershipId, res.locals.requestId));
}));

// ---- Orders / payments / refunds ----
adminRouter.get('/orders', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.campusId) filter.campusId = req.query.campusId;
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    Order.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.get('/payments', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    MockPayment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    MockPayment.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.post('/payments/:id/resolve', adminMutate, validate({
  params: idParam('id'), body: z.object({ scenario: z.enum(['SUCCESS', 'FAILURE']) }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  sendOk(res, { item: await adminResolvePayment(String(req.auth.user._id), req.params.id, req.body.scenario, res.locals.requestId) });
}));

adminRouter.get('/refunds', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    MockRefund.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    MockRefund.countDocuments({}).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.post('/refunds', adminMutate, validate({
  body: z.object({ paymentId: objectIdString, amountPaise: z.number().int().min(1).max(100_000_000), reasonCode: z.enum(['ORDER_CANCELLED', 'ITEM_UNAVAILABLE', 'DUPLICATE_CHARGE_SIM', 'ADMIN_ADJUSTMENT']) }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  const key = requireIdempotencyKey(req);
  const out = await withTransaction(async (tx) => {
    const payment = await MockPayment.findById(req.body.paymentId).session(tx || null).exec();
    if (!payment) throw new AppError('PAYMENT_NOT_FOUND', 'Mock payment was not found.', { retryable: false });
    if (!['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
      throw new AppError('PAYMENT_REFUND_NOT_ALLOWED', 'Only successful payments can be refunded.', { retryable: false });
    }
    return applyRefund({
      payment, amountPaise: req.body.amountPaise, reasonCode: req.body.reasonCode,
      idempotencyKey: `admin:${key}`, actorId: String(req.auth.user._id), actorRole: 'ADMIN', requestId: res.locals.requestId,
    }, tx);
  });
  sendOk(res, { ...out, simulated: true });
}));

// ---- Coupons ----
const couponBody = z.object({
  code: z.string().trim().min(2).max(32).optional(),
  milestoneDays: z.number().int().min(0).max(3650).optional(),
  rewardType: z.enum(['BADGE', 'COUPON', 'OFFER', 'FEE_BENEFIT', 'PREMIUM']).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  subtitle: z.string().max(300).optional(),
  discountPaise: z.number().int().min(0).max(100_000_000).optional(),
  maxDiscountPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  minOrderPaise: z.number().int().min(0).max(100_000_000).optional(),
  validTo: z.string().datetime({ offset: true }).nullable().optional(),
  usageLimit: z.number().int().min(1).max(10000000).optional(),
  perUserLimit: z.number().int().min(1).max(100).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
}).strict();

adminRouter.get('/coupons', admin, asyncHandler(async (_req, res) => {
  requireDb();
  sendOk(res, { items: await Coupon.find({}).sort({ milestoneDays: 1 }).lean().exec() });
}));

adminRouter.post('/coupons', adminMutate, validate({ body: couponBody }), asyncHandler(async (req, res) => {
  requireDb();
  try {
    const created = await Coupon.create({ ...req.body, code: (req.body.code || '').toUpperCase() });
    await audit('COUPON_CREATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'Coupon', targetId: created._id, requestId: res.locals.requestId });
    sendOk(res, { item: created }, {}, 201);
  } catch (err) {
    if (err?.code === 11000) throw new AppError('CONFLICT', 'Coupon code already exists.', { retryable: false });
    throw err;
  }
}));

adminRouter.patch('/coupons/:id', adminMutate, validate({ params: idParam('id'), body: couponBody }), asyncHandler(async (req, res) => {
  requireDb();
  const patch = { ...req.body };
  if (patch.code) patch.code = patch.code.toUpperCase();
  const updated = await Coupon.findByIdAndUpdate(req.params.id, { $set: patch }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Coupon was not found.');
  await audit('COUPON_UPDATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'Coupon', targetId: updated._id, requestId: res.locals.requestId });
  sendOk(res, { item: updated });
}));

adminRouter.get('/rewards', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    RewardClaim.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    RewardClaim.countDocuments({}).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

// ---- Support ----
adminRouter.get('/support-tickets', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    SupportTicket.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean().exec(),
    SupportTicket.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.patch('/support-tickets/:id', adminMutate, validate({
  params: idParam('id'),
  body: z.object({
    status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED']).optional(),
    message: z.string().trim().min(1).max(2000).optional(),
    assignedAdminId: objectIdString.nullable().optional(),
  }).strict(),
}), asyncHandler(async (req, res) => {
  requireDb();
  const ticket = await SupportTicket.findById(req.params.id).exec();
  if (!ticket) throw new AppError('SUPPORT_TICKET_NOT_FOUND', 'Support ticket was not found.', { retryable: false });
  if (req.body.status && req.body.status !== ticket.status) {
    if (!(TICKET_TRANSITIONS[ticket.status] || []).includes(req.body.status)) {
      throw new AppError('STATE_CONFLICT', `Illegal ticket transition from ${ticket.status}.`, { retryable: false });
    }
    ticket.status = req.body.status;
    if (['RESOLVED', 'CLOSED'].includes(req.body.status)) ticket.resolvedAt = new Date();
  }
  if (req.body.message) ticket.messages.push({ authorType: 'ADMIN', authorId: req.auth.user._id, body: req.body.message });
  if (req.body.assignedAdminId !== undefined) ticket.assignedAdminId = req.body.assignedAdminId;
  await ticket.save();
  await audit('TICKET_UPDATED', { actorId: req.auth.user._id, actorRole: 'ADMIN', targetType: 'SupportTicket', targetId: ticket._id, requestId: res.locals.requestId, metadata: { status: ticket.status } });
  sendOk(res, { item: ticket });
}));

// ---- Audit + jobs ----
adminRouter.get('/audit-logs', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = {};
  if (req.query.action) filter.action = req.query.action;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    AuditLog.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.get('/jobs', admin, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const filter = {};
  if (req.query.state) filter.state = req.query.state;
  if (req.query.jobType) filter.jobType = req.query.jobType;
  const [items, total] = await Promise.all([
    ScheduledJob.find(filter).sort({ nextAttemptAt: 1 }).skip(skip).limit(limit).lean().exec(),
    ScheduledJob.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

adminRouter.post('/jobs/:id/replay', adminMutate, validate({ params: idParam('id'), body: z.object({}).strict() }), asyncHandler(async (req, res) => {
  requireDb();
  const { replayJob } = await import('./admin.service.mjs');
  sendOk(res, { item: await replayJob(String(req.auth.user._id), req.params.id, res.locals.requestId) });
}));
