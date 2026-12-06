import { registerOutboxHandler } from '../registry.mjs';
import { recordDeliveryEvent, recomputeStreak } from '../../modules/rewards/rewards.service.mjs';
import { Order } from '../../modules/orders/order.model.mjs';
import { MealPlan } from '../../modules/plans/plan.model.mjs';
import { logger } from '../../shared/logger/logger.mjs';

// ORDER_DELIVERED -> exactly one verified meal event + streak recompute.
// Unique event key makes replay safe.
registerOutboxHandler('ORDER_DELIVERED', async (evt) => {
  const { orderId } = evt.payload || {};
  if (!orderId) return;
  const order = await Order.findById(orderId).lean().exec();
  if (!order || order.status !== 'DELIVERED') return;
  const plan = await MealPlan.findById(order.planId).lean().exec();
  const { created } = await recordDeliveryEvent({
    userId: order.userId, orderId: order._id, planId: order.planId,
    mealSlotId: order.mealSlotId, serviceDate: order.serviceDate,
    timeZone: plan?.timeZone || 'Asia/Kolkata',
  });
  if (created) {
    const { streak } = await recomputeStreak(String(order.userId));
    logger.info({ orderId, current: streak.current, best: streak.best }, 'meal event recorded; streak recomputed');
  }
});
