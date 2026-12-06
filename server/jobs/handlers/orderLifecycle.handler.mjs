import { registerJobHandler } from '../registry.mjs';
import { Order } from '../../modules/orders/order.model.mjs';
import { ORDER_ADVANCE } from '../../modules/orders/order.stateMachine.mjs';
import { advanceOrder } from '../../modules/orders/order.service.mjs';
import { ScheduledJob } from '../scheduledJob.model.mjs';
import { AppError } from '../../shared/errors/AppError.mjs';

const MAX_HOPS = 48;

// ORDER_LIFECYCLE: advance one legal step, then chain the next link.
registerJobHandler('ORDER_LIFECYCLE', async (job) => {
  const { orderId, hops = 0 } = job.payload || {};
  if (!orderId) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Lifecycle job is missing orderId.', { retryable: false });
  const order = await Order.findById(orderId).exec();
  if (!order) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Order no longer exists.', { retryable: false });

  const terminal = ['DELIVERED', 'CANCELLED', 'VALIDATION_FAILED', 'PAYMENT_FAILED', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE'];
  if (terminal.includes(order.status)) return { done: true, status: order.status };

  // Wait for payment resolution / pickup verification via chained links.
  if (['PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CREATED', 'VALIDATING'].includes(order.status)) {
    await chain(job, order, hops, 60000);
    return { waiting: order.status };
  }
  if (order.status === 'READY' && order.deliveryMode === 'CAMPUS_SLOT') {
    const { isPickupVerified } = await import('../../modules/delivery/delivery.service.mjs');
    if (!(await isPickupVerified(order._id))) {
      if (hops >= MAX_HOPS) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Pickup window passed without verification.', { retryable: false });
      await chain(job, order, hops, 120000);
      return { waiting: 'pickup' };
    }
  }
  if (!ORDER_ADVANCE[order.status]) return { done: true, status: order.status };
  const advanced = await advanceOrder(String(order.userId), String(order._id), { actorType: 'WORKER', actorId: `worker:${job.leaseOwner}` });
  if (!terminal.includes(advanced.status)) {
    await chain(job, order, hops, 30000);
  }
  return { status: advanced.status };
});

async function chain(job, order, hops, delayMs) {
  const nextHops = hops + 1;
  try {
    await ScheduledJob.create({
      jobType: 'ORDER_LIFECYCLE', aggregateType: 'Order', aggregateId: String(order._id),
      revision: `lifecycle:${order._id}:${nextHops}`, userId: order.userId,
      dueAt: new Date(Date.now() + delayMs), businessTimeZone: job.businessTimeZone,
      serviceDate: job.serviceDate, state: 'SCHEDULED',
      payload: { orderId: String(order._id), hops: nextHops },
      nextAttemptAt: new Date(Date.now() + delayMs),
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
}
