import React from 'react';
import { useTranslation } from '../i18n/useTranslation';
import type { RouteId } from '../app/router';
import { PageHeader } from '../app/ui';
import { SettingsView } from '../features/settings/SettingsView';

export function ProfilePage({ go, onChanged }: { go: (id: RouteId) => void; onChanged: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <PageHeader title={t('profile.pageTitle')} subtitle={t('profile.pageSubtitle')} />
      <SettingsView onClose={() => go('home')} onChanged={onChanged} />
    </div>
  );
}
