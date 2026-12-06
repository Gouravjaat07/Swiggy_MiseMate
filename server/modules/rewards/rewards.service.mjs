import { MealEvent } from './mealEvent.model.mjs';
import { Streak } from './streak.model.mjs';
import { StreakPause } from './streakPause.model.mjs';
import { Coupon } from './coupon.model.mjs';
import { RewardClaim } from './rewardClaim.model.mjs';
import { computeStreak } from './streak.engine.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { AppError, conflict, notFound, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';
import { zonedDateOnly } from '../../shared/utils/utils.mjs';

// Server-side only: record a verified delivery event (from ORDER_DELIVERED outbox).
export async function recordDeliveryEvent({ userId, orderId, planId, mealSlotId, serviceDate, timeZone }, tx = null) {
  try {
    const docs = await MealEvent.create([{
      userId, plannedMealId: planId && mealSlotId ? `${planId}:${mealSlotId}` : `direct:${orderId}`, orderId,
      eventType: 'SIMULATED_ORDER_DELIVERED', serviceDate, timeZone,
      evidence: 'VERIFIED_SIMULATED_DELIVERY', eventKey: `delivered:${orderId}`,
    }], sessionOpt(tx));
    return { created: true, event: docs[0] };
  } catch (err) {
    if (err?.code === 11000) return { created: false, event: null }; // idempotent replay
    throw err;
  }
}

export async function recordSelfReport(userId, { serviceDate, timeZone }, tx = null) {
  const today = zonedDateOnly(new Date(), timeZone);
  if (serviceDate > today) throw validationError('Cannot self-report a future meal.');
  if (serviceDate < addDays(today, -7)) throw validationError('Self-reports are limited to the last 7 days.');
  try {
    const docs = await MealEvent.create([{
      userId, eventType: 'MESS_MEAL_SELF_REPORTED', serviceDate, timeZone,
      evidence: 'SELF_REPORTED', eventKey: `self:${userId}:${serviceDate}`,
    }], sessionOpt(tx));
    return docs[0];
  } catch (err) {
    if (err?.code === 11000) throw conflict('CONFLICT', 'This day is already reported.');
    throw err;
  }
}

function addDays(label, n) {
  const d = new Date(`${label}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function recomputeStreak(userId, tx = null) {
  const sess = tx || null;
  const profile = await StudentProfile.findOne({ userId }).session(sess).lean().exec();
  const timeZone = profile?.timeZone || 'Asia/Kolkata';
  const today = zonedDateOnly(new Date(), timeZone);
  const [events, pauses] = await Promise.all([
    MealEvent.find({ userId }).session(sess).select('eventType serviceDate').lean().exec(),
    StreakPause.find({ userId }).session(sess).select('serviceDate status').lean().exec(),
  ]);
  const { current, best, lastServiceDate } = computeStreak({ events, pauses, today });
  const streak = await Streak.findOneAndUpdate(
    { userId },
    { $set: { current, best, lastServiceDate, computedAt: new Date() }, $inc: { version: 1 } },
    { ...sessionOpt(tx), upsert: true, returnDocument: 'after' },
  ).exec();
  return { streak: streak.toObject(), today, timeZone };
}

export async function getStreakView(userId) {
  const { streak, today, timeZone } = await recomputeStreak(userId);
  const from = addDays(today, -34);
  const [events, pauses] = await Promise.all([
    MealEvent.find({ userId, serviceDate: { $gte: from } }).sort({ serviceDate: 1 }).lean().exec(),
    StreakPause.find({ userId, serviceDate: { $gte: from } }).sort({ serviceDate: 1 }).lean().exec(),
  ]);
  return { streak, today, timeZone, events, pauses };
}

export async function createPause(userId, { serviceDate, reason }, requestId = '') {
  const profile = await StudentProfile.findOne({ userId }).lean().exec();
  const timeZone = profile?.timeZone || 'Asia/Kolkata';
  const today = zonedDateOnly(new Date(), timeZone);
  if (serviceDate < today) throw validationError('Pauses cannot be backdated.');
  if (serviceDate > addDays(today, 30)) throw validationError('Pauses are limited to 30 days ahead.');
  const month = serviceDate.slice(0, 7);
  const count = await StreakPause.countDocuments({ userId, serviceDate: { $gte: `${month}-01`, $lt: `${month}-32` }, status: 'ACTIVE' }).exec();
  if (count >= 5) throw new AppError('STREAK_PAUSE_LIMIT_EXCEEDED', 'Pause limit reached for this month (5).', { retryable: false });
  try {
    const pause = await StreakPause.create({ userId, serviceDate, reason, status: 'ACTIVE' });
    await recomputeStreak(userId);
    await audit('STREAK_PAUSE_CREATED', { actorId: userId, actorRole: 'STUDENT', targetType: 'StreakPause', targetId: pause._id, requestId });
    return pause.toObject();
  } catch (err) {
    if (err?.code === 11000) throw conflict('CONFLICT', 'This day is already paused.');
    throw err;
  }
}

// ---- Coupons & claims (also used by order creation) ----
export async function validateCouponForOrder(userId, code, subtotalPaise, session = null) {
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase(), status: 'ACTIVE' }).session(session).exec();
  if (!coupon) throw validationError('Coupon code is invalid.');
  const now = new Date();
  if ((coupon.validFrom && coupon.validFrom > now) || (coupon.validTo && coupon.validTo < now)) {
    throw new AppError('COUPON_EXPIRED', 'This coupon is expired or not yet valid.', { retryable: false });
  }
  if (subtotalPaise < (coupon.minOrderPaise || 0)) {
    throw validationError(`This coupon needs a minimum order of ₹${(coupon.minOrderPaise / 100).toFixed(0)}.`);
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('COUPON_USAGE_LIMIT_EXCEEDED', 'This coupon is fully redeemed.', { retryable: false });
  }
  const mine = await RewardClaim.countDocuments({ userId, couponId: coupon._id }).session(session).exec();
  if (mine >= coupon.perUserLimit) {
    throw new AppError('COUPON_USAGE_LIMIT_EXCEEDED', 'You have already used this coupon.', { retryable: false });
  }
  const discountPaise = Math.min(coupon.discountPaise || 0, coupon.maxDiscountPaise ?? coupon.discountPaise ?? 0, subtotalPaise);
  return { _id: coupon._id, code: coupon.code, discountPaise };
}

export async function consumeCouponUsage(userId, couponId, orderId, tx = null) {
  const coupon = await Coupon.findOneAndUpdate(
    { _id: couponId, $expr: { $lt: ['$usedCount', '$usageLimit'] } },
    { $inc: { usedCount: 1 } },
    { ...sessionOpt(tx), returnDocument: 'after' },
  ).exec();
  if (!coupon) {
    throw new AppError('COUPON_USAGE_LIMIT_EXCEEDED', 'This coupon is fully redeemed.', { retryable: false });
  }
  await RewardClaim.create([{
    userId, couponId, claimState: 'REDEEMED', orderId, orderRef: String(orderId),
  }], sessionOpt(tx));
}

export async function listRewards(userId) {
  const { streak } = await recomputeStreak(userId);
  const coupons = await Coupon.find({ status: 'ACTIVE' }).sort({ milestoneDays: 1 }).lean().exec();
  const claims = await RewardClaim.find({ userId }).lean().exec();
  const claimedByCoupon = new Map(claims.map((c) => [String(c.couponId), c]));
  const now = new Date();
  return {
    streak,
    items: coupons.map((c) => {
      const eligible = streak.best >= (c.milestoneDays || 0)
        && (!c.validTo || c.validTo >= now) && c.usedCount < c.usageLimit
        && !claimedByCoupon.has(String(c._id));
      return {
        id: String(c._id), code: c.code, title: c.title, subtitle: c.subtitle,
        milestoneDays: c.milestoneDays, rewardType: c.rewardType,
        discountPaise: c.discountPaise, minOrderPaise: c.minOrderPaise,
        validTo: c.validTo, eligible, claimed: claimedByCoupon.get(String(c._id)) || null,
      };
    }),
  };
}

export async function claimReward(userId, couponId, idempotencyKey, requestId = '') {
  return withTransaction(async (tx) => {
    const coupon = await Coupon.findOne({ _id: couponId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!coupon) throw notFound('Reward was not found.');
    const now = new Date();
    if ((coupon.validFrom && coupon.validFrom > now) || (coupon.validTo && coupon.validTo < now)) {
      throw new AppError('COUPON_EXPIRED', 'This reward is expired.', { retryable: false });
    }
    const { streak } = await recomputeStreak(userId, tx);
    if (streak.best < (coupon.milestoneDays || 0)) {
      throw new AppError('REWARD_NOT_ELIGIBLE', `Reach a ${coupon.milestoneDays}-day streak to claim this reward.`, { retryable: false });
    }
    // Duplicate/replay check BEFORE any write: a 11000 caught inside a
    // transaction aborts it, so the unique index stays purely as a race backstop.
    const dupe = await RewardClaim.findOne({ userId, couponId: coupon._id, orderRef: '' }).session(tx || null).exec();
    if (dupe) {
      if (dupe.idempotencyKey === idempotencyKey) return { ...dupe.toObject(), replayed: true };
      throw new AppError('REWARD_ALREADY_CLAIMED', 'You already claimed this reward.', { retryable: false });
    }
    const gated = await Coupon.findOneAndUpdate(
      { _id: coupon._id, usedCount: { $lt: coupon.usageLimit } },
      { $inc: { usedCount: 1 } },
      { ...sessionOpt(tx), returnDocument: 'after' },
    ).exec();
    if (!gated) throw new AppError('COUPON_USAGE_LIMIT_EXCEEDED', 'This reward is fully claimed.', { retryable: false });
    try {
      const docs = await RewardClaim.create([{
        userId, couponId: coupon._id, milestoneDays: coupon.milestoneDays,
        claimState: 'CLAIMED', orderRef: '', idempotencyKey,
        expiresAt: coupon.validTo,
      }], sessionOpt(tx));
      await emitOutbox([{
        aggregateType: 'RewardClaim', aggregateId: docs[0]._id, eventType: 'REWARD_CLAIMED',
        eventKey: `claim:${docs[0]._id}`, userId, payload: { couponId: String(coupon._id), code: coupon.code },
      }], tx);
      await audit('REWARD_CLAIMED', { actorId: userId, actorRole: 'STUDENT', targetType: 'RewardClaim', targetId: docs[0]._id, requestId, session: tx });
      return docs[0].toObject();
    } catch (err) {
      // Residual race only (pre-check passed): throw immediately, no further
      // ops may run on this transaction.
      if (err?.code === 11000) throw new AppError('REWARD_ALREADY_CLAIMED', 'You already claimed this reward.', { retryable: false });
      throw err;
    }
  });
}
