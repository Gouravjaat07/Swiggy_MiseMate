import React, { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import { rupeesToPaise, paiseToRupeesText } from '../app/money';
import { Button, Card, Field, Money, PageHeader, SegmentedTabs } from '../app/ui';
import { PaymentsSection } from './PaymentsPage';

type Backend = ReturnType<typeof useBackend>;

type CapsKey = 'dailyPaise' | 'weeklyPaise' | 'monthlyPaise' | 'perMealPaise';

const FIELDS: Array<{ key: CapsKey; labelKey: string; hintKey: string }> = [
  { key: 'monthlyPaise', labelKey: 'budget.monthly', hintKey: 'budget.monthlyHint' },
  { key: 'weeklyPaise', labelKey: 'budget.weekly', hintKey: 'budget.weeklyHint' },
  { key: 'dailyPaise', labelKey: 'budget.daily', hintKey: 'budget.dailyHint' },
  { key: 'perMealPaise', labelKey: 'budget.perMeal', hintKey: 'budget.perMealHint' },
];

export function BudgetPage({ backend, phase2 }: { backend: Backend; phase2: Phase2 }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'budget' | 'payments'>('budget');
  const [values, setValues] = useState<Record<CapsKey, string>>({ dailyPaise: '', weeklyPaise: '', monthlyPaise: '', perMealPaise: '' });
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [savedTick, setSavedTick] = useState(0);

  useEffect(() => {
    const b = backend.budget;
    if (!b) return;
    setValues({
      dailyPaise: paiseToRupeesText(b.dailyPaise),
      weeklyPaise: paiseToRupeesText(b.weeklyPaise),
      monthlyPaise: paiseToRupeesText(b.monthlyPaise),
      perMealPaise: paiseToRupeesText(b.perMealPaise),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend.budget?._id, savedTick === 0]);

  if (backend.status === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true">
        <PageHeader title={t('budget.title')} subtitle={t('budget.subtitle')} />
        <div className="h-48 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    );
  }

  const dashboardBudget = backend.dashboard?.budget ?? null;
  const planned = dashboardBudget?.plannedSpendPaise ?? null;

  const save = async () => {
    setFieldError(null);
    const body: Record<CapsKey, number | null> = { dailyPaise: null, weeklyPaise: null, monthlyPaise: null, perMealPaise: null };
    for (const f of FIELDS) {
      const raw = values[f.key].trim();
      if (raw === '') continue;
      const paise = rupeesToPaise(raw);
      if (paise === null) {
        setFieldError(t('budget.badAmount'));
        return;
      }
      body[f.key] = paise;
    }
    await backend.saveBudget(body);
    setSavedTick((n) => n + 1);
  };

  const bar = (used: number | null, cap: number | null) => {
    if (used === null || cap === null || cap <= 0) return null;
    const pct = Math.min(100, Math.round((used / cap) * 100));
    const over = used > cap;
    return (
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={`${pct}%`}>
        <div className={`h-full rounded-full ${over ? 'bg-[#D92D20]' : pct > 80 ? 'bg-[#FC8019]' : 'bg-[#1BA672]'}`} style={{ width: `${pct}%` }} />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('budget.title')}
        subtitle={t('budget.subtitle')}
        actions={(
          <SegmentedTabs
            label={t('budget.tabsLabel')}
            value={tab}
            onChange={(id) => setTab(id as 'budget' | 'payments')}
            options={[
              { id: 'budget', label: t('budget.tabBudget') },
              { id: 'payments', label: t('budget.tabPayments') },
            ]}
          />
        )}
      />
      {tab === 'payments' ? (
        <PaymentsSection phase2={phase2} />
      ) : (
      <>
      {backend.actionError && (
        <div role="alert" className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {backend.actionError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#171A29] inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#FC8019]" aria-hidden />
              {t('budget.limitsTitle')}
            </h2>
            <p className="text-xs text-[#686B78]">{t('budget.limitsHint')}</p>
          </div>
          <div className="space-y-3">
            {FIELDS.map((f) => (
              <Field key={f.key} label={t(f.labelKey as 'budget.monthly')} hint={t(f.hintKey as 'budget.monthlyHint')}>
                <input
                  value={values[f.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  inputMode="decimal"
                  placeholder={t('budget.blankMeansNoCap')}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white tabular-nums"
                />
              </Field>
            ))}
            {fieldError && (
              <p role="alert" className="text-xs font-semibold text-[#D92D20]">
                {fieldError}
              </p>
            )}
            <Button onClick={save} loading={backend.actionBusy} loadingLabel={t('budget.saving')}>
              {t('common.save')}
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#171A29] inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#1BA672]" aria-hidden />
              {t('budget.spendTitle')}
            </h2>
            <p className="text-xs text-[#686B78]">{t('budget.spendHint')}</p>
          </div>
          {!dashboardBudget ? (
            <div className="rounded-2xl bg-[#F5F6F8] border border-slate-200/80 p-5 text-center space-y-1.5">
              <h3 className="text-sm font-bold text-[#171A29]">{t('budget.spendEmptyTitle')}</h3>
              <p className="text-xs text-[#686B78]">{t('budget.spendEmptyBody')}</p>
            </div>
          ) : (
            <dl className="space-y-4 mt-1">
              {(
                [
                  { labelKey: 'budget.monthly', cap: dashboardBudget.monthlyPaise },
                  { labelKey: 'budget.weekly', cap: dashboardBudget.weeklyPaise },
                  { labelKey: 'budget.daily', cap: dashboardBudget.dailyPaise },
                ] as const
              ).map((row) => (
                <div key={row.labelKey} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <dt className="font-semibold text-[#282C3F]">{t(row.labelKey)}</dt>
                    <dd className="tabular-nums">
                      <Money paise={planned} /> <span className="text-[#686B78]">/ <Money paise={row.cap} /></span>
                    </dd>
                  </div>
                  {bar(planned, row.cap)}
                </div>
              ))}
              <div className="flex items-baseline justify-between text-sm pt-1 border-t border-slate-100">
                <dt className="font-semibold text-[#282C3F]">{t('budget.perMeal')}</dt>
                <dd>
                  <Money paise={dashboardBudget.perMealPaise} />
                </dd>
              </div>
            </dl>
          )}
          <div className="rounded-xl bg-[#F5F6F8] p-3 text-xs text-[#535665] space-y-1.5">
            <p className="font-bold text-[#171A29] inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-[#FC8019]" aria-hidden /> {t('budget.howItWorksTitle')}
            </p>
            <p>{t('budget.howPlanned')}</p>
            <p>{t('budget.howExceeded')}</p>
            <p>{t('budget.howChange')}</p>
          </div>
        </Card>
      </div>
      </>
      )}
    </div>
  );
}
