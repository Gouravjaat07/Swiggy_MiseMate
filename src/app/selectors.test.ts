import test from 'node:test';
import assert from 'node:assert/strict';
import { mandateMethodId, mandateMethodName, mandateUiState } from './selectors';
import type { MandateDto } from '../api/phase2.types';

function mandate(over: Partial<MandateDto> = {}): MandateDto {
  return {
    _id: 'm1', paymentMethodId: 'pm1', status: 'ACTIVE',
    dailyCapPaise: 100000, weeklyCapPaise: 500000, monthlyCapPaise: 1500000,
    perOrderCapPaise: 50000, consentVersion: 'mandate-demo-v1',
    consentedAt: new Date().toISOString(), simulated: true, ...over,
  };
}

test('mandate UI loading and error states win over data absence', () => {
  assert.equal(mandateUiState({ mandate: null, loading: true, error: null, methodId: 'pm1' }), 'loading');
  assert.equal(mandateUiState({ mandate: null, loading: false, error: 'boom', methodId: 'pm1' }), 'error');
  // A loaded mandate survives a stale slice error.
  assert.equal(mandateUiState({ mandate: mandate(), loading: false, error: 'boom', methodId: 'pm1' }), 'active-match');
});

test('mandate UI distinguishes missing, matching and other-method mandates', () => {
  assert.equal(mandateUiState({ mandate: null, loading: false, error: null, methodId: 'pm1' }), 'none');
  assert.equal(mandateUiState({ mandate: mandate(), loading: false, error: null, methodId: 'pm1' }), 'active-match');
  assert.equal(mandateUiState({ mandate: mandate(), loading: false, error: null, methodId: 'pm2' }), 'active-other-method');
});

test('populated mandate references normalize to the method id', () => {
  const populated = mandate({ paymentMethodId: { _id: 'pm9', nickname: 'Wallet', methodType: 'DEMO_WALLET' } as unknown as string });
  assert.equal(mandateMethodId(populated), 'pm9');
  assert.equal(mandateMethodId(mandate()), 'pm1');
  assert.equal(mandateMethodId(null), '');
  assert.equal(mandateUiState({ mandate: populated, loading: false, error: null, methodId: 'pm9' }), 'active-match');
  assert.equal(mandateUiState({ mandate: populated, loading: false, error: null, methodId: 'pm1' }), 'active-other-method');
});

test('mandate method name prefers populated data, then the method list', () => {
  const methods = [{ _id: 'pm1', nickname: 'Wallet', methodType: 'DEMO_WALLET' }];
  const populated = mandate({ paymentMethodId: { _id: 'pm9', nickname: 'Pop', methodType: 'DEMO_UPI' } as unknown as string });
  assert.equal(mandateMethodName(populated, methods), 'Pop · DEMO_UPI');
  assert.equal(mandateMethodName(mandate(), methods), 'Wallet · DEMO_WALLET');
  assert.equal(mandateMethodName(mandate(), []), null);
  assert.equal(mandateMethodName(null, methods), null);
});

test('mandate UI surfaces suspended and treats history as absent', () => {
  assert.equal(
    mandateUiState({ mandate: mandate({ status: 'SUSPENDED' }), loading: false, error: null, methodId: 'pm1' }),
    'suspended',
  );
  assert.equal(
    mandateUiState({ mandate: mandate({ status: 'REVOKED' }), loading: false, error: null, methodId: 'pm1' }),
    'none',
  );
  assert.equal(
    mandateUiState({ mandate: mandate({ status: 'EXPIRED' }), loading: false, error: null, methodId: 'pm1' }),
    'none',
  );
});
