import { registerOutboxHandler } from '../registry.mjs';
import { createNotification } from '../../modules/notifications/notification.service.mjs';
import { BatchMembership } from '../../modules/delivery/batchMembership.model.mjs';

// Outbox event -> in-app notification (translation key + params, never raw PII).
const MAPPING = {
  ORDER_CREATED: (e) => ({ key: 'notify.orderCreated', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  ORDER_PAYMENT_SUCCEEDED: (e) => ({ key: 'notify.paymentSucceeded', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  ORDER_PAYMENT_FAILED: (e) => ({ key: 'notify.paymentFailed', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  ORDER_DELIVERED: (e) => ({ key: 'notify.orderDelivered', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  ORDER_CANCELLED: (e) => ({ key: 'notify.orderCancelled', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  PAYMENT_REFUNDED: (e) => ({ key: 'notify.refundRecorded', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  CAMPUS_SLOT_JOINED: (e) => ({ key: 'notify.slotJoined', params: {}, refType: 'Batch', refId: e.payload?.batchId || '' }),
  CAMPUS_SLOT_LEFT: (e) => ({ key: 'notify.slotLeft', params: {}, refType: 'Batch', refId: e.payload?.batchId || '' }),
  PICKUP_VERIFIED: (e) => ({ key: 'notify.pickupVerified', params: {}, refType: 'Order', refId: e.payload?.orderId || '' }),
  REWARD_CLAIMED: (e) => ({ key: 'notify.rewardClaimed', params: { code: e.payload?.code || '' }, refType: 'Reward', refId: e.payload?.couponId || '' }),
  SUPPORT_TICKET_UPDATED: (e) => ({ key: 'notify.ticketUpdated', params: {}, refType: 'Ticket', refId: e.payload?.ticketId || '' }),
  AUTO_ORDER_DISABLED: (e) => ({ key: 'notify.autoOrderOff', params: {}, refType: '', refId: '' }),
};

for (const [eventType, map] of Object.entries(MAPPING)) {
  registerOutboxHandler(eventType, async (evt) => {
    if (!evt.userId) return;
    const m = map(evt);
    await createNotification({
      userId: evt.userId, eventType, translationKey: m.key, params: m.params,
      refType: m.refType, refId: m.refId, eventKey: `notif:${evt.eventKey}`,
    });
  });
}

// BATCH_LOCKED fans out to every active member (no userId on the event itself).
registerOutboxHandler('BATCH_LOCKED', async (evt) => {
  const batchId = evt.payload?.batchId;
  if (!batchId) return;
  const members = await BatchMembership.find({ batchId, status: 'ACTIVE' }).select('userId').lean().exec();
  for (const m of members) {
    // eslint-disable-next-line no-await-in-loop
    await createNotification({
      userId: m.userId, eventType: 'BATCH_LOCKED', translationKey: 'notify.batchLocked',
      params: {}, refType: 'Batch', refId: String(batchId), eventKey: `notif:batch:${batchId}:${m.userId}`,
    });
  }
});
