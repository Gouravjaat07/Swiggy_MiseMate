import React, { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2 } from 'lucide-react';
import type { MenuItemDto, PlanDetail } from '../api/types';
import { generatePlan, getCurrentPlan, replaceMeal } from '../api/misemate.api';
import { useTranslation } from '../i18n/useTranslation';
import { resolveApiError } from '../app/errors';
import { mealTypeLabel } from '../app/labels';
import { formatDate } from '../app/format';
import type { RouteId } from '../app/router';
import { Button, ErrorState, LoadingState, Modal } from '../app/ui';

interface SlotOption {
  mealSlotId: string;
  dateLabel: string;
  mealType: string;
  current: string;
}

export function AddToPlanModal({ item, go, onClose, onSaved }: {
  item: MenuItemDto;
  go: (id: RouteId) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<'WEEK' | 'MONTH'>('WEEK');
  const [detail, setDetail] = useState<PlanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slotId, setSlotId] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SlotOption | null>(null);

  const load = async (p: 'WEEK' | 'MONTH') => {
    setLoading(true);
    setError(null);
    setSlotId('');
    setSaved(null);
    try {
      const d = await getCurrentPlan({ period: p });
      setDetail(d);
    } catch (err) {
      setError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(period);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const slots: SlotOption[] = React.useMemo(() => {
    const version = detail?.draft && detail.draft.state === 'DRAFT' ? detail.draft : detail?.approved;
    if (!detail?.plan || !version) return [];
    return version.meals
      .filter((m) => (item.mealTypes || []).includes(m.mealType) && m.status === 'PLANNED')
      .map((m) => ({
        mealSlotId: m.mealSlotId,
        dateLabel: m.dateLabel,
        mealType: m.mealType,
        current: m.menuItemName || t('planAdd.emptySlot'),
      }));
  }, [detail, item, t]);

  const ensurePlan = async () => {
    setBusy(true);
    setError(null);
    try {
      await generatePlan({ periodType: period });
      await load(period);
    } catch (err) {
      setError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!detail?.plan || !slotId) return;
    setBusy(true);
    setError(null);
    try {
      await replaceMeal(detail.plan._id, {
        expectedVersion: detail.plan.currentDraftVersion,
        mealSlotId: slotId,
        menuItemId: item._id,
      });
      setSaved(slots.find((s) => s.mealSlotId === slotId) || null);
      onSaved();
    } catch (err) {
      setError(t(resolveApiError(err).key as 'errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('planAdd.title')} onClose={onClose}>
      <p className="text-sm text-[#535665]">
        {t('planAdd.intro', { dish: item.name })}
      </p>
      <div className="flex gap-2" role="group" aria-label={t('planAdd.period')}>
        {(['WEEK', 'MONTH'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            aria-pressed={period === p}
            className={`flex-1 rounded-xl border text-sm font-bold py-2.5 min-h-[44px] cursor-pointer transition-colors ${
              period === p ? 'border-[#FC8019] bg-[#FFF4EB] text-[#C25305]' : 'border-slate-200 bg-white text-[#535665] hover:border-slate-300'
            }`}
          >
            {p === 'WEEK' ? t('planAdd.week') : t('planAdd.month')}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label={t('common.loading')} lines={2} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => load(period)} />
      ) : saved ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 space-y-2 text-sm">
          <p className="flex items-center gap-2 font-bold text-green-800">
            <CheckCircle2 className="w-5 h-5" aria-hidden /> {t('planAdd.saved')}
          </p>
          <p className="text-green-900">
            {item.name} · {formatDate(saved.dateLabel)} · {mealTypeLabel(t, saved.mealType)}
          </p>
          <Button variant="outline" onClick={() => { onClose(); go('plan'); }}>
            {t('planAdd.viewPlan')}
          </Button>
        </div>
      ) : !detail?.plan ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm text-[#535665]">
          <p>{t('planAdd.noPlan')}</p>
          <Button loading={busy} loadingLabel={t('planAdd.generating')} onClick={ensurePlan}>
            {t('planAdd.generateFirst')}
          </Button>
        </div>
      ) : slots.length === 0 ? (
        <p className="text-sm text-[#B54708] font-semibold">{t('planAdd.noCompatibleSlot')}</p>
      ) : (
        <>
          <label className="block text-xs font-bold text-[#535665]">
            {t('planAdd.chooseSlot')}
            <select
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#FC8019] cursor-pointer min-h-[44px]"
            >
              <option value="">{t('planAdd.chooseSlotPh')}</option>
              {slots.map((s) => (
                <option key={s.mealSlotId} value={s.mealSlotId}>
                  {formatDate(s.dateLabel)} · {mealTypeLabel(t, s.mealType)} — {s.current}
                </option>
              ))}
            </select>
          </label>
          <Button loading={busy} loadingLabel={t('planAdd.saving')} disabled={!slotId} onClick={save} className="w-full">
            <span className="inline-flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4" aria-hidden /> {t('planAdd.save')}
            </span>
          </Button>
          <p className="text-[11px] text-[#686B78]">{t('planAdd.policyNote')}</p>
        </>
      )}
    </Modal>
  );
}
