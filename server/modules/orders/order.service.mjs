import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { Order } from './order.model.mjs';
import { OrderEvent } from './orderEvent.model.mjs';
import { assertOrderTransition, ORDER_ADVANCE, TERMINAL_ORDER_STATES } from './order.stateMachine.mjs';
import { MealPlan } from '../plans/plan.model.mjs';
import { MealPlanVersion } from '../plans/version.model.mjs';
import { MenuItem } from '../catalog/menuItem.model.mjs';
import { Restaurant } from '../catalog/restaurant.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { UserBudget } from '../budget/budget.model.mjs';
import { MockMandate } from '../payments/mockMandate.model.mjs';
import { MockPayment } from '../payments/mockPayment.model.mjs';
import { createPaymentAttempt } from '../payments/payment.service.mjs';
import { joinSlotInternal, isPickupVerified, cancelMembershipsForOrder } from '../delivery/delivery.service.mjs';
import { validateCouponForOrder, consumeCouponUsage } from '../rewards/rewards.service.mjs';
import { isDietCompatible, allergenCheck, ingredientCheck } from '../plans/engine.mjs';
import { AppError, conflict, notFound, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';
import { weekRange, monthRange, zonedDateOnly, sumPaise } from '../../shared/utils/utils.mjs';
import { config } from '../../config/env.mjs';

function mockOrderRef() {
  return `MOCK-ORD-${randomBytes(6).toString('hex').toUpperCase()}`;
}

function mockGroupRef() {
  return `MOCK-GRP-${randomBytes(6).toString('hex').toUpperCase()}`;
}

// Split a group discount across child subtotals (integer paise). Floors each
// share and assigns the remainder to the first child so shares sum exactly.
export function prorateDiscount(groupDiscount, childSubs) {
  if (!(groupSubtotalIsPositive(childSubs)) || groupDiscount <= 0) return childSubs.map(() => 0);
  const total = sumPaise(childSubs);
  const shares = childSubs.map((s) => Math.floor((groupDiscount * s) / total));
  shares[0] += groupDiscount - sumPaise(shares);
  return shares;
}

function groupSubtotalIsPositive(childSubs) {
  return sumPaise(childSubs) > 0;
}

export async function appendOrderEvent(order, { to, eventType, actorType, actorId, message, metadata = {}, requestId = '' }, tx = null) {
  const from = order.status;
  assertOrderTransition(from, to);
  order.status = to;
  order.version = (order.version || 1) + 1;
  order.statusHistory.push({ status: to, at: new Date(), reason: message || '' });
  await order.save({ session: tx || undefined });
  const docs = await OrderEvent.create([{
    orderId: order._id, userId: order.userId, fromState: from, toState: to,
    actorType, actorId: String(actorId || ''), eventType,
    eventKey: `ord:${order._id}:${from}->${to}:${Date.now()}`,
    message: message || '', metadata, requestId,
  }], sessionOpt(tx));
  return docs[0];
}

// CAS transition for worker/outbox handlers (no stale-version double apply).
export async function transitionOrderCas(orderId, from, to, meta = {}) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: from },
    { $set: { status: to }, $inc: { version: 1 }, $push: { statusHistory: { status: to, at: new Date(), reason: meta.message || '' } } },
    { returnDocument: 'after' },
  ).exec();
  if (!order) return null;
  try {
    await OrderEvent.create({
      orderId: order._id, userId: order.userId, fromState: from, toState: to,
      actorType: meta.actorType || 'WORKER', actorId: meta.actorId || '', eventType: meta.eventType || 'STATE_CHANGED',
      eventKey: `ord:${order._id}:${from}->${to}:${meta.nonce || Date.now()}`,
      message: meta.message || '', metadata: meta.metadata || {}, requestId: meta.requestId || '',
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  return order;
}

async function activeSpend(userId, serviceDate, timeZone, tx) {
  // Sums of non-cancelled orders in day/week/month windows containing serviceDate.
  const anchor = new Date(`${serviceDate}T12:00:00Z`);
  const w = weekRange(anchor, timeZone);
  const [y, m] = serviceDate.split('-').map(Number);
  const mo = monthRange(y, m);
  const dayStr = (d) => d.toISOString().slice(0, 10);
  const match = (from, to) => ({ userId: new mongoose.Types.ObjectId(userId), serviceDate: { $gte: dayStr(from), $lte: dayStr(to) }, status: { $nin: ['CANCELLED', 'CANCEL_REQUESTED', 'VALIDATION_FAILED', 'PAYMENT_FAILED', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE'] } });
  const sumFor = async (filter) => {
    const r = await Order.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: '$totalPaise' } } }]).exec();
    return r[0]?.total || 0;
  };
  const [daily, weekly, monthly] = await Promise.all([
    sumFor(match(new Date(`${serviceDate}T00:00:00Z`), new Date(`${serviceDate}T00:00:00Z`))),
    sumFor(match(w.start, w.end)),
    sumFor(match(mo.start, mo.end)),
  ]);
  return { daily, weekly, monthly };
}

async function mandateSpend(userId, tx) {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const weekAgo = new Date(start.getTime() - 7 * 86400000);
  const monthAgo = new Date(start.getTime() - 30 * 86400000);
  const sumSince = async (since) => {
    const r = await MockPayment.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId), createdAt: { $gte: since }, status: { $in: ['PENDING', 'SUCCEEDED', 'PARTIALLY_REFUNDED'] } } },
      { $group: { _id: null, total: { $sum: '$amountPaise' } } },
    ]).exec();
    return r[0]?.total || 0;
  };
  const [daily, weekly, monthly] = await Promise.all([sumSince(start), sumSince(weekAgo), sumSince(monthAgo)]);
  return { daily, weekly, monthly };
}

export function toOrderDto(order) {
  const o = order.toObject ? order.toObject() : order;
  return { ...o, id: String(o._id), simulated: true, provider: 'MOCK' };
}

export async function createOrder(userId, input, { idempotencyKey, actorType = 'STUDENT', actorId = userId, requestId = '', paymentScenario = null } = {}) {
  return withTransaction(async (tx) => {
    const sess = tx || null;
    // 1-6: plan + slot eligibility.
    const plan = await MealPlan.findOne({ _id: input.planId, userId }).session(sess).exec();
    if (!plan) throw notFound('Meal plan was not found.');
    if (plan.currentApprovedVersion <= 0) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'Only approved plans can be ordered.', { retryable: false });
    }
    const approved = await MealPlanVersion.findOne({ planId: plan._id, version: plan.currentApprovedVersion }).session(sess).exec();
    if (!approved) throw new AppError('ORDER_NOT_ELIGIBLE', 'Approved plan version is missing.', { retryable: false });
    const slot = approved.meals.find((m) => m.mealSlotId === input.mealSlotId);
    if (!slot || slot.status !== 'PLANNED' || !slot.menuItemId) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'This meal is not eligible for ordering (skipped, empty or missing).', { retryable: false });
    }
    const todayLabel = zonedDateOnly(new Date(), plan.timeZone);
    if (slot.dateLabel < todayLabel) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'Past meals cannot be ordered.', { retryable: false });
    }
    // 7: duplicate logical meal (unique index is the final defense).
    const dup = await Order.findOne({ userId, planId: plan._id, mealSlotId: slot.mealSlotId }).session(sess).exec();
    if (dup) throw new AppError('ORDER_ALREADY_EXISTS', 'This planned meal already has an order.', { retryable: false });
    // 8-12: live catalog rechecks.
    const item = await MenuItem.findById(slot.menuItemId).session(sess).exec();
    if (!item || item.availabilityStatus !== 'AVAILABLE') {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The menu item is no longer available.', { retryable: false });
    }
    if (!(item.mealTypes || []).includes(slot.mealType)) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The menu item is not served for this meal.', { retryable: false });
    }
    const restaurant = await Restaurant.findById(item.restaurantId).session(sess).exec();
    if (!restaurant || restaurant.status !== 'ACTIVE') {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The restaurant is not available.', { retryable: false });
    }
    const [prefs, budget, method] = await Promise.all([
      UserPreferences.findOne({ userId }).session(sess).lean().exec(),
      UserBudget.findOne({ userId }).session(sess).lean().exec(),
      (await import('../payments/paymentMethod.model.mjs')).PaymentMethod.findOne({ _id: input.paymentMethodId, userId, status: 'ACTIVE' }).session(sess).exec(),
    ]);
    const eff = prefs || { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
    if (!isDietCompatible(eff.dietType, item)) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The item no longer matches your diet.', { retryable: false });
    }
    const ac = allergenCheck(eff.allergens, item);
    if (!ac.safe) {
      throw new AppError(ac.reason === 'ALLERGEN_UNKNOWN' ? 'ALLERGEN_DATA_UNKNOWN' : 'ORDER_NOT_ELIGIBLE',
        ac.reason === 'ALLERGEN_UNKNOWN' ? 'Allergen data is unknown for this item.' : 'The item conflicts with your declared allergens.', { retryable: false });
    }
    if (!ingredientCheck(eff.dislikedIngredients, item).ok) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The item contains an excluded ingredient.', { retryable: false });
    }
    if (!method) throw notFound('Demo payment method was not found.');
    // 13-14: price tolerance vs approved snapshot.
    const qty = input.quantity || 1;
    const tol = config.orderPriceTolerancePct;
    if (item.pricePaise > Math.round(slot.pricePaise * (100 + tol) / 100)) {
      throw new AppError('ORDER_PRICE_CHANGED', `Price moved beyond the ${tol}% tolerance. Revalidate your plan.`, { retryable: false });
    }
    // Coupon (optional).
    let discountPaise = 0;
    let coupon = null;
    const subtotal = item.pricePaise * qty;
    if (input.couponCode) {
      coupon = await validateCouponForOrder(userId, input.couponCode, subtotal, sess);
      discountPaise = coupon.discountPaise;
    }
    // Fee: campus slot fee when applicable (configured entity data, not invented).
    let feePaise = 0;
    let deliverySlotId = null;
    if (input.deliveryMode === 'CAMPUS_SLOT') {
      const { DeliverySlot } = await import('../delivery/deliverySlot.model.mjs');
      const dslot = await DeliverySlot.findById(input.deliverySlotId).session(sess).exec();
      if (!dslot || dslot.status !== 'ACTIVE') {
        throw new AppError('SLOT_NOT_AVAILABLE', 'The campus slot is not available.', { retryable: false });
      }
      if (dslot.serviceDate !== slot.dateLabel || dslot.mealType !== slot.mealType) {
        throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'The slot does not match this meal date and type.', { retryable: false });
      }
      feePaise = dslot.feePaise || 0;
      deliverySlotId = dslot._id;
    }
    const totalPaise = Math.max(0, sumPaise([subtotal, feePaise]) - discountPaise);
    // 15-18: budgets.
    if (budget?.perMealPaise != null && item.pricePaise > budget.perMealPaise) {
      throw new AppError('BUDGET_EXCEEDED', 'The item exceeds your per-meal budget.', { retryable: false });
    }
    const spend = await activeSpend(userId, slot.dateLabel, plan.timeZone, tx);
    if (budget?.dailyPaise != null && spend.daily + totalPaise > budget.dailyPaise) {
      throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your daily budget.', { retryable: false });
    }
    if (budget?.weeklyPaise != null && spend.weekly + totalPaise > budget.weeklyPaise) {
      throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your weekly budget.', { retryable: false });
    }
    if (budget?.monthlyPaise != null && spend.monthly + totalPaise > budget.monthlyPaise) {
      throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your monthly budget.', { retryable: false });
    }
    // 19: mandate caps.
    const mandate = await MockMandate.findOne({ userId, status: 'ACTIVE' }).session(sess).exec();
    if (!mandate) throw new AppError('MANDATE_NOT_ACTIVE', 'An active demo mandate is required to order.', { retryable: false });
    if (String(mandate.paymentMethodId) !== String(method._id)) {
      throw new AppError('MANDATE_NOT_ACTIVE', 'The payment method is not covered by your active mandate.', { retryable: false });
    }
    if (totalPaise > mandate.perOrderCapPaise) {
      throw new AppError('MANDATE_CAP_EXCEEDED', 'The order exceeds your per-order mandate cap.', { retryable: false });
    }
    const mspend = await mandateSpend(userId, tx);
    if (mspend.daily + totalPaise > mandate.dailyCapPaise
      || mspend.weekly + totalPaise > mandate.weeklyCapPaise
      || mspend.monthly + totalPaise > mandate.monthlyCapPaise) {
      throw new AppError('MANDATE_CAP_EXCEEDED', 'The order exceeds a mandate spending cap.', { retryable: false });
    }
    // 21-24: create order + payment + slot join atomically.
    let order;
    try {
      const docs = await Order.create([{
        userId, reference: mockOrderRef(), planId: plan._id, mealSlotId: slot.mealSlotId,
        approvedPlanVersion: plan.currentApprovedVersion, serviceDate: slot.dateLabel, mealType: slot.mealType,
        restaurantId: restaurant._id, campusId: restaurant.campusIds?.[0] || null,
        deliverySlotId, itemSnapshot: {
          menuItemId: String(item._id), name: item.name, restaurantName: restaurant.name,
          pricePaise: item.pricePaise, dietLabels: item.dietLabels,
          allergensDeclared: item.allergensDeclared, allergenKnown: item.allergenKnown,
          nutritionQuality: item.nutrition?.quality || 'UNKNOWN',
        },
        unitPricePaise: item.pricePaise, quantity: qty, feePaise, discountPaise, totalPaise,
        currency: 'INR', couponCode: coupon ? coupon.code : '', deliveryMode: input.deliveryMode,
        orderSource: actorType === 'WORKER' ? 'AUTO_ORDER' : 'MANUAL', status: 'CREATED',
        mandateId: mandate._id, provider: 'MOCK', simulated: true, idempotencyKey,
        statusHistory: [{ status: 'CREATED', at: new Date(), reason: '' }],
      }], sessionOpt(tx));
      order = docs[0];
    } catch (err) {
      if (err?.code === 11000) throw new AppError('ORDER_ALREADY_EXISTS', 'This planned meal already has an order.', { retryable: false });
      throw err;
    }
    await appendOrderEvent(order, { to: 'VALIDATING', eventType: 'VALIDATED', actorType, actorId, message: 'Eligibility checks passed.' }, tx);
    const payment = await createPaymentAttempt({
      userId, orderId: order._id, mandateId: mandate._id, amountPaise: totalPaise,
      idempotencyKey: `pay:${idempotencyKey}`, scenario: paymentScenario,
    }, tx);
    order.paymentId = payment._id;
    await order.save({ session: sess || undefined });
    await appendOrderEvent(order, { to: 'PAYMENT_PENDING', eventType: 'PAYMENT_INITIATED', actorType, actorId, message: `Mock payment ${payment.reference} initiated.` }, tx);
    if (payment.status === 'SUCCEEDED') {
      await appendOrderEvent(order, { to: 'CONFIRMED', eventType: 'PAYMENT_CONFIRMED', actorType, actorId, message: 'Mock payment succeeded.' }, tx);
      await emitOutbox([{
        aggregateType: 'MockPayment', aggregateId: payment._id, eventType: 'ORDER_PAYMENT_SUCCEEDED',
        eventKey: `pay:${payment._id}:SUCCEEDED`, userId,
        payload: { orderId: String(order._id), paymentId: String(payment._id), amountPaise: payment.amountPaise },
      }], tx);
    } else if (payment.status === 'FAILED') {
      await appendOrderEvent(order, { to: 'PAYMENT_FAILED', eventType: 'PAYMENT_FAILED', actorType, actorId, message: 'Mock payment failed.' }, tx);
      await emitOutbox([{
        aggregateType: 'MockPayment', aggregateId: payment._id, eventType: 'ORDER_PAYMENT_FAILED',
        eventKey: `pay:${payment._id}:FAILED`, userId,
        payload: { orderId: String(order._id), paymentId: String(payment._id), amountPaise: payment.amountPaise },
      }], tx);
    } else if (input.submissionMode === 'SIMULATE_TIMEOUT') {
      // Demo-only: simulate an ambiguous submit; reconciliation resolves it.
      await appendOrderEvent(order, { to: 'SUBMISSION_UNKNOWN', eventType: 'SUBMISSION_UNKNOWN', actorType, actorId, message: 'Simulated submit timeout; reconciliation queued.' }, tx);
      const { ScheduledJob } = await import('../../jobs/scheduledJob.model.mjs');
      await ScheduledJob.create([{
        jobType: 'ORDER_RECONCILE', aggregateType: 'Order', aggregateId: String(order._id),
        revision: `reconcile:${order._id}:${Date.now()}`, userId, dueAt: new Date(Date.now() + 30000),
        businessTimeZone: plan.timeZone, serviceDate: slot.dateLabel, state: 'SCHEDULED',
        payload: { orderId: String(order._id) }, nextAttemptAt: new Date(Date.now() + 30000),
      }], sessionOpt(tx));
    }
    if (coupon) await consumeCouponUsage(userId, coupon._id, order._id, tx);
    let pickupCode = null;
    if (input.deliveryMode === 'CAMPUS_SLOT') {
      const joined = await joinSlotInternal({
        userId, slotId: deliverySlotId, restaurantId: restaurant._id,
        planId: plan._id, mealSlotId: slot.mealSlotId, orderId: order._id,
        idempotencyKey: `join:${idempotencyKey}`, actorType, actorId, requestId,
      }, tx);
      order.batchId = joined.membership.batchId;
      await order.save({ session: sess || undefined });
      pickupCode = joined.rawCode;
    }
    await OrderEvent.create([{
      orderId: order._id, userId, fromState: '', toState: order.status,
      actorType, actorId: String(actorId || ''), eventType: 'ORDER_CREATED',
      eventKey: `order:${order._id}:created`, message: `Simulated order ${order.reference} created.`,
    }], sessionOpt(tx));
    await emitOutbox([{
      aggregateType: 'Order', aggregateId: order._id, eventType: 'ORDER_CREATED',
      eventKey: `order:${order._id}:created`, userId,
      payload: { orderId: String(order._id), totalPaise, status: order.status },
    }], tx);
    await audit('ORDER_CREATED', { actorId: userId, actorRole: actorType, targetType: 'Order', targetId: order._id, requestId, metadata: { totalPaise }, session: tx });
    return { order: toOrderDto(order), payment: payment.toObject(), pickupCode };
  });
}

export async function createDirectOrder(userId, input, ctx = {}) {
  return withTransaction((tx) => createDirectOrderInTx(userId, input, ctx, tx));
}

// Shared single-restaurant DIRECT core. Grouped checkout calls it once per
// restaurant group inside one transaction; the override flags keep group-level
// coupon proration and aggregate caps while per-line/per-order checks stay local.
export async function createDirectOrderInTx(userId, input, { idempotencyKey, actorType = 'STUDENT', actorId = userId, requestId = '', paymentScenario = null, orderGroupId = null, discountOverride = null, consumeCoupon = true, skipAggregateCaps = false }, tx) {
  const { StudentProfile } = await import('../users/profile.model.mjs');
  {
    const sess = tx || null;
    const profile = await StudentProfile.findOne({ userId }).session(sess).lean().exec();
    const timeZone = profile?.timeZone || 'Asia/Kolkata';
    const todayLabel = zonedDateOnly(new Date(), timeZone);
    // Load and validate every cart line against live catalog data.
    const itemIds = [...new Set(input.lines.map((l) => String(l.menuItemId)))];
    const found = await MenuItem.find({ _id: { $in: itemIds } }).session(sess).exec();
    if (found.length !== itemIds.length) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'A cart item is no longer available.', { retryable: false });
    }
    const byId = new Map(found.map((i) => [String(i._id), i]));
    const restIds = new Set(found.map((i) => String(i.restaurantId)));
    if (restIds.size !== 1) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'Direct orders support one restaurant per order.', { retryable: false });
    }
    const restaurant = await Restaurant.findById(found[0].restaurantId).session(sess).exec();
    if (!restaurant || restaurant.status !== 'ACTIVE') {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'The restaurant is not available.', { retryable: false });
    }
    const [prefs, budget, method] = await Promise.all([
      UserPreferences.findOne({ userId }).session(sess).lean().exec(),
      UserBudget.findOne({ userId }).session(sess).lean().exec(),
      (await import('../payments/paymentMethod.model.mjs')).PaymentMethod.findOne({ _id: input.paymentMethodId, userId, status: 'ACTIVE' }).session(sess).exec(),
    ]);
    const eff = prefs || { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
    for (const line of input.lines) {
      const item = byId.get(String(line.menuItemId));
      if (!item || item.availabilityStatus !== 'AVAILABLE') {
        throw new AppError('ORDER_NOT_ELIGIBLE', `"${line.menuItemId}" is no longer available.`, { retryable: false });
      }
      if (!isDietCompatible(eff.dietType, item)) {
        throw new AppError('ORDER_NOT_ELIGIBLE', `"${item.name}" no longer matches your diet.`, { retryable: false });
      }
      const ac = allergenCheck(eff.allergens, item);
      if (!ac.safe) {
        throw new AppError(ac.reason === 'ALLERGEN_UNKNOWN' ? 'ALLERGEN_DATA_UNKNOWN' : 'ORDER_NOT_ELIGIBLE',
          ac.reason === 'ALLERGEN_UNKNOWN' ? `Allergen data is unknown for "${item.name}".` : `"${item.name}" conflicts with your declared allergens.`, { retryable: false });
      }
      if (!ingredientCheck(eff.dislikedIngredients, item).ok) {
        throw new AppError('ORDER_NOT_ELIGIBLE', `"${item.name}" contains an excluded ingredient.`, { retryable: false });
      }
    }
    if (!method) throw notFound('Demo payment method was not found.');
    // Fulfillment: slot orders bind to today's matching slot; STANDARD is simulated delivery.
    let feePaise = 0;
    let deliverySlotId = null;
    let serviceDate = todayLabel;
    let mealType = 'MIXED';
    if (input.deliveryMode === 'CAMPUS_SLOT') {
      const { DeliverySlot } = await import('../delivery/deliverySlot.model.mjs');
      const dslot = await DeliverySlot.findById(input.deliverySlotId).session(sess).exec();
      if (!dslot || dslot.status !== 'ACTIVE') {
        throw new AppError('SLOT_NOT_AVAILABLE', 'The campus slot is not available.', { retryable: false });
      }
      if (dslot.serviceDate !== todayLabel) {
        throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'Direct orders can only join a campus slot for today.', { retryable: false });
      }
      const bad = input.lines.find((l) => !((byId.get(String(l.menuItemId)).mealTypes || []).includes(dslot.mealType)));
      if (bad) {
        const badItem = byId.get(String(bad.menuItemId));
        throw new AppError('SLOT_JOIN_NOT_ALLOWED', `"${badItem?.name || 'An item'}" is not served for ${dslot.mealType} slots. Switch to simulated delivery or remove it.`, { retryable: false });
      }
      feePaise = dslot.feePaise || 0;
      deliverySlotId = dslot._id;
      serviceDate = dslot.serviceDate;
      mealType = dslot.mealType;
    } else {
      const counts = new Map();
      for (const line of input.lines) {
        for (const mt of byId.get(String(line.menuItemId)).mealTypes || []) {
          counts.set(mt, (counts.get(mt) || 0) + line.quantity);
        }
      }
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      mealType = top ? top[0] : 'MIXED';
    }
    const snapshots = input.lines.map((l) => {
      const item = byId.get(String(l.menuItemId));
      return {
        menuItemId: String(item._id), name: item.name, restaurantName: restaurant.name,
        unitPricePaise: item.pricePaise, quantity: l.quantity, lineTotalPaise: item.pricePaise * l.quantity,
        dietLabels: item.dietLabels, allergensDeclared: item.allergensDeclared,
        allergenKnown: item.allergenKnown, nutritionQuality: item.nutrition?.quality || 'UNKNOWN',
      };
    });
    const subtotal = sumPaise(snapshots.map((s) => s.lineTotalPaise));
    let discountPaise = 0;
    let coupon = null;
    if (discountOverride != null) {
      discountPaise = discountOverride;
    } else if (input.couponCode) {
      coupon = await validateCouponForOrder(userId, input.couponCode, subtotal, sess);
      discountPaise = coupon.discountPaise;
    }
    const totalPaise = Math.max(0, sumPaise([subtotal, feePaise]) - discountPaise);
    if (budget?.perMealPaise != null) {
      const over = snapshots.find((s) => s.unitPricePaise > budget.perMealPaise);
      if (over) throw new AppError('BUDGET_EXCEEDED', `"${over.name}" exceeds your per-meal budget.`, { retryable: false });
    }
    if (!skipAggregateCaps) {
      const spend = await activeSpend(userId, serviceDate, timeZone, tx);
      if (budget?.dailyPaise != null && spend.daily + totalPaise > budget.dailyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your daily budget.', { retryable: false });
      }
      if (budget?.weeklyPaise != null && spend.weekly + totalPaise > budget.weeklyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your weekly budget.', { retryable: false });
      }
      if (budget?.monthlyPaise != null && spend.monthly + totalPaise > budget.monthlyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your monthly budget.', { retryable: false });
      }
    }
    const mandate = await MockMandate.findOne({ userId, status: 'ACTIVE' }).session(sess).exec();
    if (!mandate) throw new AppError('MANDATE_NOT_ACTIVE', 'An active demo mandate is required to order.', { retryable: false });
    if (String(mandate.paymentMethodId) !== String(method._id)) {
      throw new AppError('MANDATE_NOT_ACTIVE', 'The payment method is not covered by your active mandate.', { retryable: false });
    }
    if (totalPaise > mandate.perOrderCapPaise) {
      throw new AppError('MANDATE_CAP_EXCEEDED', 'The order exceeds your per-order mandate cap.', { retryable: false });
    }
    if (!skipAggregateCaps) {
      const mspend = await mandateSpend(userId, tx);
      if (mspend.daily + totalPaise > mandate.dailyCapPaise
        || mspend.weekly + totalPaise > mandate.weeklyCapPaise
        || mspend.monthly + totalPaise > mandate.monthlyCapPaise) {
        throw new AppError('MANDATE_CAP_EXCEEDED', 'The order exceeds a mandate spending cap.', { retryable: false });
      }
    }
    const first = snapshots[0];
    let order;
    try {
      const docs = await Order.create([{
        userId, reference: mockOrderRef(), orderKind: 'DIRECT', planId: null,
        mealSlotId: `direct:${idempotencyKey}`.slice(0, 120), approvedPlanVersion: 0,
        serviceDate, mealType, restaurantId: restaurant._id, campusId: restaurant.campusIds?.[0] || profile?.campusId || null,
        deliverySlotId, lines: snapshots,
        itemSnapshot: {
          menuItemId: first.menuItemId, name: snapshots.length > 1 ? `${first.name} +${snapshots.length - 1} more` : first.name,
          restaurantName: restaurant.name, pricePaise: subtotal, dietLabels: first.dietLabels,
          allergensDeclared: first.allergensDeclared, allergenKnown: snapshots.every((s) => s.allergenKnown),
          nutritionQuality: first.nutritionQuality,
        },
        unitPricePaise: subtotal, quantity: 1, feePaise, discountPaise, totalPaise,
        currency: 'INR', couponCode: coupon ? coupon.code : (discountOverride != null ? (input.couponCode || '') : ''), deliveryMode: input.deliveryMode,
        contactSnapshot: { ...input.contact },
        addressSnapshot: input.address ? { ...input.address } : null,
        orderSource: 'MANUAL', status: 'CREATED',
        mandateId: mandate._id, provider: 'MOCK', simulated: true, idempotencyKey, orderGroupId,
        statusHistory: [{ status: 'CREATED', at: new Date(), reason: '' }],
      }], sessionOpt(tx));
      order = docs[0];
    } catch (err) {
      if (err?.code === 11000) throw new AppError('ORDER_ALREADY_EXISTS', 'This order was already created.', { retryable: false });
      throw err;
    }
    await appendOrderEvent(order, { to: 'VALIDATING', eventType: 'VALIDATED', actorType, actorId, message: 'Eligibility checks passed.' }, tx);
    const payment = await createPaymentAttempt({
      userId, orderId: order._id, mandateId: mandate._id, amountPaise: totalPaise,
      idempotencyKey: `pay:${idempotencyKey}`, scenario: paymentScenario,
    }, tx);
    order.paymentId = payment._id;
    await order.save({ session: sess || undefined });
    await appendOrderEvent(order, { to: 'PAYMENT_PENDING', eventType: 'PAYMENT_INITIATED', actorType, actorId, message: `Mock payment ${payment.reference} initiated.` }, tx);
    if (payment.status === 'SUCCEEDED') {
      await appendOrderEvent(order, { to: 'CONFIRMED', eventType: 'PAYMENT_CONFIRMED', actorType, actorId, message: 'Mock payment succeeded.' }, tx);
      await emitOutbox([{
        aggregateType: 'MockPayment', aggregateId: payment._id, eventType: 'ORDER_PAYMENT_SUCCEEDED',
        eventKey: `pay:${payment._id}:SUCCEEDED`, userId,
        payload: { orderId: String(order._id), paymentId: String(payment._id), amountPaise: payment.amountPaise },
      }], tx);
    } else if (payment.status === 'FAILED') {
      await appendOrderEvent(order, { to: 'PAYMENT_FAILED', eventType: 'PAYMENT_FAILED', actorType, actorId, message: 'Mock payment failed.' }, tx);
      await emitOutbox([{
        aggregateType: 'MockPayment', aggregateId: payment._id, eventType: 'ORDER_PAYMENT_FAILED',
        eventKey: `pay:${payment._id}:FAILED`, userId,
        payload: { orderId: String(order._id), paymentId: String(payment._id), amountPaise: payment.amountPaise },
      }], tx);
    }
    if (coupon && consumeCoupon) await consumeCouponUsage(userId, coupon._id, order._id, tx);
    let pickupCode = null;
    if (input.deliveryMode === 'CAMPUS_SLOT') {
      const joined = await joinSlotInternal({
        userId, slotId: deliverySlotId, restaurantId: restaurant._id,
        planId: null, mealSlotId: order.mealSlotId, orderId: order._id,
        idempotencyKey: `join:${idempotencyKey}`, actorType, actorId, requestId,
      }, tx);
      order.batchId = joined.membership.batchId;
      await order.save({ session: sess || undefined });
      pickupCode = joined.rawCode;
    }
    await OrderEvent.create([{
      orderId: order._id, userId, fromState: '', toState: order.status,
      actorType, actorId: String(actorId || ''), eventType: 'ORDER_CREATED',
      eventKey: `order:${order._id}:created`, message: `Simulated order ${order.reference} created.`,
    }], sessionOpt(tx));
    await emitOutbox([{
      aggregateType: 'Order', aggregateId: order._id, eventType: 'ORDER_CREATED',
      eventKey: `order:${order._id}:created`, userId,
      payload: { orderId: String(order._id), totalPaise, status: order.status },
    }], tx);
    await audit('ORDER_CREATED', { actorId: userId, actorRole: actorType, targetType: 'Order', targetId: order._id, requestId, metadata: { totalPaise, orderKind: 'DIRECT', orderGroupId }, session: tx });
    return { order: toOrderDto(order), payment: payment.toObject(), pickupCode };
  }
}

// Grouped multi-restaurant checkout: one transaction, one child DIRECT order
// per restaurant (each still single-restaurant), shared group id, coupon
// validated once and prorated, aggregate caps enforced on the group total.
export async function createGroupOrder(userId, input, { idempotencyKey, actorType = 'STUDENT', actorId = userId, requestId = '', paymentScenario = null } = {}) {
  const { StudentProfile } = await import('../users/profile.model.mjs');
  return withTransaction(async (tx) => {
    const sess = tx || null;
    const orderGroupId = mockGroupRef();
    const itemIds = [...new Set(input.lines.map((l) => String(l.menuItemId)))];
    const found = await MenuItem.find({ _id: { $in: itemIds } }).session(sess).exec();
    if (found.length !== itemIds.length) {
      throw new AppError('ORDER_NOT_ELIGIBLE', 'A cart item is no longer available.', { retryable: false });
    }
    const byId = new Map(found.map((i) => [String(i._id), i]));
    const groups = new Map();
    for (const line of input.lines) {
      const item = byId.get(String(line.menuItemId));
      const key = String(item.restaurantId);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(line);
    }
    const groupList = [...groups.entries()];
    const groupSubtotal = sumPaise(input.lines.map((l) => byId.get(String(l.menuItemId)).pricePaise * l.quantity));
    const [profile, budget, method] = await Promise.all([
      StudentProfile.findOne({ userId }).session(sess).lean().exec(),
      UserBudget.findOne({ userId }).session(sess).lean().exec(),
      (await import('../payments/paymentMethod.model.mjs')).PaymentMethod.findOne({ _id: input.paymentMethodId, userId, status: 'ACTIVE' }).session(sess).exec(),
    ]);
    if (!method) throw notFound('Demo payment method was not found.');
    const timeZone = profile?.timeZone || 'Asia/Kolkata';
    let serviceDate = zonedDateOnly(new Date(), timeZone);
    let feePerChild = 0;
    if (input.deliveryMode === 'CAMPUS_SLOT') {
      const { DeliverySlot } = await import('../delivery/deliverySlot.model.mjs');
      const dslot = await DeliverySlot.findById(input.deliverySlotId).session(sess).exec();
      if (!dslot || dslot.status !== 'ACTIVE') {
        throw new AppError('SLOT_NOT_AVAILABLE', 'The campus slot is not available.', { retryable: false });
      }
      serviceDate = dslot.serviceDate;
      feePerChild = dslot.feePaise || 0;
    }
    let coupon = null;
    let groupDiscount = 0;
    if (input.couponCode) {
      coupon = await validateCouponForOrder(userId, input.couponCode, groupSubtotal, sess);
      groupDiscount = coupon.discountPaise;
    }
    const childSubs = groupList.map(([, lines]) =>
      sumPaise(lines.map((l) => byId.get(String(l.menuItemId)).pricePaise * l.quantity)));
    const shares = prorateDiscount(groupDiscount, childSubs);
    const childTotals = childSubs.map((s, i) => Math.max(0, sumPaise([s, feePerChild]) - shares[i]));
    const groupTotal = sumPaise(childTotals);
    if (budget?.dailyPaise != null || budget?.weeklyPaise != null || budget?.monthlyPaise != null) {
      const spend = await activeSpend(userId, serviceDate, timeZone, tx);
      if (budget?.dailyPaise != null && spend.daily + groupTotal > budget.dailyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your daily budget.', { retryable: false });
      }
      if (budget?.weeklyPaise != null && spend.weekly + groupTotal > budget.weeklyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your weekly budget.', { retryable: false });
      }
      if (budget?.monthlyPaise != null && spend.monthly + groupTotal > budget.monthlyPaise) {
        throw new AppError('BUDGET_EXCEEDED', 'This order exceeds your monthly budget.', { retryable: false });
      }
    }
    const mspend = await mandateSpend(userId, tx);
    const mandate = await MockMandate.findOne({ userId, status: 'ACTIVE' }).session(sess).exec();
    if (!mandate) throw new AppError('MANDATE_NOT_ACTIVE', 'An active demo mandate is required to order.', { retryable: false });
    if (mspend.daily + groupTotal > mandate.dailyCapPaise
      || mspend.weekly + groupTotal > mandate.weeklyCapPaise
      || mspend.monthly + groupTotal > mandate.monthlyCapPaise) {
      throw new AppError('MANDATE_CAP_EXCEEDED', 'The order exceeds a mandate spending cap.', { retryable: false });
    }
    const orders = [];
    const payments = [];
    const pickupCodes = {};
    for (let i = 0; i < groupList.length; i += 1) {
      const [, lines] = groupList[i];
      const childKey = `${String(idempotencyKey).slice(0, 110)}:${i}`;
      const child = await createDirectOrderInTx(userId, { ...input, lines }, {
        idempotencyKey: childKey, actorType, actorId, requestId, paymentScenario,
        orderGroupId, discountOverride: shares[i], consumeCoupon: false, skipAggregateCaps: true,
      }, tx);
      orders.push(child.order);
      payments.push(child.payment);
      if (child.pickupCode) pickupCodes[String(child.order._id || child.order.id)] = child.pickupCode;
    }
    if (coupon) await consumeCouponUsage(userId, coupon._id, orders[0]._id || orders[0].id, tx);
    return {
      group: {
        orderGroupId, reference: orderGroupId, restaurantCount: groupList.length,
        itemCount: input.lines.reduce((n, l) => n + l.quantity, 0),
        subtotalPaise: groupSubtotal, feePaise: feePerChild * groupList.length,
        discountPaise: groupDiscount, totalPaise: groupTotal,
        orders, payments, pickupCodes,
      },
    };
  });
}

export async function getOrderForUser(userId, orderId) {
  const order = await Order.findOne({ _id: orderId, userId }).exec();
  if (!order) throw notFound('Order was not found.');
  const payment = order.paymentId ? await MockPayment.findById(order.paymentId).lean().exec() : null;
  const restaurant = order.restaurantId ? await Restaurant.findById(order.restaurantId).lean().exec() : null;
  let pickup = null;
  if (order.batchId) {
    const { CampusBatch } = await import('../delivery/campusBatch.model.mjs');
    const { DeliverySlot } = await import('../delivery/deliverySlot.model.mjs');
    const { PickupPoint } = await import('../catalog/pickupPoint.model.mjs');
    const batch = await CampusBatch.findById(order.batchId).lean().exec();
    const slot = batch ? await DeliverySlot.findById(batch.slotId).lean().exec() : null;
    pickup = slot?.pickupPointId ? await PickupPoint.findById(slot.pickupPointId).lean().exec() : null;
  }
  let campus = null;
  const campusId = restaurant?.campusIds?.[0];
  if (campusId) {
    const { Campus } = await import('../catalog/campus.model.mjs');
    campus = await Campus.findById(campusId).lean().exec();
  }
  return {
    ...toOrderDto(order), payment,
    restaurantLocation: restaurant?.location || null,
    restaurantDisplayName: restaurant?.name || order.itemSnapshot?.restaurantName || '',
    pickupLocation: pickup?.location || null,
    pickupName: pickup?.name || '',
    campusLocation: campus?.location || null,
  };
}

export async function listOrders(userId, query) {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const filter = { userId: new mongoose.Types.ObjectId(userId) };
  if (query.status) filter.status = query.status;
  if (query.groupId) filter.orderGroupId = query.groupId;
  if (query.cursor) filter._id = { $lt: new mongoose.Types.ObjectId(query.cursor) };
  const items = await Order.find(filter).sort({ _id: -1 }).limit(limit + 1).lean().exec();
  const hasMore = items.length > limit;
  const page = items.slice(0, limit);
  return {
    items: page.map((o) => ({ ...o, id: String(o._id), simulated: true, provider: 'MOCK' })),
    nextCursor: hasMore ? String(page[page.length - 1]._id) : null,
  };
}

export async function getTimeline(userId, orderId) {
  const order = await Order.findOne({ _id: orderId, userId }).exec();
  if (!order) throw notFound('Order was not found.');
  const events = await OrderEvent.find({ orderId: order._id }).sort({ createdAt: 1 }).lean().exec();
  return { order: toOrderDto(order), events };
}

// Single demo step forward. PICKED_UP requires verified pickup for slot orders.
export async function advanceOrder(userId, orderId, { actorType = 'STUDENT', actorId = userId, requestId = '' } = {}) {
  return withTransaction(async (tx) => {
    const order = await Order.findOne({ _id: orderId, userId }).session(tx || null).exec();
    if (!order) throw notFound('Order was not found.');
    const next = ORDER_ADVANCE[order.status];
    if (!next) {
      throw new AppError('ORDER_STATE_CONFLICT', `Order in ${order.status} cannot advance.`, { retryable: false });
    }
    if (next === 'PICKED_UP' && order.deliveryMode === 'CAMPUS_SLOT') {
      const ok = await isPickupVerified(order._id, tx);
      if (!ok) {
        throw new AppError('ORDER_STATE_CONFLICT', 'Pickup must be verified before this order can advance.', { retryable: false });
      }
    }
    if (next === 'PICKED_UP' && order.deliveryMode === 'STANDARD') {
      // Standard demo orders skip the counter handoff.
      await appendOrderEvent(order, { to: 'PICKED_UP', eventType: 'STATE_CHANGED', actorType, actorId, message: 'Simulated handoff.' }, tx);
      await appendOrderEvent(order, { to: 'DELIVERED', eventType: 'ORDER_DELIVERED', actorType, actorId, message: 'Simulated delivery completed.' }, tx);
    } else {
      await appendOrderEvent(order, { to: next, eventType: next === 'DELIVERED' ? 'ORDER_DELIVERED' : 'STATE_CHANGED', actorType, actorId, message: '' }, tx);
    }
    if (order.status === 'DELIVERED') {
      await emitOutbox([{
        aggregateType: 'Order', aggregateId: order._id, eventType: 'ORDER_DELIVERED',
        eventKey: `order:${order._id}:delivered`, userId,
        payload: { orderId: String(order._id), planId: String(order.planId), mealSlotId: order.mealSlotId, serviceDate: order.serviceDate },
      }], tx);
    }
    const fresh = await Order.findById(order._id).session(tx || null).exec();
    return toOrderDto(fresh);
  });
}

export async function cancelOrder(userId, orderId, { idempotencyKey, actorType = 'STUDENT', actorId = userId, requestId = '' } = {}) {
  return withTransaction(async (tx) => {
    const order = await Order.findOne({ _id: orderId, userId }).session(tx || null).exec();
    if (!order) throw notFound('Order was not found.');
    if (!['CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CONFIRMED'].includes(order.status)) {
      throw new AppError('ORDER_CANCEL_NOT_ALLOWED', `Orders in ${order.status} cannot be cancelled.`, { retryable: false });
    }
    if (['CONFIRMED'].includes(order.status)) {
      await appendOrderEvent(order, { to: 'CANCEL_REQUESTED', eventType: 'CANCEL_REQUESTED', actorType, actorId, message: '' }, tx);
    }
    await appendOrderEvent(order, { to: 'CANCELLED', eventType: 'ORDER_CANCELLED', actorType, actorId, message: 'Order cancelled.' }, tx);
    // Cancel linked payment / refund succeeded amount (inline to stay in one tx).
    let refund = null;
    if (order.paymentId) {
      const payment = await MockPayment.findById(order.paymentId).session(tx || null).exec();
      if (payment && payment.status === 'PENDING') {
        payment.status = 'CANCELLED';
        await payment.save({ session: tx || undefined });
      } else if (payment && ['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
        const { applyRefund } = await import('../payments/payment.service.mjs');
        const out = await applyRefund({
          payment, amountPaise: payment.amountPaise, reasonCode: 'ORDER_CANCELLED',
          idempotencyKey: `refund:${idempotencyKey}`, actorId: userId, actorRole: actorType, requestId,
        }, tx);
        refund = out.refund;
      }
    }
    await cancelMembershipsForOrder(order._id, tx);
    await emitOutbox([{
      aggregateType: 'Order', aggregateId: order._id, eventType: 'ORDER_CANCELLED',
      eventKey: `order:${order._id}:cancelled`, userId,
      payload: { orderId: String(order._id) },
    }], tx);
    await audit('ORDER_CANCELLED', { actorId: userId, actorRole: actorType, targetType: 'Order', targetId: order._id, requestId, session: tx });
    const fresh = await Order.findById(order._id).session(tx || null).exec();
    return { order: toOrderDto(fresh), refund };
  });
}

// Reconcile SUBMISSION_UNKNOWN using persisted evidence only. Never invents success.
export async function reconcileOrder(orderId, { actorType = 'WORKER', actorId = '', requestId = '' } = {}) {
  return withTransaction(async (tx) => {
    const order = await Order.findById(orderId).session(tx || null).exec();
    if (!order) throw notFound('Order was not found.');
    if (order.status !== 'SUBMISSION_UNKNOWN') return toOrderDto(order);
    const payment = order.paymentId ? await MockPayment.findById(order.paymentId).session(tx || null).exec() : null;
    if (payment && payment.status === 'SUCCEEDED') {
      await appendOrderEvent(order, { to: 'CONFIRMED', eventType: 'RECONCILED', actorType, actorId, message: 'Reconciled: payment evidence shows success.' }, tx);
    } else if (payment && payment.status === 'FAILED') {
      await appendOrderEvent(order, { to: 'PAYMENT_FAILED', eventType: 'RECONCILED', actorType, actorId, message: 'Reconciled: payment evidence shows failure.' }, tx);
    }
    // PENDING evidence (or none) leaves the order uncertain for later/admin review.
    const fresh = await Order.findById(order._id).session(tx || null).exec();
    return toOrderDto(fresh);
  });
}

export function isTerminal(status) {
  return TERMINAL_ORDER_STATES.includes(status);
}
