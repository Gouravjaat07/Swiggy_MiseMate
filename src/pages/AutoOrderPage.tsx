import React from 'react';
import { Zap } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import type { Phase2 } from '../hooks/usePhase2';
import type { RouteId } from '../app/router';
import { Button, DemoBanner, PageHeader, StatusBadge } from '../app/ui';
import { OrdersAndSlotsView } from '../components/OrdersAndSlotsView';

export function AutoOrderPage({ phase2, go }: { phase2: Phase2; go: (id: RouteId) => void }) {
  const { t } = useTranslation();
  const settings = phase2.autoOrder.data.settings;
  const mandate = phase2.mandate.data;
  const enabled = settings?.enabled ?? false;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('auto.pageTitle')}
        subtitle={t('auto.pageSubtitle')}
        actions={(
          <StatusBadge tone={enabled ? 'success' : 'neutral'}>
            {enabled ? t('auto.enabled') : t('auto.disabled')}
          </StatusBadge>
        )}
      />
      <DemoBanner text={t('auto.demoNote')} />
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2">
        <h2 className="text-sm font-bold inline-flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#FC8019]" aria-hidden /> {t('auto.howTitle')}
        </h2>
        <ol className="text-xs text-[#535665] space-y-1.5 list-decimal pl-5">
          <li>{t('auto.how1')}</li>
          <li>{t('auto.how2')}</li>
          <li>{t('auto.how3')}</li>
          <li>{t('auto.how4')}</li>
        </ol>
        {enabled && (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-center">
            <div className="rounded-xl bg-[#F5F6F8] px-2 py-2.5">
              <dt className="text-[11px] text-[#686B78] font-semibold">{t('auto.pendingJobs')}</dt>
              <dd className="font-mono font-bold text-lg tabular-nums">{phase2.autoOrder.data.pendingJobs}</dd>
            </div>
            <div className="rounded-xl bg-[#F5F6F8] px-2 py-2.5">
              <dt className="text-[11px] text-[#686B78] font-semibold">{t('pay.mandate')}</dt>
              <dd className="font-mono font-bold text-sm pt-1">{mandate?.status ?? '—'}</dd>
            </div>
            <div className="rounded-xl bg-[#F5F6F8] px-2 py-2.5">
              <dt className="text-[11px] text-[#686B78] font-semibold">{t('auto.scenario')}</dt>
              <dd className="font-mono font-bold text-sm pt-1">{settings?.paymentScenario ?? '—'}</dd>
            </div>
            <div className="rounded-xl bg-[#F5F6F8] px-2 py-2.5">
              <dt className="text-[11px] text-[#686B78] font-semibold">{t('auto.consentShort')}</dt>
              <dd className="font-mono font-bold text-[11px] pt-1.5 break-all">{settings?.consentVersion ?? '—'}</dd>
            </div>
          </dl>
        )}
        {!mandate && (
          <div className="pt-1">
            <Button variant="outline" onClick={() => go('budget')}>
              {t('auto.needMandateCta')}
            </Button>
          </div>
        )}
      </div>
      <OrdersAndSlotsView phase2={phase2} orderTargets={[]} sections={['autoorder']} />
    </div>
  );
}
