import { randomBytes } from 'node:crypto';

// MockPaymentProvider: the ONLY payment implementation. Deterministic,
// in-process simulation. No network, no real credentials, no real money.
function mockRef(prefix) {
  return `${prefix}-${randomBytes(6).toString('hex').toUpperCase()}`;
}

export const MockPaymentProvider = {
  name: 'MOCK',

  authorize({ amountPaise, scenario = 'PENDING' }) {
    if (!['SUCCESS', 'FAILURE', 'PENDING'].includes(scenario)) {
      throw Object.assign(new Error('invalid scenario'), { code: 'PAYMENT_SIMULATION_INVALID', status: 422 });
    }
    if (scenario === 'SUCCESS') {
      return { status: 'SUCCEEDED', reference: mockRef('MOCK-PAY'), failureCode: '' };
    }
    if (scenario === 'FAILURE') {
      return { status: 'FAILED', reference: mockRef('MOCK-PAY'), failureCode: 'MOCK_DECLINED' };
    }
    return { status: 'PENDING', reference: mockRef('MOCK-PAY'), failureCode: '' };
  },

  resolvePending({ scenario }) {
    if (scenario === 'SUCCESS') return { status: 'SUCCEEDED', failureCode: '' };
    if (scenario === 'FAILURE') return { status: 'FAILED', failureCode: 'MOCK_DECLINED' };
    throw Object.assign(new Error('invalid scenario'), { code: 'PAYMENT_SIMULATION_INVALID', status: 422 });
  },

  refund() {
    return { status: 'SUCCEEDED', reference: mockRef('MOCK-REF') };
  },

  // Reconciliation never invents outcomes: it reports persisted evidence.
  reconcile({ payment }) {
    if (!payment) return null;
    return { status: payment.status, reference: payment.reference, settledAt: payment.settledAt || null };
  },
};
