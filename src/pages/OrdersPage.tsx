import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import { orderTargetsFrom } from '../app/selectors';
import { statusLabel } from '../app/labels';
import { formatDate } from '../app/format';
import type { RouteId } from '../app/router';
import { Card, Money, PageHeader, StatusBadge, statusToneFor } from '../app/ui';
import { OrdersAndSlotsView } from '../components/OrdersAndSlotsView';

type Backend = ReturnType<typeof useBackend>;

export function OrdersPage({ backend, phase2, go }: { backend: Backend; phase2: Phase2; go: (id: RouteId, param?: string) => void }) {
  const { t } = useTranslation();
  const today = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  })();
  const orderTargets = orderTargetsFrom(
    { plan: backend.plan, approvedMeals: backend.approvedMeals, catalogById: backend.catalogById },
    today,
  );
  const recent = phase2.orders.data.slice(0, 5);
  return (
    <div className="space-y-5">
      <PageHeader title={t('orders.title')} subtitle={t('orders.subtitle')} />
      {recent.length > 0 && (
        <Card>
          <h2 className="text-sm font-bold text-[#171A29] pb-2">{t('track.recentTitle')}</h2>
          <ul className="divide-y divide-slate-100">
            {recent.map((o) => (
              <li key={o._id}>
                <button
                  type="button"
                  onClick={() => go('track', o._id)}
                  className="w-full flex items-center gap-3 py-2.5 text-left rounded-xl hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-[#171A29] truncate">{o.reference}</span>
                    <span className="block text-[11px] text-[#686B78] truncate">{o.itemSnapshot.name} · {formatDate(o.serviceDate)}</span>
                  </span>
                  <Money paise={o.totalPaise} className="text-sm font-bold shrink-0" />
                  <StatusBadge tone={statusToneFor(o.status)}>{statusLabel(t, o.status)}</StatusBadge>
                  <ArrowRight className="w-4 h-4 text-[#9AA0AE] shrink-0" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <OrdersAndSlotsView phase2={phase2} orderTargets={orderTargets} sections={['order', 'orders', 'slots']} />
    </div>
  );
}
