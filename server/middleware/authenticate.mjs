import { unauthenticated, forbidden } from '../shared/errors/AppError.mjs';
import { Session } from '../modules/auth/session.model.mjs';
import { User } from '../modules/auth/user.model.mjs';
import { sha256Hex } from '../modules/auth/crypto.mjs';
import { config } from '../config/env.mjs';

export const SESSION_COOKIE = 'mm_session';

export async function requireAuth(req, _res, next) {
  try {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (!raw || typeof raw !== 'string' || raw.length < 16) throw unauthenticated();
    const tokenHash = sha256Hex(raw);
    const session = await Session.findOne({ tokenHash, revokedAt: null }).exec();
    if (!session) throw unauthenticated('Your session is invalid or has expired.');
    const now = new Date();
    if (session.expiresAt <= now || session.absoluteExpiresAt <= now) {
      await Session.updateOne({ _id: session._id }, { $set: { revokedAt: now } }).exec();
      throw unauthenticated('Your session has expired. Please log in again.');
    }
    const user = await User.findById(session.userId).exec();
    if (!user || user.status !== 'ACTIVE') throw unauthenticated('This account is no longer active.');
    // Sliding idle window.
    const idleMs = config.sessionIdleMinutes * 60_000;
    session.lastSeenAt = now;
    session.expiresAt = new Date(now.getTime() + idleMs);
    await session.save();
    req.auth = { user, session };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.auth?.user) return next(unauthenticated());
    if (!roles.includes(req.auth.user.role)) return next(forbidden('Admin access is required for this action.'));
    next();
  };
}
