import React from 'react';
import { useTranslation } from '../i18n/useTranslation';
import type { Phase2 } from '../hooks/usePhase2';
import type { RouteId } from '../app/router';
import { PageHeader } from '../app/ui';
import { NotificationsPanel } from '../features/notifications/NotificationsPanel';
import { SupportView } from '../features/support/SupportView';
import { AdminView } from '../features/admin/AdminView';

export function NotificationsPage({ phase2, go }: { phase2: Phase2; go: (id: RouteId) => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <PageHeader title={t('notify.pageTitle')} subtitle={t('notify.pageSubtitle')} />
      <NotificationsPanel phase2={phase2} onClose={() => go('home')} />
    </div>
  );
}

export function SupportPage({ phase2 }: { phase2: Phase2 }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <PageHeader title={t('support.pageTitle')} subtitle={t('support.pageSubtitle')} />
      <SupportView phase2={phase2} />
    </div>
  );
}

export function AdminPage({ phase2 }: { phase2: Phase2 }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <PageHeader title={t('admin.pageTitle')} subtitle={t('admin.pageSubtitle')} />
      <AdminView phase2={phase2} />
    </div>
  );
}
