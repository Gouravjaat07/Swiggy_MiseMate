import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { Button, Field, inputCls, Modal } from '../app/ui';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function MealTimeEditor({ mealLabel, currentTime, otherCount, onClose, onSave }: {
  mealLabel: string;
  currentTime: string;
  otherCount: number;
  onClose: () => void;
  onSave: (time: string, applyToAll: boolean) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const [time, setTime] = useState(currentTime);
  const [applyToAll, setApplyToAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!TIME_RE.test(time)) {
      setError(t('plan.timeInvalid'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const ok = await onSave(time, applyToAll && otherCount > 0);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={t('plan.pickTime')} onClose={onClose}>
      <div className="flex items-center gap-2 text-sm text-[#535665]">
        <Clock className="w-4 h-4 text-[#FC8019]" aria-hidden />
        <span className="font-semibold text-[#171A29]">{mealLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{currentTime}</span>
      </div>
      <Field label={t('plan.pickTime')} error={error}>
        <input
          type="time"
          value={time}
          min="00:00"
          max="23:59"
          required
          disabled={saving}
          onChange={(e) => { setTime(e.target.value); setError(null); }}
          className={`${inputCls} font-mono tabular-nums`}
        />
      </Field>
      {otherCount > 0 && (
        <label className="flex items-start gap-2 text-xs text-[#535665] cursor-pointer">
          <input
            type="checkbox"
            checked={applyToAll}
            disabled={saving}
            onChange={(e) => setApplyToAll(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-orange-600 cursor-pointer"
          />
          <span>{t('plan.applyToAll', { count: otherCount, meal: mealLabel })}</span>
        </label>
      )}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
        <Button onClick={submit} loading={saving} loadingLabel={t('common.loading')}>{t('common.save')}</Button>
      </div>
    </Modal>
  );
}
