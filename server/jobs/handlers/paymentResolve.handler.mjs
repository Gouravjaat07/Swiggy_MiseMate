import { registerJobHandler } from '../registry.mjs';
import { MockPayment } from '../../modules/payments/mockPayment.model.mjs';
import { MockPaymentProvider } from '../../modules/payments/mockPayment.provider.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { AppError } from '../../shared/errors/AppError.mjs';

// MOCK_PAYMENT_RESOLVE: settle a PENDING attempt (admin/test-driven or scheduled).
registerJobHandler('MOCK_PAYMENT_RESOLVE', async (job) => {
  const { paymentId, scenario } = job.payload || {};
  if (!paymentId || !scenario) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Resolve job is missing payload.', { retryable: false });
  const payment = await MockPayment.findById(paymentId).exec();
  if (!payment) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Payment no longer exists.', { retryable: false });
  if (payment.status !== 'PENDING') return { skipped: true, status: payment.status };
  const out = MockPaymentProvider.resolvePending({ scenario });
  payment.status = out.status;
  payment.settledAt = new Date();
  payment.failureCode = out.failureCode || '';
  await payment.save();
  await emitOutbox([{
    aggregateType: 'MockPayment', aggregateId: payment._id,
    eventType: out.status === 'SUCCEEDED' ? 'ORDER_PAYMENT_SUCCEEDED' : 'ORDER_PAYMENT_FAILED',
    eventKey: `pay:${payment._id}:${out.status}`, userId: payment.userId,
    payload: { orderId: String(payment.orderId), paymentId: String(payment._id), amountPaise: payment.amountPaise },
  }]);
  return { status: out.status };
});
