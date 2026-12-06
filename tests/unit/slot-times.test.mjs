import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSlotTimes } from '../../server/modules/delivery/delivery.service.mjs';

test('slot window contract accepts forward windows with cutoff inside', () => {
  assert.doesNotThrow(() => assertSlotTimes({ startTime: '12:00', endTime: '14:00', cutoffTime: '11:00' }));
  assert.doesNotThrow(() => assertSlotTimes({ startTime: '12:30', endTime: '14:00', cutoffTime: '11:00' }));
  assert.doesNotThrow(() => assertSlotTimes({ startTime: '20:00', endTime: '22:00', cutoffTime: '19:00' }));
  assert.doesNotThrow(() => assertSlotTimes({ startTime: '12:00', endTime: '14:00', cutoffTime: '14:00' }));
});

test('slot window contract rejects cutoff after end', () => {
  assert.throws(
    () => assertSlotTimes({ startTime: '12:00', endTime: '14:00', cutoffTime: '23:00' }),
    (err) => err?.code === 'VALIDATION_ERROR' && /cutoffTime/.test(err.message),
  );
});

test('slot window contract rejects backward windows', () => {
  assert.throws(
    () => assertSlotTimes({ startTime: '14:00', endTime: '14:00', cutoffTime: '11:00' }),
    (err) => err?.code === 'VALIDATION_ERROR' && /startTime/.test(err.message),
  );
  assert.throws(
    () => assertSlotTimes({ startTime: '18:00', endTime: '14:00', cutoffTime: '11:00' }),
    (err) => err?.code === 'VALIDATION_ERROR' && /startTime/.test(err.message),
  );
});

test('slot window contract tolerates partial input for PATCH semantics', () => {
  assert.doesNotThrow(() => assertSlotTimes({ cutoffTime: '11:00' }));
  assert.doesNotThrow(() => assertSlotTimes({}));
});
