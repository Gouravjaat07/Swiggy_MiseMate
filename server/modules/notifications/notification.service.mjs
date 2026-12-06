import { Notification } from './notification.model.mjs';
import { notFound } from '../../shared/errors/AppError.mjs';
import { parsePagination } from '../../shared/utils/utils.mjs';

// Idempotent create: same (user, eventKey) collapses to one notification.
export async function createNotification({ userId, eventType, translationKey, params = {}, refType = '', refId = '', eventKey }, tx = null) {
  try {
    const docs = await Notification.create([{
      userId, eventType, translationKey, params, refType, refId, eventKey,
    }], tx ? { session: tx } : {});
    return docs[0];
  } catch (err) {
    if (err?.code === 11000) return null;
    throw err;
  }
}

export async function listNotifications(userId, query) {
  const { limit, skip, page } = parsePagination(query);
  const filter = { userId };
  if (query.unread === 'true') filter.readAt = null;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    Notification.countDocuments(filter).exec(),
    Notification.countDocuments({ userId, readAt: null }).exec(),
  ]);
  return { items, total, page, unread };
}

export async function markRead(userId, notificationId) {
  const doc = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  ).exec();
  if (!doc) throw notFound('Notification was not found.');
  return doc.toObject();
}

export async function markAllRead(userId) {
  const res = await Notification.updateMany({ userId, readAt: null }, { $set: { readAt: new Date() } }).exec();
  return { marked: res.modifiedCount || 0 };
}
