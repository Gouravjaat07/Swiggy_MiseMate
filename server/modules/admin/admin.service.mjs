import { User } from '../auth/user.model.mjs';
import { Campus } from '../catalog/campus.model.mjs';
import { Restaurant } from '../catalog/restaurant.model.mjs';
import { MenuItem } from '../catalog/menuItem.model.mjs';
import { Order } from '../orders/order.model.mjs';
import { MockPayment } from '../payments/mockPayment.model.mjs';
import { MockMandate } from '../payments/mockMandate.model.mjs';
import { MockRefund } from '../payments/mockRefund.model.mjs';
import { DeliverySlot } from '../delivery/deliverySlot.model.mjs';
import { CampusBatch } from '../delivery/campusBatch.model.mjs';
import { SupportTicket } from '../support/supportTicket.model.mjs';
import { RewardClaim } from '../rewards/rewardClaim.model.mjs';
import { ScheduledJob } from '../../jobs/scheduledJob.model.mjs';
import { OutboxEvent } from '../../shared/outbox/outbox.model.mjs';
import { MockPaymentProvider } from '../payments/mockPayment.provider.mjs';
import { PickupVerification } from '../delivery/pickupVerification.model.mjs';
import { BatchMembership } from '../delivery/batchMembership.model.mjs';
import { AppError, notFound } from '../../shared/errors/AppError.mjs';
import { withTransaction } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';

export async function overview() {
  const [
    users, campuses, restaurants, menuItems, orders, paymentsByStatus, mandates,
    slots, batchesByState, tickets, claims, jobsByState, outboxPending, simulatedTotals,
  ] = await Promise.all([
    User.countDocuments({ status: 'ACTIVE' }).exec(),
    Campus.countDocuments({ status: 'ACTIVE' }).exec(),
    Restaurant.countDocuments({ status: 'ACTIVE' }).exec(),
    MenuItem.countDocuments({ availabilityStatus: 'AVAILABLE' }).exec(),
    Order.countDocuments({}).exec(),
    MockPayment.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]).exec(),
    MockMandate.countDocuments({ status: 'ACTIVE' }).exec(),
    DeliverySlot.countDocuments({ status: 'ACTIVE' }).exec(),
    CampusBatch.aggregate([{ $group: { _id: '$state', n: { $sum: 1 } } }]).exec(),
    SupportTicket.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER'] } }).exec(),
    RewardClaim.countDocuments({}).exec(),
    ScheduledJob.aggregate([{ $group: { _id: '$state', n: { $sum: 1 } } }]).exec(),
    OutboxEvent.countDocuments({ state: { $in: ['PENDING', 'PROCESSING'] } }).exec(),
    Order.aggregate([{ $match: { status: { $nin: ['CANCELLED'] } } }, { $group: { _id: null, total: { $sum: '$totalPaise' } } }]).exec(),
  ]);
  const asMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
  return {
    demo: true,
    users, campuses, restaurants, menuItems, orders,
    paymentsByStatus: asMap(paymentsByStatus), activeMandates: mandates,
    openSlots: slots, batchesByState: asMap(batchesByState),
    openTickets: tickets, rewardClaims: claims, jobsByState: asMap(jobsByState),
    outboxPending,
    simulatedOrderTotalsPaise: simulatedTotals[0]?.total || 0,
    notice: 'DEMO METRICS — simulated totals are not revenue.',
  };
}

// Admin-safe resolution of a stuck PENDING mock payment (audited).
export async function adminResolvePayment(adminId, paymentId, scenario, requestId = '') {
  return withTransaction(async (tx) => {
    const payment = await MockPayment.findById(paymentId).session(tx || null).exec();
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
      eventKey: `pay:${payment._id}:${out.status}`, userId: payment.userId,
      payload: { orderId: String(payment.orderId), paymentId: String(payment._id), amountPaise: payment.amountPaise },
    }], tx);
    await audit('PAYMENT_RESOLVED_ADMIN', { actorId: adminId, actorRole: 'ADMIN', targetType: 'MockPayment', targetId: payment._id, requestId, metadata: { status: out.status }, session: tx });
    return payment.toObject();
  });
}

// Audited operational override: consume a pickup without the code (support flow).
export async function adminForceVerify(adminId, batchId, membershipId, requestId = '') {
  return withTransaction(async (tx) => {
    const membership = await BatchMembership.findOne({ _id: membershipId, batchId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!membership) throw notFound('Active membership was not found.');
    const pv = await PickupVerification.findOneAndUpdate(
      { membershipId: membership._id, consumedAt: null, invalidatedAt: null },
      { $set: { consumedAt: new Date(), verifiedAt: new Date() } },
      { session: tx || undefined, returnDocument: 'after' },
    ).exec();
    if (!pv) throw new AppError('PICKUP_CODE_ALREADY_USED', 'No consumable pickup code exists for this membership.', { retryable: false });
    await emitOutbox([{
      aggregateType: 'PickupVerification', aggregateId: pv._id, eventType: 'PICKUP_VERIFIED',
      eventKey: `pickup:${pv._id}`, userId: membership.userId,
      payload: { batchId: String(batchId), orderId: membership.orderId ? String(membership.orderId) : null, forced: true },
    }], tx);
    await audit('PICKUP_FORCE_VERIFIED', { actorId: adminId, actorRole: 'ADMIN', targetType: 'CampusBatch', targetId: batchId, requestId, metadata: { membershipId: String(membershipId) }, session: tx });
    return { verified: true, forced: true };
  });
}

export async function replayJob(adminId, jobId, requestId = '') {
  const job = await ScheduledJob.findById(jobId).exec();
  if (!job) throw notFound('Job was not found.');
  if (!['DEAD', 'BLOCKED', 'FAILED_RETRYABLE', 'CANCELLED'].includes(job.state)) {
    throw new AppError('JOB_NOT_REPLAYABLE', `Jobs in ${job.state} cannot be replayed.`, { retryable: false });
  }
  job.state = 'SCHEDULED';
  job.attempts = 0;
  job.nextAttemptAt = new Date();
  job.leaseOwner = null;
  job.leaseToken = null;
  job.leaseUntil = null;
  job.lastErrorCode = null;
  job.lastErrorMessage = '';
  await job.save();
  await audit('JOB_REPLAYED', { actorId: adminId, actorRole: 'ADMIN', targetType: 'ScheduledJob', targetId: job._id, requestId, metadata: { jobType: job.jobType } });
  return job.toObject();
}
