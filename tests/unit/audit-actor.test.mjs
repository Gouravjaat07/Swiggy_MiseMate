import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { normalizeAuditActor, AuditLog } from '../../server/shared/audit/audit.mjs';

test('audit schema keeps actorId as ObjectId with a separate actorRef label', () => {
  assert.equal(AuditLog.schema.path('actorId').instance, 'ObjectId');
  assert.equal(AuditLog.schema.path('actorRef').instance, 'String');
});

test('user actors preserve their genuine ObjectId', () => {
  const id = new mongoose.Types.ObjectId();
  assert.deepEqual(normalizeAuditActor(id), { actorId: id, actorRef: '' });
  const fromHex = normalizeAuditActor('6b1454d2df37e9703e2aa61d');
  assert.ok(fromHex.actorId instanceof mongoose.Types.ObjectId);
  assert.equal(String(fromHex.actorId), '6b1454d2df37e9703e2aa61d');
});

test('empty actor identity normalizes to null id and empty ref', () => {
  assert.deepEqual(normalizeAuditActor(null), { actorId: null, actorRef: '' });
  assert.deepEqual(normalizeAuditActor(undefined), { actorId: null, actorRef: '' });
  assert.deepEqual(normalizeAuditActor(''), { actorId: null, actorRef: '' });
  assert.deepEqual(normalizeAuditActor(null, 'worker:abc'), { actorId: null, actorRef: 'worker:abc' });
});

test('service identity strings are rejected as actorId, never cast or faked', () => {
  for (const bad of ['worker:test', 'system', 'abc', '123', '6b1454d2df37e9703e2aa61', 42, {}, []]) {
    assert.throws(
      () => normalizeAuditActor(bad),
      (err) => err?.code === 'VALIDATION_ERROR' && /actorRef/.test(err.message),
      `input: ${JSON.stringify(bad)}`,
    );
  }
  // …but are accepted explicitly via actorRef.
  assert.deepEqual(normalizeAuditActor(null, 'worker:test'), { actorId: null, actorRef: 'worker:test' });
});

test('overlong actorRef is rejected instead of truncated', () => {
  assert.throws(() => normalizeAuditActor(null, 'x'.repeat(129)), (err) => err?.code === 'VALIDATION_ERROR');
  assert.equal(normalizeAuditActor(null, 'x'.repeat(128)).actorRef.length, 128);
});
