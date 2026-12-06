import { createHash, timingSafeEqual } from 'node:crypto';
import { forbidden, unauthenticated } from '../shared/errors/AppError.mjs';
import { config } from '../config/env.mjs';

// Double-submit CSRF: session cookie (HttpOnly) + X-CSRF-Token header compared
// against the hashed token stored on the server-side session.
export function csrf(req, _res, next) {
  try {
    const session = req.auth?.session;
    if (!session) throw unauthenticated();
    const supplied = req.headers['x-csrf-token'];
    if (!supplied || typeof supplied !== 'string') {
      throw forbidden('Missing CSRF token. Please refresh and try again.');
    }
    const suppliedHash = createHash('sha256').update(supplied, 'utf8').digest();
    const storedHash = Buffer.from(session.csrfTokenHash, 'hex');
    if (suppliedHash.length !== storedHash.length || !timingSafeEqual(suppliedHash, storedHash)) {
      throw forbidden('Invalid CSRF token. Please refresh and try again.');
    }
    next();
  } catch (err) {
    next(err);
  }
}

// Origin allowlist check for cookie-authenticated mutations.
export function originCheck(req, _res, next) {
  try {
    const origin = req.headers.origin;
    if (origin && !config.corsOrigins.includes(origin)) {
      throw forbidden('This request origin is not allowed.');
    }
    next();
  } catch (err) {
    next(err);
  }
}
