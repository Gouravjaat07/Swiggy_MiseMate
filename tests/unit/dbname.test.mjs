// Unit tests for the shared database-name resolver used by both the API
// connector and the seed guard. No database connection required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dbNameFromUri, isValidDbName, resolveDbName } from '../../server/shared/db/dbName.mjs';

test('dbNameFromUri parses mongodb:// variants', () => {
  assert.equal(dbNameFromUri('mongodb://127.0.0.1:27017/myapp'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://127.0.0.1:27017/myapp?authSource=admin'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://h1:27017,h2:27017/myapp?replicaSet=rs'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://[::1]:27017/myapp'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://127.0.0.1:27017/'), '');
  assert.equal(dbNameFromUri('mongodb://127.0.0.1:27017'), '');
});

test('dbNameFromUri parses mongodb+srv:// variants', () => {
  assert.equal(dbNameFromUri('mongodb+srv://u:p@cluster.example.net/myapp?retryWrites=true'), 'myapp');
  assert.equal(dbNameFromUri('mongodb+srv://u:p@cluster.example.net/?retryWrites=true'), '');
  assert.equal(dbNameFromUri('mongodb+srv://u:p@cluster.example.net'), '');
});

test('dbNameFromUri survives tricky credentials and encoding', () => {
  assert.equal(dbNameFromUri('mongodb://user:p%40ss%2Fword@host:27017/myapp'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://user%40corp:pass@host/myapp'), 'myapp');
  assert.equal(dbNameFromUri('mongodb://host/my%20app'), 'my app');
  assert.equal(dbNameFromUri(''), '');
  assert.equal(dbNameFromUri(null), '');
  assert.equal(dbNameFromUri('not-a-uri'), '');
});

test('resolveDbName prefers explicit, falls back to URI path', () => {
  assert.equal(resolveDbName({ mongodbUri: 'mongodb://h/a', explicitDbName: '' }), 'a');
  assert.equal(resolveDbName({ mongodbUri: 'mongodb://h/', explicitDbName: 'b' }), 'b');
  assert.equal(resolveDbName({ mongodbUri: 'mongodb://h/a', explicitDbName: 'a' }), 'a');
});

test('resolveDbName fails closed on mismatch, invalid and missing names', () => {
  assert.throws(() => resolveDbName({ mongodbUri: 'mongodb://h/a', explicitDbName: 'b' }), /mismatch/);
  assert.throws(() => resolveDbName({ mongodbUri: 'mongodb://h/', explicitDbName: 'bad/name' }), /not a valid/);
  assert.throws(() => resolveDbName({ mongodbUri: 'mongodb://h/', explicitDbName: '' }), /No database name/);
  assert.throws(() => resolveDbName({}), /No database name/);
});

test('isValidDbName enforces MongoDB naming rules', () => {
  assert.equal(isValidDbName('swiggy_misemate'), true);
  assert.equal(isValidDbName(''), false);
  assert.equal(isValidDbName('a/b'), false);
  assert.equal(isValidDbName('a.b'), false);
  assert.equal(isValidDbName('x'.repeat(64)), false);
});
