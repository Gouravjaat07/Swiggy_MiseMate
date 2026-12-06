// Smoke-script unit tests: dev-URL detection and dist-scan guards.
// No server, browser or database required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { containsDevUrl, scanDistForLocalhost } from '../../scripts/smoke-prod.mjs';

test('containsDevUrl flags localhost references', () => {
  assert.equal(containsDevUrl('fetch("/api/v1/cart")'), false);
  assert.equal(containsDevUrl(''), false);
  assert.equal(containsDevUrl(null), false);
  assert.equal(containsDevUrl('http://localhost:3001/api'), true);
  assert.equal(containsDevUrl('target: http://127.0.0.1:3001'), true);
  assert.equal(containsDevUrl('localhost'), true);
});

test('scanDistForLocalhost fails clearly when dist is missing', () => {
  assert.throws(() => scanDistForLocalhost('/nonexistent-dist-xyz'), /run npm run build/);
});

test('scanDistForLocalhost passes on the real production bundle', () => {
  try {
    assert.deepEqual(scanDistForLocalhost(), []);
  } catch (err) {
    if (/dist not found/.test(err.message)) {
      console.warn('SKIP: run npm run build first to check the real bundle.');
      return;
    }
    throw err;
  }
});
