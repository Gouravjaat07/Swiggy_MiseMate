import React from 'react';
import { Bell } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import type { TranslationKey } from '../../i18n/types';
import { formatDateTime } from '../../app/format';
import type { Phase2 } from '../../hooks/usePhase2';

export function NotificationsPanel({ phase2, onClose }: { phase2: Phase2; onClose: () => void }) {
  const { t } = useTranslation();
  const { items, unread } = phase2.notifications.data;

  const textFor = (n: (typeof items)[number]) => {
    try {
      return t(n.translationKey as TranslationKey, {
        ref: (n.refId || '').slice(-6) || '—',
        code: n.params?.code || '',
      });
    } catch {
      return n.eventType;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold inline-flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#FC8019]" /> {t('notify.title')}
          {unread > 0 && (
            <span className="text-[11px] font-bold bg-[#FC8019] text-white rounded-full px-2 py-0.5">{unread}</span>
          )}
        </h2>
        <div className="flex gap-2">
          <button type="button" disabled={phase2.busy || unread === 0} onClick={() => phase2.markAllRead()} className="text-xs font-semibold text-[#535665] hover:text-[#171A29] disabled:opacity-50 min-h-[36px]">
            {t('notify.markAll')}
          </button>
          <button type="button" onClick={onClose} className="text-xs font-semibold text-[#535665] hover:text-[#171A29] min-h-[36px]">
            {t('common.close')}
          </button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[#686B78] text-center py-6">{t('notify.empty')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((n) => (
            <li key={n._id} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`text-sm ${n.readAt ? 'text-[#535665]' : 'font-semibold text-[#171A29]'}`}>{textFor(n)}</p>
                <p className="text-[11px] text-[#686B78] font-mono">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.readAt && (
                <button type="button" disabled={phase2.busy} onClick={() => phase2.markRead(n._id)} className="text-xs font-semibold text-[#FC8019] hover:underline shrink-0 min-h-[36px] disabled:opacity-50">
                  {t('notify.markRead')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
