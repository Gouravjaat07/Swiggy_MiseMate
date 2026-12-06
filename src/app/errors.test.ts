import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../api/client';
import { errorMessageKey, resolveApiError } from './errors';

test('known backend codes map to friendly message keys', () => {
  assert.equal(errorMessageKey('SLOT_CAPACITY_FULL'), 'errors.slotFull');
  assert.equal(errorMessageKey('MANDATE_CAP_EXCEEDED'), 'errors.mandateCap');
  assert.equal(errorMessageKey('REWARD_ALREADY_CLAIMED'), 'errors.rewardClaimed');
  assert.equal(errorMessageKey('BUDGET_EXCEEDED'), 'errors.budgetExceeded');
  assert.equal(errorMessageKey('UNAUTHENTICATED'), 'errors.sessionExpired');
});

test('unknown codes fall back to the generic key', () => {
  assert.equal(errorMessageKey('SOMETHING_NEW'), 'errors.generic');
  assert.equal(errorMessageKey(undefined), 'errors.generic');
  assert.equal(errorMessageKey(null), 'errors.generic');
});

test('resolveApiError preserves code, status and retryable', () => {
  const resolved = resolveApiError(new ApiError('SLOT_CAPACITY_FULL', 'full', { status: 409, retryable: false }));
  assert.deepEqual(resolved, { key: 'errors.slotFull', code: 'SLOT_CAPACITY_FULL', retryable: false, status: 409 });
  const generic = resolveApiError(new Error('boom'));
  assert.equal(generic.key, 'errors.generic');
});
