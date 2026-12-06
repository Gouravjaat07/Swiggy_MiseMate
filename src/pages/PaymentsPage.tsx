import React from 'react';
import type { Phase2 } from '../hooks/usePhase2';
import { OrdersAndSlotsView } from '../components/OrdersAndSlotsView';

export function PaymentsSection({ phase2 }: { phase2: Phase2 }) {
  return <OrdersAndSlotsView phase2={phase2} orderTargets={[]} sections={['payments', 'payhistory']} />;
}
