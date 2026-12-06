import { registerOutboxHandler } from '../registry.mjs';
import { transitionOrderCas } from '../../modules/orders/order.service.mjs';
import { logger } from '../../shared/logger/logger.mjs';

// Payment outcome -> order state. Idempotent via CAS on expected current state:
// a second delivery of the same event finds no PAYMENT_PENDING order and no-ops.
registerOutboxHandler('ORDER_PAYMENT_SUCCEEDED', async (evt) => {
  const orderId = evt.payload?.orderId;
  if (!orderId) return;
  const order = await transitionOrderCas(orderId, 'PAYMENT_PENDING', 'CONFIRMED', {
    actorType: 'WORKER', eventType: 'PAYMENT_CONFIRMED',
    message: 'Mock payment succeeded; order confirmed.', nonce: evt.eventKey,
  });
  logger.info({ orderId, confirmed: !!order }, 'payment-success applied to order');
});

registerOutboxHandler('ORDER_PAYMENT_FAILED', async (evt) => {
  const orderId = evt.payload?.orderId;
  if (!orderId) return;
  await transitionOrderCas(orderId, 'PAYMENT_PENDING', 'PAYMENT_FAILED', {
    actorType: 'WORKER', eventType: 'PAYMENT_FAILED',
    message: 'Mock payment failed.', nonce: evt.eventKey,
  });
});
