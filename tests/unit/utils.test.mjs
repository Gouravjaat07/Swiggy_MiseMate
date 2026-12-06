import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertPaise, sumPaise, rupeesToPaise, paiseToRupees, formatInrPaise,
  assertValidTimeZone, weekRange, monthRange, eachDay, parsePagination,
  normalizeEmail, isValidEmail,
} from '../../server/shared/utils/utils.mjs';

test('paise validation rejects negatives, fractions, unsafe and oversized values', () => {
  assert.equal(assertPaise(0), 0);
  assert.equal(assertPaise(13500), 13500);
  assert.throws(() => assertPaise(-1));
  assert.throws(() => assertPaise(10.5));
  assert.throws(() => assertPaise(Number.MAX_SAFE_INTEGER + 1));
  assert.throws(() => assertPaise('100'));
  assert.throws(() => assertPaise(100_000_001));
});

test('paise sums never use floats and detect overflow', () => {
  assert.equal(sumPaise([7500, 8500, 6500]), 22500);
  assert.equal(sumPaise([]), 0);
  assert.throws(() => sumPaise([Number.MAX_SAFE_INTEGER, 1]));
  assert.throws(() => sumPaise([-5]));
});

test('rupee conversion accepts at most two decimals', () => {
  assert.equal(rupeesToPaise('100'), 10000);
  assert.equal(rupeesToPaise('125.50'), 12550);
  assert.equal(rupeesToPaise('0.01'), 1);
  assert.equal(rupeesToPaise(135), 13500);
  assert.throws(() => rupeesToPaise('12.345'));
  assert.throws(() => rupeesToPaise('abc'));
  assert.throws(() => rupeesToPaise('-5'));
  assert.equal(paiseToRupees(12550), 125.5);
  assert.equal(formatInrPaise(10000), '₹100');
});

test('timezone validation accepts IANA names only', () => {
  assert.equal(assertValidTimeZone('Asia/Kolkata'), 'Asia/Kolkata');
  assert.equal(assertValidTimeZone('America/New_York'), 'America/New_York');
  assert.throws(() => assertValidTimeZone('Mars/Olympus'));
  assert.throws(() => assertValidTimeZone(''));
});

test('week ranges start Monday and handle year boundaries', () => {
  const { start, end } = weekRange(new Date('2026-12-05T10:00:00Z'), 'Asia/Kolkata');
  assert.equal(start.toISOString().slice(0, 10), '2026-11-30');
  assert.equal(end.toISOString().slice(0, 10), '2026-12-06');
  const cross = weekRange(new Date('2026-01-01T10:00:00Z'), 'Asia/Kolkata');
  assert.equal(cross.start.toISOString().slice(0, 10), '2025-12-29');
  assert.equal(cross.end.toISOString().slice(0, 10), '2026-01-04');
});

test('month ranges cover 28/29/30/31-day months', () => {
  assert.equal(monthRange(2026, 2).end.toISOString().slice(8, 10), '28');
  assert.equal(monthRange(2024, 2).end.toISOString().slice(8, 10), '29');
  assert.equal(monthRange(2026, 4).end.toISOString().slice(8, 10), '30');
  assert.equal(monthRange(2026, 1).end.toISOString().slice(8, 10), '31');
  assert.throws(() => monthRange(2026, 13));
  assert.equal(eachDay(monthRange(2026, 2).start, monthRange(2026, 2).end).length, 28);
  assert.equal(eachDay(monthRange(2024, 2).start, monthRange(2024, 2).end).length, 29);
});

test('pagination clamps limits and rejects unknown sort fields', () => {
  assert.deepEqual(parsePagination({}), { limit: 20, page: 1, skip: 0, sort: null });
  assert.deepEqual(parsePagination({ limit: '500', page: '3' }, ['name']).limit, 100);
  assert.equal(parsePagination({ sort: 'nope' }, ['name']).sort, 'name');
  assert.equal(parsePagination({ sort: 'name' }, ['name']).sort, 'name');
});

test('email helpers normalize and validate', () => {
  assert.equal(normalizeEmail('  Student@Campus.EDU '), 'student@campus.edu');
  assert.ok(isValidEmail('a@b.co'));
  assert.ok(!isValidEmail('not-an-email'));
  assert.ok(!isValidEmail('a@b'));
});
