import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, randomToken, sha256Hex, checkPasswordStrength } from '../../server/modules/auth/crypto.mjs';
import { AppError, ERROR_CODES } from '../../server/shared/errors/AppError.mjs';
import { REDACTED_PATHS, createLogger } from '../../server/shared/logger/logger.mjs';

test('password strength requires length, case, digit and symbol', () => {
  assert.deepEqual(checkPasswordStrength('Str0ng!Pass'), []);
  assert.ok(checkPasswordStrength('short1!A').length > 0);
  assert.ok(checkPasswordStrength('nouppercase1!').some((m) => /uppercase/i.test(m)));
  assert.ok(checkPasswordStrength('NOLOWER1!').some((m) => /lowercase/i.test(m)));
  assert.ok(checkPasswordStrength('NoDigits!!').some((m) => /digit/i.test(m)));
  assert.ok(checkPasswordStrength('NoSymbol12').some((m) => /symbol/i.test(m)));
});

test('argon2id hashes verify and never equal the password', async () => {
  const hash = await hashPassword('Str0ng!Pass');
  assert.ok(hash.startsWith('$argon2id$'));
  assert.ok(await verifyPassword(hash, 'Str0ng!Pass'));
  assert.ok(!(await verifyPassword(hash, 'Wrong!Pass1')));
  assert.ok(!(await verifyPassword('not-a-hash', 'Str0ng!Pass')));
});

test('tokens are unique and hashes are stable', () => {
  const a = randomToken();
  const b = randomToken();
  assert.notEqual(a, b);
  assert.equal(sha256Hex(a), sha256Hex(a));
  assert.equal(sha256Hex(a).length, 64);
});

test('error codes map to stable HTTP statuses', () => {
  assert.equal(ERROR_CODES.VALIDATION_ERROR, 400);
  assert.equal(ERROR_CODES.UNAUTHENTICATED, 401);
  assert.equal(ERROR_CODES.FORBIDDEN, 403);
  assert.equal(ERROR_CODES.NOT_FOUND, 404);
  assert.equal(ERROR_CODES.PLAN_VERSION_CONFLICT, 409);
  assert.equal(ERROR_CODES.BUDGET_EXCEEDED, 422);
  assert.equal(ERROR_CODES.RATE_LIMITED, 429);
  assert.equal(ERROR_CODES.DEPENDENCY_UNAVAILABLE, 503);
  const err = new AppError('BUDGET_EXCEEDED', 'over budget');
  assert.equal(err.status, 422);
  assert.equal(err.retryable, false);
});

test('logger redacts secrets and never leaks hashes', async () => {
  const paths = JSON.stringify(REDACTED_PATHS);
  for (const needle of ['passwordHash', 'sessionToken', 'csrfToken', 'OPENAI_API_KEY', 'MONGODB_URI', 'authorization', 'cookie']) {
    assert.ok(paths.includes(needle), `missing redaction for ${needle}`);
  }
  const pino = (await import('pino')).default;
  let line = '';
  const sink = { write: (s) => { line += s; } };
  const log = pino({ level: 'info', redact: { paths: REDACTED_PATHS, censor: '[REDACTED]' } }, sink);
  log.info({ password: 'Str0ng!Pass', passwordHash: '$argon2id$secret', sessionToken: 'raw-token', nested: { csrfToken: 'raw-csrf' }, email: 'a@b.co' });
  assert.ok(!line.includes('Str0ng!Pass'));
  assert.ok(!line.includes('raw-token'));
  assert.ok(!line.includes('raw-csrf'));
  assert.ok(line.includes('a@b.co'));
  assert.ok(line.includes('[REDACTED]'));
  void createLogger;
});
