import { registerJobHandler } from '../registry.mjs';
import { reconcileOrder } from '../../modules/orders/order.service.mjs';
import { AppError } from '../../shared/errors/AppError.mjs';

// ORDER_RECONCILE: resolve SUBMISSION_UNKNOWN from persisted evidence.
registerJobHandler('ORDER_RECONCILE', async (job) => {
  const { orderId } = job.payload || {};
  if (!orderId) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Reconcile job is missing orderId.', { retryable: false });
  const order = await reconcileOrder(orderId, { actorType: 'WORKER', actorId: `worker:${job.leaseOwner}` });
  return { status: order.status };
});
