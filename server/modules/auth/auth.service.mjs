import { User } from './user.model.mjs';
import { Session } from './session.model.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { Consent } from '../users/consent.model.mjs';
import { Campus } from '../catalog/campus.model.mjs';
import { hashPassword, verifyPassword, randomToken, sha256Hex, checkPasswordStrength } from './crypto.mjs';
import { AppError, conflict, unauthenticated, validationError } from '../../shared/errors/AppError.mjs';
import { normalizeEmail, isValidEmail } from '../../shared/utils/utils.mjs';
import { withTransaction, sessionOpt } from '../../shared/db/transact.mjs';
import { config } from '../../config/env.mjs';

function sessionExpiry() {
  const now = new Date();
  return {
    now,
    expiresAt: new Date(now.getTime() + config.sessionIdleMinutes * 60_000),
    absoluteExpiresAt: new Date(now.getTime() + config.sessionAbsoluteHours * 3_600_000),
  };
}

export async function createSession(userId, { ip = null, userAgent = null } = {}, outerSession = null) {
  const rawToken = randomToken();
  const rawCsrf = randomToken();
  const { now, expiresAt, absoluteExpiresAt } = sessionExpiry();
  const docs = await Session.create([{
    userId, tokenHash: sha256Hex(rawToken), csrfTokenHash: sha256Hex(rawCsrf),
    lastSeenAt: now, expiresAt, absoluteExpiresAt, ip, userAgent,
  }], sessionOpt(outerSession));
  return { session: docs[0], rawToken, rawCsrf };
}

export function safeUser(user) {
  return {
    id: String(user._id), email: user.emailNormalized, role: user.role, status: user.status,
    emailVerifiedAt: user.emailVerifiedAt, createdAt: user.createdAt,
  };
}

export async function registerStudent(input) {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) throw validationError('Enter a valid email address.');
  const pwIssues = checkPasswordStrength(input.password);
  if (pwIssues.length > 0) throw validationError(pwIssues[0], pwIssues.map((m) => ({ path: 'body.password', message: m })));
  if (config.requireAdultAttestation && input.adultConfirmed !== true) {
    throw validationError('Adult attestation is required to register.');
  }
  let campus = null;
  if (input.campusId) {
    campus = await Campus.findById(input.campusId).exec();
    if (!campus || campus.status !== 'ACTIVE') throw validationError('The selected campus is not available.');
  }
  const passwordHash = await hashPassword(input.password);
  const noticeVersion = input.noticeVersion || config.termsNoticeVersion;

  try {
    return await withTransaction(async (tx) => {
      const existing = await User.findOne({ emailNormalized: email }).session(tx || null).exec();
      if (existing) throw conflict('CONFLICT', 'An account with this email already exists.');
      const users = await User.create([{
        emailNormalized: email, passwordHash, role: 'STUDENT', status: 'ACTIVE',
        adultAttestedAt: new Date(), termsNoticeVersion: noticeVersion, privacyNoticeVersion: config.privacyNoticeVersion,
        emailVerifiedAt: config.emailVerificationMode === 'dev-passthrough' ? new Date() : null,
      }], sessionOpt(tx));
      const user = users[0];
      const profiles = await StudentProfile.create([{
        userId: user._id, displayName: input.displayName, campusId: campus?._id || null,
      }], sessionOpt(tx));
      const prefs = await UserPreferences.create([{ userId: user._id }], sessionOpt(tx));
      // NOTE: multi-document create() inside a transaction requires ordered:true.
      await Consent.create([
        { userId: user._id, purpose: 'TERMS_PRIVACY', noticeVersion, granted: true, source: 'registration', locale: 'en' },
        ...(input.personalizationConsent
          ? [{ userId: user._id, purpose: 'MEAL_PERSONALIZATION', noticeVersion, granted: true, source: 'registration', locale: 'en' }] : []),
      ], { ...sessionOpt(tx), ordered: true });
      const { rawToken, rawCsrf } = await createSession(user._id, {}, tx);
      return { user: safeUser(user), profile: profiles[0], preferences: prefs[0], rawToken, rawCsrf };
    });
  } catch (err) {
    if (err?.code === 11000) throw conflict('CONFLICT', 'An account with this email already exists.');
    throw err;
  }
}

export async function loginStudent({ email, password }, meta = {}) {
  const normalized = normalizeEmail(email);
  const generic = unauthenticated('The email or password you entered is incorrect.');
  const user = await User.findOne({ emailNormalized: normalized }).select('+passwordHash').exec();
  if (!user) throw generic;
  if (user.status !== 'ACTIVE') throw unauthenticated('This account is no longer active.');
  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw generic;
  // Rotate: revoke any sessions is NOT done on login (multi-device allowed), but a fresh
  // session is always created. Revoke-all happens on password change.
  const { rawToken, rawCsrf } = await createSession(user._id, meta);
  const profile = await StudentProfile.findOne({ userId: user._id }).exec();
  const preferences = await UserPreferences.findOne({ userId: user._id }).exec();
  return { user: safeUser(user), profile, preferences, rawToken, rawCsrf };
}

export async function logoutSession(session) {
  if (!session || session.revokedAt) return;
  session.revokedAt = new Date();
  await session.save();
}

export async function revokeAllSessions(userId, exceptSessionId = null) {
  await Session.updateMany(
    { userId, revokedAt: null, ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}) },
    { $set: { revokedAt: new Date() } },
  ).exec();
}

export async function changePassword(user, currentPassword, newPassword) {
  const full = await User.findById(user._id).select('+passwordHash').exec();
  const ok = await verifyPassword(full.passwordHash, currentPassword);
  if (!ok) throw new AppError('FORBIDDEN', 'Your current password is incorrect.', { retryable: false });
  const issues = checkPasswordStrength(newPassword);
  if (issues.length > 0) throw validationError(issues[0]);
  full.passwordHash = await hashPassword(newPassword);
  await full.save();
  await revokeAllSessions(user._id);
}
