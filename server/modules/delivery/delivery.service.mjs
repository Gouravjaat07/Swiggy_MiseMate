import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { DeliverySlot } from './deliverySlot.model.mjs';
import { CampusBatch } from './campusBatch.model.mjs';
import { BatchMembership } from './batchMembership.model.mjs';
import { PickupVerification } from './pickupVerification.model.mjs';
import { assertBatchTransition } from './batch.stateMachine.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { AppError, conflict, notFound, validationError } from '../../shared/errors/AppError.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { audit } from '../../shared/audit/audit.mjs';
import { config } from '../../config/env.mjs';

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ123456789'; // unambiguous, exactly 32 chars
if (CODE_ALPHABET.length !== 32) throw new Error('pickup alphabet must have 32 characters');

// Exact base32 encoding: 5 random bytes -> 8 chars, preserving all 40 bits
// with no modulo bias. crypto.randomBytes only; never Math.random().
export function generatePickupCode(bytes = 5) {
  const buf = randomBytes(bytes);
  let code = '';
  let acc = 0;
  let bits = 0;
  for (const b of buf) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      code += CODE_ALPHABET[(acc >> bits) & 31];
    }
  }
  if (bits > 0) code += CODE_ALPHABET[(acc << (5 - bits)) & 31];
  return code;
}

export function hashCode(code) {
  return createHash('sha256').update(code, 'utf8').digest('hex');
}

function safeEqualHex(a, b) {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// Interpret a wall-clock time on a service date in an IANA timezone -> UTC instant.
export function zonedInstant(serviceDate, wallTime, timeZone) {
  const guess = new Date(`${serviceDate}T${wallTime}:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(guess);
  const get = (t) => parts.find((p) => p.type === t).value;
  const asUTC = Date.UTC(Number(get('year')), Number(get('month')) - 1, Number(get('day')), Number(get('hour')) % 24, Number(get('minute')), Number(get('second')));
  const offset = asUTC - guess.getTime();
  return new Date(guess.getTime() - offset);
}

export function cutoffAt(slot) {
  return zonedInstant(slot.serviceDate, slot.cutoffTime, slot.timeZone);
}

// Slot window contract: the window must run forward and the join cutoff must
// not fall after the window ends (joins after service make no sense, and the
// batch-close worker locks batches at cutoff).
export function assertSlotTimes({ startTime, endTime, cutoffTime }) {
  if (startTime && endTime && startTime >= endTime) {
    throw validationError('Slot startTime must be before endTime.');
  }
  if (cutoffTime && endTime && cutoffTime > endTime) {
    throw validationError('Slot cutoffTime must not be after endTime.');
  }
}

// Find-or-create a (slot, restaurant) batch OUTSIDE any transaction.
// Catch-and-refind on 11000 is only safe here: inside a transaction the
// duplicate-key error aborts everything and the refind would fail.
export async function ensureBatchForSlot(slotId, restaurantId) {
  const slot = await DeliverySlot.findById(slotId).exec();
  if (!slot || slot.status !== 'ACTIVE') {
    throw new AppError('SLOT_NOT_AVAILABLE', 'This campus slot is not available.', { retryable: false });
  }
  let batch = await CampusBatch.findOne({ slotId: slot._id, restaurantId }).exec();
  if (batch) return batch;
  try {
    const docs = await CampusBatch.create([{
      slotId: slot._id, campusId: slot.campusId, restaurantId, state: 'OPEN',
      capacity: slot.maxCapacity, memberCount: 0, cutoffAt: cutoffAt(slot),
    }]);
    return docs[0];
  } catch (err) {
    if (err?.code !== 11000) throw err;
    batch = await CampusBatch.findOne({ slotId: slot._id, restaurantId }).exec();
    if (!batch) throw err;
    return batch;
  }
}

export async function listSlots(userId, query) {
  const profile = await StudentProfile.findOne({ userId }).lean().exec();
  const campusId = query.campusId || profile?.campusId;
  const filter = { status: 'ACTIVE' };
  if (campusId) filter.campusId = campusId;
  if (query.date) filter.serviceDate = query.date;
  else filter.serviceDate = { $gte: new Date().toISOString().slice(0, 10) };
  if (query.mealType) filter.mealType = query.mealType;
  const slots = await DeliverySlot.find(filter).sort({ serviceDate: 1, startTime: 1 }).lean().exec();
  // Attach live batch fill per slot (member view; no other-user data).
  const batches = await CampusBatch.find({ slotId: { $in: slots.map((s) => s._id) } })
    .select('slotId restaurantId state memberCount capacity').lean().exec();
  const bySlot = new Map();
  for (const b of batches) {
    const k = String(b.slotId);
    if (!bySlot.has(k)) bySlot.set(k, []);
    bySlot.get(k).push({ batchId: b._id, restaurantId: b.restaurantId, state: b.state, memberCount: b.memberCount, capacity: b.capacity });
  }
  return slots.map((s) => ({ ...s, id: String(s._id), batches: bySlot.get(String(s._id)) || [] }));
}

// Core join used by order creation (inside its tx) and the standalone route.
export async function joinSlotInternal({ userId, slotId, restaurantId, planId, mealSlotId, orderId, idempotencyKey, actorType = 'STUDENT', actorId = userId, requestId = '' }, tx = null) {
  const sess = tx || null;
  const slot = await DeliverySlot.findById(slotId).session(sess).exec();
  if (!slot || slot.status !== 'ACTIVE') {
    throw new AppError('SLOT_NOT_AVAILABLE', 'This campus slot is not available.', { retryable: false });
  }
  if (new Date() > cutoffAt(slot)) {
    throw new AppError('SLOT_CUTOFF_PASSED', 'The join cutoff for this slot has passed.', { retryable: false });
  }
  const profile = await StudentProfile.findOne({ userId }).session(sess).lean().exec();
  if (profile?.campusId && String(profile.campusId) !== String(slot.campusId)) {
    throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'This slot belongs to a different campus.', { retryable: false });
  }
  if ((slot.eligibleRestaurantIds || []).length > 0 && !slot.eligibleRestaurantIds.map(String).includes(String(restaurantId))) {
    throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'This restaurant is not eligible for the slot.', { retryable: false });
  }
  if (orderId) {
    const { Order } = await import('../orders/order.model.mjs');
    const order = await Order.findById(orderId).session(sess).exec();
    if (!order || String(order.userId) !== String(userId)) {
      throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'Order does not belong to this join.', { retryable: false });
    }
    if (order.serviceDate !== slot.serviceDate || order.mealType !== slot.mealType) {
      throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'The slot does not match the order meal.', { retryable: false });
    }
  }
  // Find-or-create the (slot, restaurant) batch.
  let batch = await CampusBatch.findOne({ slotId: slot._id, restaurantId }).session(sess).exec();
  if (!batch) {
    try {
      const docs = await CampusBatch.create([{
        slotId: slot._id, campusId: slot.campusId, restaurantId, state: 'OPEN',
        capacity: slot.maxCapacity, memberCount: 0, cutoffAt: cutoffAt(slot),
      }], sessionOpt(tx));
      batch = docs[0];
    } catch (err) {
      if (err?.code !== 11000) throw err;
      // Lost a batch-creation race; the transaction is aborted, so no further
      // session ops are possible here — the caller retries with a fresh one.
      throw new AppError('CONFLICT', 'Batch is being created concurrently. Retry shortly.', { retryable: true });
    }
  }
  if (!batch || batch.state !== 'OPEN') {
    throw new AppError('SLOT_JOIN_NOT_ALLOWED', `This batch is ${batch?.state || 'unavailable'} and not accepting joins.`, { retryable: false });
  }
  // Duplicate handling: same key replays, different key conflicts.
  const dupe = await BatchMembership.findOne({ batchId: batch._id, userId, mealSlotId }).session(sess).exec();
  if (dupe && dupe.status === 'ACTIVE') {
    if (dupe.idempotencyKey === idempotencyKey) {
      return { membership: dupe.toObject(), batch: batch.toObject(), rawCode: null, replayed: true };
    }
    throw new AppError('SLOT_DUPLICATE_MEMBERSHIP', 'You already joined this batch for this meal.', { retryable: false });
  }
  // Atomic capacity increment gated on OPEN + headroom.
  const gated = await CampusBatch.findOneAndUpdate(
    { _id: batch._id, state: 'OPEN', memberCount: { $lt: batch.capacity } },
    { $inc: { memberCount: 1, version: 1 } },
    { ...sessionOpt(tx), returnDocument: 'after' },
  ).exec();
  if (!gated) {
    const fresh = await CampusBatch.findById(batch._id).session(sess).lean().exec();
    if (fresh && fresh.memberCount >= fresh.capacity) {
      throw new AppError('SLOT_CAPACITY_FULL', 'This campus slot is currently full.', { retryable: false });
    }
    throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'This batch stopped accepting joins.', { retryable: false });
  }
  let membership;
  try {
    const docs = await BatchMembership.create([{
      batchId: batch._id, slotId: slot._id, campusId: slot.campusId, userId,
      planId: planId || null, mealSlotId: mealSlotId || '', orderId: orderId || null,
      status: 'ACTIVE', idempotencyKey,
    }], sessionOpt(tx));
    membership = docs[0];
  } catch (err) {
    if (err?.code !== 11000) throw err;
    throw new AppError('SLOT_DUPLICATE_MEMBERSHIP', 'You already joined this batch for this meal.', { retryable: false });
  }
  // Pickup code: random, hashed at rest, raw returned once.
  const rawCode = generatePickupCode();
  await PickupVerification.findOneAndUpdate(
    { orderId: orderId || membership._id },
    {
      $set: {
        orderId: orderId || null, batchId: batch._id, membershipId: membership._id, userId,
        codeHash: hashCode(rawCode), expiresAt: new Date(Date.now() + config.pickupCodeTtlMinutes * 60000),
        attemptCount: 0, maxAttempts: config.pickupCodeMaxAttempts,
        verifiedAt: null, consumedAt: null, invalidatedAt: null,
      },
    },
    { ...sessionOpt(tx), upsert: true, returnDocument: 'after' },
  ).exec();
  await emitOutbox([{
    aggregateType: 'BatchMembership', aggregateId: membership._id, eventType: 'CAMPUS_SLOT_JOINED',
    eventKey: `join:${membership._id}`, userId,
    payload: { batchId: String(batch._id), slotId: String(slot._id), orderId: orderId ? String(orderId) : null },
  }], tx);
  await audit('SLOT_JOINED', { actorId: userId, actorRole: actorType, targetType: 'CampusBatch', targetId: batch._id, requestId, session: tx });
  return { membership: membership.toObject(), batch: gated.toObject(), rawCode };
}

export async function leaveSlot(userId, slotId, orderId, requestId = '') {
  return withTransaction(async (tx) => {
    const membership = await BatchMembership.findOne({ slotId, userId, orderId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!membership) throw notFound('Active membership was not found.');
    const slot = await DeliverySlot.findById(slotId).session(tx || null).exec();
    if (!slot || new Date() > cutoffAt(slot)) {
      throw new AppError('SLOT_CUTOFF_PASSED', 'The leave cutoff for this slot has passed.', { retryable: false });
    }
    const batch = await CampusBatch.findById(membership.batchId).session(tx || null).exec();
    if (!batch || batch.state !== 'OPEN') {
      throw new AppError('SLOT_JOIN_NOT_ALLOWED', 'The batch is locked; leaving is no longer allowed.', { retryable: false });
    }
    membership.status = 'LEFT';
    membership.leftAt = new Date();
    await membership.save({ session: tx || undefined });
    await CampusBatch.updateOne({ _id: batch._id }, { $inc: { memberCount: -1, version: 1 } }, sessionOpt(tx)).exec();
    await PickupVerification.updateOne(
      { membershipId: membership._id, consumedAt: null },
      { $set: { invalidatedAt: new Date() } }, sessionOpt(tx),
    ).exec();
    await emitOutbox([{
      aggregateType: 'BatchMembership', aggregateId: membership._id, eventType: 'CAMPUS_SLOT_LEFT',
      eventKey: `leave:${membership._id}:${Date.now()}`, userId,
      payload: { batchId: String(batch._id), slotId: String(slot._id) },
    }], tx);
    await audit('SLOT_LEFT', { actorId: userId, actorRole: 'STUDENT', targetType: 'CampusBatch', targetId: batch._id, requestId, session: tx });
    return membership.toObject();
  });
}

export async function getBatchForMember(userId, batchId, isAdmin = false) {
  const batch = await CampusBatch.findById(batchId).lean().exec();
  if (!batch) throw notFound('Batch was not found.');
  const slot = await DeliverySlot.findById(batch.slotId).lean().exec();
  let membership = null;
  if (!isAdmin) {
    membership = await BatchMembership.find({ batchId: batch._id, userId }).lean().exec();
    if (membership.length === 0) throw notFound('Batch was not found.');
  }
  const members = isAdmin
    ? await BatchMembership.find({ batchId: batch._id }).select('userId status joinedAt orderId').lean().exec()
    : undefined;
  return { batch, slot, membership, members };
}

export async function verifyPickup(userId, batchId, orderId, code, requestId = '') {
  return withTransaction(async (tx) => {
    const membership = await BatchMembership.findOne({ batchId, userId, orderId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!membership) throw new AppError('PICKUP_CODE_INVALID', 'The pickup code is invalid.', { retryable: false });
    const pv = await PickupVerification.findOne({ membershipId: membership._id }).session(tx || null).exec();
    if (!pv || pv.invalidatedAt) throw new AppError('PICKUP_CODE_INVALID', 'The pickup code is invalid.', { retryable: false });
    if (pv.consumedAt) throw new AppError('PICKUP_CODE_ALREADY_USED', 'This pickup code was already used.', { retryable: false });
    if (pv.expiresAt < new Date()) throw new AppError('PICKUP_CODE_EXPIRED', 'The pickup code has expired.', { retryable: false });
    if (pv.attemptCount >= pv.maxAttempts) {
      throw new AppError('PICKUP_ATTEMPTS_EXCEEDED', 'Too many incorrect attempts. Request a new code.', { retryable: true });
    }
    if (!safeEqualHex(hashCode(String(code).trim().toUpperCase()), pv.codeHash)) {
      await PickupVerification.updateOne({ _id: pv._id }, { $inc: { attemptCount: 1 } }, sessionOpt(tx)).exec();
      throw new AppError('PICKUP_CODE_INVALID', 'The pickup code is invalid.', { retryable: false });
    }
    // Atomic one-time consumption: exactly one concurrent winner.
    const consumed = await PickupVerification.findOneAndUpdate(
      { _id: pv._id, consumedAt: null, invalidatedAt: null },
      { $set: { consumedAt: new Date(), verifiedAt: new Date() } },
      { ...sessionOpt(tx), returnDocument: 'after' },
    ).exec();
    if (!consumed) throw new AppError('PICKUP_CODE_ALREADY_USED', 'This pickup code was already used.', { retryable: false });
    await emitOutbox([{
      aggregateType: 'PickupVerification', aggregateId: pv._id, eventType: 'PICKUP_VERIFIED',
      eventKey: `pickup:${pv._id}`, userId,
      payload: { batchId: String(batchId), orderId: String(orderId) },
    }], tx);
    await audit('PICKUP_VERIFIED', { actorId: userId, actorRole: 'STUDENT', targetType: 'CampusBatch', targetId: batchId, requestId, session: tx });
    return { verified: true, verifiedAt: consumed.verifiedAt };
  });
}

export async function regenerateCode(userId, batchId, orderId, requestId = '') {
  return withTransaction(async (tx) => {
    const membership = await BatchMembership.findOne({ batchId, userId, orderId, status: 'ACTIVE' }).session(tx || null).exec();
    if (!membership) throw notFound('Active membership was not found.');
    // Exactly one verification doc per order (unique orderId): rotate the code
    // in place so the previous hash dies atomically with the replacement.
    const rawCode = generatePickupCode();
    await PickupVerification.findOneAndUpdate(
      { orderId },
      { $set: {
        batchId, membershipId: membership._id, userId, codeHash: hashCode(rawCode),
        expiresAt: new Date(Date.now() + config.pickupCodeTtlMinutes * 60000),
        attemptCount: 0, maxAttempts: config.pickupCodeMaxAttempts,
        verifiedAt: null, consumedAt: null, invalidatedAt: null,
      } },
      { ...sessionOpt(tx), upsert: true, returnDocument: 'after' },
    ).exec();
    await audit('PICKUP_CODE_REGENERATED', { actorId: userId, actorRole: 'STUDENT', targetType: 'CampusBatch', targetId: batchId, requestId, session: tx });
    return { rawCode };
  });
}

export async function isPickupVerified(orderId, tx = null) {
  const pv = await PickupVerification.findOne({ orderId, consumedAt: { $ne: null }, invalidatedAt: null }).session(tx || null).lean().exec();
  return !!pv;
}

export async function cancelMembershipsForOrder(orderId, tx = null) {
  const memberships = await BatchMembership.find({ orderId, status: 'ACTIVE' }).session(tx || null).exec();
  for (const m of memberships) {
    m.status = 'CANCELLED';
    // eslint-disable-next-line no-await-in-loop
    await m.save({ session: tx || undefined });
    // eslint-disable-next-line no-await-in-loop
    await CampusBatch.updateOne({ _id: m.batchId }, { $inc: { memberCount: -1, version: 1 } }, sessionOpt(tx)).exec();
    // eslint-disable-next-line no-await-in-loop
    await PickupVerification.updateOne({ membershipId: m._id, consumedAt: null }, { $set: { invalidatedAt: new Date() } }, sessionOpt(tx)).exec();
  }
  return memberships.length;
}

export async function transitionBatch(batchId, to, { actorType = 'WORKER', actorId = '', actorRef = '', requestId = '' } = {}) {
  const batch = await CampusBatch.findById(batchId).exec();
  if (!batch) throw notFound('Batch was not found.');
  assertBatchTransition(batch.state, to);
  batch.state = to;
  batch.version += 1;
  if (to === 'LOCKED') batch.lockedAt = new Date();
  await batch.save();
  await audit('BATCH_TRANSITION', { actorId: actorId || null, actorRef, actorRole: actorType, targetType: 'CampusBatch', targetId: batch._id, requestId, metadata: { to } });
  return batch.toObject();
}
