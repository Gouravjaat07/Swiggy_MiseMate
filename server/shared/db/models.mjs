// Single registry of all Mongoose models, shared by index setup and tests.
import { User } from '../../modules/auth/user.model.mjs';
import { Session } from '../../modules/auth/session.model.mjs';
import { StudentProfile } from '../../modules/users/profile.model.mjs';
import { UserPreferences } from '../../modules/users/preferences.model.mjs';
import { Consent } from '../../modules/users/consent.model.mjs';
import { Campus } from '../../modules/catalog/campus.model.mjs';
import { PickupPoint } from '../../modules/catalog/pickupPoint.model.mjs';
import { Restaurant } from '../../modules/catalog/restaurant.model.mjs';
import { MenuItem } from '../../modules/catalog/menuItem.model.mjs';
import { MealPlan } from '../../modules/plans/plan.model.mjs';
import { MealPlanVersion } from '../../modules/plans/version.model.mjs';
import { PlannedMeal } from '../../modules/plans/plannedMeal.model.mjs';
import { UserBudget } from '../../modules/budget/budget.model.mjs';
import { NutritionRecord } from '../../modules/nutrition/mealLog.model.mjs';
import { NutritionRecommendation } from '../../modules/nutrition/recommendation.model.mjs';
import { LanguagePack } from '../../modules/i18n/languagePack.model.mjs';
import { PaymentMethod } from '../../modules/payments/paymentMethod.model.mjs';
import { MockMandate } from '../../modules/payments/mockMandate.model.mjs';
import { MockPayment } from '../../modules/payments/mockPayment.model.mjs';
import { MockRefund } from '../../modules/payments/mockRefund.model.mjs';
import { Order } from '../../modules/orders/order.model.mjs';
import { OrderEvent } from '../../modules/orders/orderEvent.model.mjs';
import { DeliverySlot } from '../../modules/delivery/deliverySlot.model.mjs';
import { CampusBatch } from '../../modules/delivery/campusBatch.model.mjs';
import { BatchMembership } from '../../modules/delivery/batchMembership.model.mjs';
import { PickupVerification } from '../../modules/delivery/pickupVerification.model.mjs';
import { AutoOrderSettings } from '../../modules/autoOrder/autoOrderSettings.model.mjs';
import { MealEvent } from '../../modules/rewards/mealEvent.model.mjs';
import { Streak } from '../../modules/rewards/streak.model.mjs';
import { StreakPause } from '../../modules/rewards/streakPause.model.mjs';
import { Coupon } from '../../modules/rewards/coupon.model.mjs';
import { RewardClaim } from '../../modules/rewards/rewardClaim.model.mjs';
import { Notification } from '../../modules/notifications/notification.model.mjs';
import { SupportTicket } from '../../modules/support/supportTicket.model.mjs';
import { Cart } from '../../modules/cart/cart.model.mjs';
import { AuditLog } from '../audit/audit.mjs';
import { IdempotencyKey } from '../idempotency/keys.model.mjs';
import { OutboxEvent } from '../outbox/outbox.model.mjs';
import { ScheduledJob } from '../../jobs/scheduledJob.model.mjs';

export const allModels = [
  User, Session, StudentProfile, UserPreferences, Consent, Campus, PickupPoint,
  Restaurant, MenuItem, MealPlan, MealPlanVersion, PlannedMeal, UserBudget,
  NutritionRecord, NutritionRecommendation, LanguagePack,
  PaymentMethod, MockMandate, MockPayment, MockRefund, Order, OrderEvent,
  DeliverySlot, CampusBatch, BatchMembership, PickupVerification, AutoOrderSettings,
  MealEvent, Streak, StreakPause, Coupon, RewardClaim, Notification, SupportTicket,
  AuditLog, IdempotencyKey, OutboxEvent, ScheduledJob, Cart,
];

export async function createAllIndexes() {
  for (const model of allModels) {
    // eslint-disable-next-line no-await-in-loop
    await model.createIndexes();
  }
}
