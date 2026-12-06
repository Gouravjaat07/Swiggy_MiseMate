import { PaymentMethod } from './paymentMethod.model.mjs';
import { MockMandate } from './mockMandate.model.mjs';
import { MockPayment } from './mockPayment.model.mjs';
import { MockRefund } from './mockRefund.model.mjs';
import { MockPaymentProvider } from './mockPayment.provider.mjs';
import { assertTransition, MANDATE_TRANSITIONS } from './payment.stateMachine.mjs';
import { AppError, conflict, notFound, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';
import { parsePagination } from '../../shared/utils/utils.mjs';
import { config } from '../../config/env.mjs';

function maskFor(methodType) {
  return methodType === 'DEMO_UPI' ? '••••@demo' : '••••4242';
}

export async function listMethods(userId) {
  return PaymentMethod.find({ userId, status: 'ACTIVE' }).sort({ createdAt: -1 }).lean().exec();
}

export async function createMethod(userId, { methodType, nickname }) {
  const doc = await PaymentMethod.create({ userId, methodType, nickname, maskedSuffix: maskFor(methodType), status: 'ACTIVE', simulated: true });
  return doc.toObject();
}

export async function currentMandate(userId) {
  return MockMandate.findOne({ userId, status: { $in: ['ACTIVE', 'SUSPENDED'] } })
    .populate('paymentMethodId').lean().exec();
}

export async function createMandate(userId, input, requestId = '') {
  if (input.consentConfirmed !== true) throw validationError('Explicit mandate consent is required.');
  const method = await PaymentMethod.findOne({ _id: input.paymentMethodId, userId, status: 'ACTIVE' }).exec();
  if (!method) throw notFound('Demo payment method was not found.');
  for (const k of ['dailyCapPaise', 'weeklyCapPaise', 'monthlyCapPaise', 'perOrderCapPaise']) {
    if (!Number.isSafeInteger(input[k]) || input[k] <= 0) throw validationError(`${k} must be a positive paise amount.`);
  }
  try {
    const doc = await MockMandate.create({
      userId, paymentMethodId: method._id, status: 'ACTIVE',
      dailyCapPaise: input.dailyCapPaise, weeklyCapPaise: input.weeklyCapPaise,
      monthlyCapPaise: input.monthlyCapPaise, perOrderCapPaise: input.perOrderCapPaise,
      consentVersion: input.consentVersion, consentedAt: new Date(), simulated: true,
    });
    await audit('MANDATE_CREATED', { actorId: userId, actorRole: 'STUDENT', targetType: 'MockMandate', targetId: doc._id, requestId });
    return doc.toObject();
  } catch (err) {
    if (err?.code === 11000) throw conflict('CONFLICT', 'An active or suspended mandate already exists. Revoke it first.');
    throw err;
  }
}

export async function setMandateStatus(userId, mandateId, to, reason = '', requestId = '') {
  const mandate = await MockMandate.findOne({ _id: mandateId, userId }).exec();
  if (!mandate) throw notFound('Mandate was not found.');
  assertTransition(MANDATE_TRANSITIONS, mandate.status, to);
  mandate.status = to;
  if (to === 'REVOKED') {
    mandate.revokedAt = new Date();
    mandate.revokeReason = (reason || 'USER_REVOKED').slice(0, 64);
  }
  await mandate.save();
  await audit(`MANDATE_${to}`, { actorId: userId, actorRole: 'STUDENT', targetType: 'MockMandate', targetId: mandate._id, requestId });
  return mandate.toObject();
}

// Internal: create a payment attempt for an order (called by order service inside its tx).
export async function createPaymentAttempt({ userId, orderId, mandateId, amountPaise, idempotencyKey, scenario }, tx = null) {
  const result = MockPaymentProvider.authorize({ amountPaise, scenario: scenario || config.mockPaymentScenario });
  const initial = result.status === 'PENDING' ? 'PENDING' : result.status;
  const docs = await MockPayment.create([{
    userId, orderId, mandateId: mandateId || null, provider: 'MOCK', reference: result.reference,
    status: initial === 'INITIATED' ? 'PENDING' : initial, amountPaise, currency: 'INR',
    idempotencyKey, scenario: scenario || config.mockPaymentScenario,
    settledAt: initial === 'PENDING' ? null : new Date(), failureCode: result.failureCode || '',
    simulated: true,
  }], sessionOpt(tx));
  return docs[0];
}

// Authorized demo/test simulation: resolve a PENDING attempt. Order advancement
// happens via outbox (ORDER_PAYMENT_SUCCEEDED/FAILED) in the worker.
export async function resolvePayment(userId, paymentId, scenario, requestId = '') {
  return withTransaction(async (tx) => {
    const payment = await MockPayment.findOne({ _id: paymentId, userId }).session(tx || null).exec();
    if (!payment) throw new AppError('PAYMENT_NOT_FOUND', 'Mock payment was not found.', { retryable: false });
    if (payment.status !== 'PENDING') {
      throw new AppError('PAYMENT_ALREADY_RESOLVED', `Payment is already ${payment.status}.`, { retryable: false });
    }
    const out = MockPaymentProvider.resolvePending({ scenario });
    payment.status = out.status;
    payment.settledAt = new Date();
    payment.failureCode = out.failureCode || '';
    await payment.save({ session: tx || undefined });
    await emitOutbox([{
      aggregateType: 'MockPayment', aggregateId: payment._id,
      eventType: out.status === 'SUCCEEDED' ? 'ORDER_PAYMENT_SUCCEEDED' : 'ORDER_PAYMENT_FAILED',
      eventKey: `pay:${payment._id}:${out.status}`, userId,
      payload: { orderId: String(payment.orderId), paymentId: String(payment._id), amountPaise: payment.amountPaise },
    }], tx);
    await audit('PAYMENT_SIMULATED', { actorId: userId, actorRole: 'STUDENT', targetType: 'MockPayment', targetId: payment._id, requestId, metadata: { status: out.status }, session: tx });
    return payment.toObject();
  });
}

// Shared refund core usable inside any transaction (student flow + order cancel).
export async function applyRefund({ payment, amountPaise, reasonCode, idempotencyKey, actorId, actorRole, requestId }, tx = null) {
  const sess = tx || null;
  const prior = await MockRefund.aggregate([
    { $match: { paymentId: payment._id, status: 'SUCCEEDED' } },
    { $group: { _id: null, total: { $sum: '$amountPaise' } } },
  ]).exec();
  const refunded = prior[0]?.total || 0;
  if (refunded + amountPaise > payment.amountPaise) {
    throw new AppError('PAYMENT_REFUND_LIMIT_EXCEEDED', 'Refund would exceed the paid amount.', { retryable: false });
  }
  // Replay check BEFORE writing: a 11000 caught inside a transaction aborts
  // it, so no further session ops may follow a duplicate-key error.
  const dupe = await MockRefund.findOne({ userId: payment.userId, idempotencyKey }).session(sess).exec();
  if (dupe) return { refund: dupe.toObject(), payment: payment.toObject(), replayed: true };
  const result = MockPaymentProvider.refund();
  try {
    const docs = await MockRefund.create([{
      userId: payment.userId, paymentId: payment._id, orderId: payment.orderId, refundReference: result.reference,
      amountPaise, reasonCode, status: 'SUCCEEDED', idempotencyKey, simulated: true,
    }], sessionOpt(tx));
    payment.status = (refunded + amountPaise >= payment.amountPaise) ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    await payment.save({ session: sess || undefined });
    await emitOutbox([{
      aggregateType: 'MockRefund', aggregateId: docs[0]._id, eventType: 'PAYMENT_REFUNDED',
      eventKey: `refund:${docs[0]._id}`, userId: payment.userId,
      payload: { orderId: String(payment.orderId), paymentId: String(payment._id), amountPaise },
    }], tx);
    await audit('REFUND_SIMULATED', { actorId, actorRole, targetType: 'MockRefund', targetId: docs[0]._id, requestId, metadata: { amountPaise }, session: tx });
    return { refund: docs[0].toObject(), payment: payment.toObject() };
  } catch (err) {
    // Residual race only (pre-check passed): throw immediately.
    if (err?.code === 11000) throw conflict('CONFLICT', 'Duplicate refund request.');
    throw err;
  }
}

export async function simulateRefund(userId, paymentId, { amountPaise, reasonCode, idempotencyKey }, requestId = '') {
  return withTransaction(async (tx) => {
    const payment = await MockPayment.findOne({ _id: paymentId, userId }).session(tx || null).exec();
    if (!payment) throw new AppError('PAYMENT_NOT_FOUND', 'Mock payment was not found.', { retryable: false });
    if (!['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
      throw new AppError('PAYMENT_REFUND_NOT_ALLOWED', `Only successful payments can be refunded (status ${payment.status}).`, { retryable: false });
    }
    return applyRefund({ payment, amountPaise, reasonCode, idempotencyKey, actorId: userId, actorRole: 'STUDENT', requestId }, tx);
  });
}

export async function paymentHistory(userId, query) {
  const { limit, skip, page } = parsePagination(query);
  const [items, total] = await Promise.all([
    MockPayment.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    MockPayment.countDocuments({ userId }).exec(),
  ]);
  return { items, total, page };
}
