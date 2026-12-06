import { timingSafeEqual } from 'node:crypto';

// Compares a Bearer token without leaking byte-by-byte comparison timing.
// The caller must reject an unset/short configured secret before calling this.
export function isAuthorizedWorkerTrigger(authorizationHeader, expectedSecret) {
  if (typeof expectedSecret !== 'string' || expectedSecret.length < 32) return false;
  if (typeof authorizationHeader !== 'string') return false;
  const prefix = 'Bearer ';
  if (!authorizationHeader.startsWith(prefix)) return false;
  const supplied = Buffer.from(authorizationHeader.slice(prefix.length), 'utf8');
  const expected = Buffer.from(expectedSecret, 'utf8');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
