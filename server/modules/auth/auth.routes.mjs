import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth, SESSION_COOKIE } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { authRateLimit, strictAuthRateLimit } from '../../middleware/rateLimit.mjs';
import { registerSchema, loginSchema, changePasswordSchema } from './auth.schema.mjs';
import { registerStudent, loginStudent, logoutSession, changePassword, safeUser } from './auth.service.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { UserPreferences } from '../users/preferences.model.mjs';
import { Consent } from '../users/consent.model.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { config } from '../../config/env.mjs';

export const authRouter = Router();

function setSessionCookie(res, rawToken, rawCsrf, absoluteExpiresAt) {
  res.cookie(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
    expires: absoluteExpiresAt,
  });
  res.cookie('mm_csrf', rawCsrf, {
    httpOnly: false, secure: config.cookieSecure, sameSite: 'lax', path: '/',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
    expires: absoluteExpiresAt,
  });
}

function clearSessionCookie(res) {
  const base = {
    httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
  };
  res.clearCookie(SESSION_COOKIE, base);
  res.clearCookie('mm_csrf', { ...base, httpOnly: false });
}

async function consentSummary(userId) {
  const events = await Consent.find({ userId }).sort({ createdAt: -1 }).lean().exec();
  const summary = {};
  for (const e of events) {
    if (!(e.purpose in summary)) {
      summary[e.purpose] = { granted: e.granted, noticeVersion: e.noticeVersion, at: e.createdAt };
    }
  }
  return summary;
}

authRouter.post('/register', strictAuthRateLimit(), validate({ body: registerSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const out = await registerStudent(req.body);
  const absolute = new Date(Date.now() + config.sessionAbsoluteHours * 3_600_000);
  setSessionCookie(res, out.rawToken, out.rawCsrf, absolute);
  sendOk(res, {
    user: out.user, profile: out.profile, preferences: out.preferences,
    csrfToken: out.rawCsrf, consents: await consentSummary(out.user.id),
  }, {}, 201);
}));

authRouter.post('/login', authRateLimit(), validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const out = await loginStudent(req.body, { ip: req.ip, userAgent: req.headers['user-agent']?.slice(0, 256) });
  const absolute = new Date(Date.now() + config.sessionAbsoluteHours * 3_600_000);
  setSessionCookie(res, out.rawToken, out.rawCsrf, absolute);
  sendOk(res, {
    user: out.user, profile: out.profile, preferences: out.preferences,
    csrfToken: out.rawCsrf, consents: await consentSummary(out.user.id),
  });
}));

authRouter.post('/logout', requireAuth, originCheck, csrf, asyncHandler(async (req, res) => {
  await logoutSession(req.auth.session);
  clearSessionCookie(res);
  sendOk(res, { loggedOut: true });
}));

authRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const { randomToken, sha256Hex } = await import('./crypto.mjs');
  const [profile, preferences] = await Promise.all([
    StudentProfile.findOne({ userId: req.auth.user._id }).lean().exec(),
    UserPreferences.findOne({ userId: req.auth.user._id }).lean().exec(),
  ]);
  // Rotate the CSRF token on every session restore so a browser refresh safely
  // re-establishes the double-submit token without persisting secrets in storage.
  const rawCsrf = randomToken();
  req.auth.session.csrfTokenHash = sha256Hex(rawCsrf);
  await req.auth.session.save();
  res.cookie('mm_csrf', rawCsrf, {
    httpOnly: false, secure: config.cookieSecure, sameSite: 'lax', path: '/',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
  });
  sendOk(res, {
    user: safeUser(req.auth.user), profile, preferences,
    csrfToken: rawCsrf, consents: await consentSummary(req.auth.user._id),
  });
}));

// Returns a rotated CSRF token for the current session (raw value shown once).
authRouter.post('/csrf-rotate', requireAuth, asyncHandler(async (req, res) => {
  const { randomToken, sha256Hex } = await import('./crypto.mjs');
  const raw = randomToken();
  req.auth.session.csrfTokenHash = sha256Hex(raw);
  await req.auth.session.save();
  sendOk(res, { csrfToken: raw });
}));

authRouter.post('/password', requireAuth, originCheck, csrf, validate({ body: changePasswordSchema }), asyncHandler(async (req, res) => {
  await changePassword(req.auth.user, req.body.currentPassword, req.body.newPassword);
  clearSessionCookie(res);
  sendOk(res, { changed: true });
}));
