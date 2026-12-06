import { registerJobHandler } from '../registry.mjs';
import { AutoOrderSettings } from '../../modules/autoOrder/autoOrderSettings.model.mjs';
import { MockMandate } from '../../modules/payments/mockMandate.model.mjs';
import { User } from '../../modules/auth/user.model.mjs';
import { MealPlan } from '../../modules/plans/plan.model.mjs';
import { MealPlanVersion } from '../../modules/plans/version.model.mjs';
import { Order } from '../../modules/orders/order.model.mjs';
import { DeliverySlot } from '../../modules/delivery/deliverySlot.model.mjs';
import { StudentProfile } from '../../modules/users/profile.model.mjs';
import { ScheduledJob } from '../scheduledJob.model.mjs';
import { createOrder } from '../../modules/orders/order.service.mjs';
import { createNotification } from '../../modules/notifications/notification.service.mjs';
import { AppError } from '../../shared/errors/AppError.mjs';
import { logger } from '../../shared/logger/logger.mjs';

function blocked(reason) {
  throw new AppError('AUTO_ORDER_JOB_BLOCKED', reason, { retryable: false });
}

// AUTO_ORDER_DUE: full pre-execution revalidation, then exactly one order.
registerJobHandler('AUTO_ORDER_DUE', async (job) => {
  const { planId, mealSlotId, approvedVersion, paymentScenario } = job.payload || {};
  const userId = job.userId;
  if (!planId || !mealSlotId || !userId) blocked('Job payload is incomplete.');

  const [settings, user] = await Promise.all([
    AutoOrderSettings.findOne({ userId }).exec(),
    User.findById(userId).exec(),
  ]);
  if (!settings?.enabled) blocked('Auto-Order is disabled.');
  if (!user || user.status !== 'ACTIVE') blocked('Account is not active.');
  const mandate = await MockMandate.findOne({ _id: settings.mandateId, userId, status: 'ACTIVE' }).exec();
  if (!mandate) blocked('Mandate is no longer active.');

  const plan = await MealPlan.findOne({ _id: planId, userId }).exec();
  if (!plan || plan.currentApprovedVersion !== approvedVersion) blocked('Plan version changed since scheduling.');
  const approved = await MealPlanVersion.findOne({ planId: plan._id, version: approvedVersion }).lean().exec();
  const meal = approved?.meals.find((m) => m.mealSlotId === mealSlotId);
  if (!meal || meal.status !== 'PLANNED' || !meal.menuItemId) blocked('Meal is no longer eligible.');

  // Idempotent: an existing order for this slot means the job already did its work.
  const existing = await Order.findOne({ userId, planId, mealSlotId }).lean().exec();
  if (existing) {
    logger.info({ job: job._id, order: existing._id }, 'auto-order already fulfilled; skipping');
    return { skipped: true, orderId: String(existing._id) };
  }

  // Delivery mode: prefer an eligible campus slot, else STANDARD demo delivery.
  const profile = await StudentProfile.findOne({ userId }).lean().exec();
  let deliveryMode = 'STANDARD';
  let deliverySlotId;
  if (profile?.campusId) {
    const slot = await DeliverySlot.findOne({
      campusId: profile.campusId, serviceDate: meal.dateLabel, mealType: meal.mealType, status: 'ACTIVE',
    }).lean().exec();
    if (slot) {
      const eligible = (slot.eligibleRestaurantIds || []).length === 0
        || slot.eligibleRestaurantIds.map(String).includes(String(meal.restaurantId));
      if (eligible) {
        deliveryMode = 'CAMPUS_SLOT';
        deliverySlotId = String(slot._id);
      }
    }
  }
  // Per-order auto cap check (mandate + budget rechecked inside createOrder).
  if (settings.perOrderCapPaise != null && meal.pricePaise > settings.perOrderCapPaise) {
    blocked('Meal price exceeds the Auto-Order per-order cap.');
  }

  const { order, payment } = await createOrder(userId, {
    planId, mealSlotId, deliveryMode, deliverySlotId,
    paymentMethodId: String(mandate.paymentMethodId),
  }, {
    idempotencyKey: `auto:${job.revision}`, actorType: 'WORKER', actorId: `worker:${job.leaseOwner}`,
    paymentScenario: paymentScenario || settings.paymentScenario || 'PENDING',
  });

  // Chain lifecycle progression for autonomous completion.
  await ScheduledJob.create({
    jobType: 'ORDER_LIFECYCLE', aggregateType: 'Order', aggregateId: String(order._id),
    revision: `lifecycle:${order._id}:0`, userId, dueAt: new Date(Date.now() + 30000),
    businessTimeZone: job.businessTimeZone, serviceDate: job.serviceDate, state: 'SCHEDULED',
    payload: { orderId: String(order._id), hops: 0 }, nextAttemptAt: new Date(Date.now() + 30000),
  });

  if (payment.status === 'FAILED') {
    await createNotification({
      userId, eventType: 'AUTO_ORDER_PAYMENT_FAILED', translationKey: 'notify.autoPaymentFailed',
      params: {}, refType: 'Order', refId: String(order._id), eventKey: `ao-fail:${order._id}`,
    });
  }
  logger.info({ job: job._id, order: order._id, payment: payment.status }, 'auto-order executed');
  return { orderId: String(order._id), payment: payment.status };
});
