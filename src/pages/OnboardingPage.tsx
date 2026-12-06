import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import type { RouteId } from '../app/router';
import { Button, PageHeader } from '../app/ui';
import { readSkippedSteps, writeSkippedSteps } from '../app/onboarding';

type Backend = ReturnType<typeof useBackend>;

interface Step {
  id: string;
  titleKey: string;
  bodyKey: string;
  ctaKey: string;
  route: RouteId;
  done: boolean;
  skippable: boolean;
  skipNoteKey?: string;
}

export function OnboardingPage({ backend, phase2, go, onDone }: {
  backend: Backend;
  phase2: Phase2;
  go: (id: RouteId) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [skipped, setSkipped] = useState<string[]>(readSkippedSteps);
  const dash = backend.dashboard;

  const skipStep = (id: string) => {
    setSkipped((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      writeSkippedSteps(next);
      return next;
    });
  };

  const steps: Step[] = [
    {
      id: 'profile', titleKey: 'onboard.stepProfileTitle', bodyKey: 'onboard.stepProfileBody',
      ctaKey: 'onboard.stepProfileCta', route: 'profile', done: !!dash?.hasProfile, skippable: false,
    },
    {
      id: 'prefs', titleKey: 'onboard.stepPrefsTitle', bodyKey: 'onboard.stepPrefsBody',
      ctaKey: 'onboard.stepPrefsCta', route: 'profile', done: !!dash?.hasPreferences, skippable: false,
    },
    {
      id: 'budget', titleKey: 'onboard.stepBudgetTitle', bodyKey: 'onboard.stepBudgetBody',
      ctaKey: 'onboard.stepBudgetCta', route: 'budget', done: !!dash?.hasBudget, skippable: true,
      skipNoteKey: 'onboard.skipBudgetNote',
    },
    {
      id: 'plan', titleKey: 'onboard.stepPlanTitle', bodyKey: 'onboard.stepPlanBody',
      ctaKey: 'onboard.stepPlanCta', route: 'plan',
      done: (dash?.plan?.currentApprovedVersion ?? 0) > 0, skippable: false,
    },
    {
      id: 'orders', titleKey: 'onboard.stepOrdersTitle', bodyKey: 'onboard.stepOrdersBody',
      ctaKey: 'onboard.stepOrdersCta', route: 'orders',
      done: phase2.orders.data.length > 0, skippable: true,
      skipNoteKey: 'onboard.skipOrdersNote',
    },
  ];

  const effective = steps.map((s) => ({ ...s, resolved: s.done || skipped.includes(s.id) }));
  const doneCount = effective.filter((s) => s.resolved).length;
  const allDone = doneCount === effective.length;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <PageHeader title={t('onboard.title')} subtitle={t('onboard.subtitle')} />
      <div className="flex items-center gap-3" role="img" aria-label={t('onboard.progress', { done: doneCount, total: effective.length })}>
        <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
          <div className="h-full rounded-full bg-[#FC8019] transition-all" style={{ width: `${Math.round((doneCount / effective.length) * 100)}%` }} />
        </div>
        <span className="text-xs font-bold tabular-nums text-[#535665]">{doneCount}/{effective.length}</span>
      </div>

      <ol className="space-y-3">
        {effective.map((step, i) => (
          <li key={step.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex gap-4">
            <span
              aria-hidden
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                step.resolved ? 'bg-[#1BA672] text-white' : 'bg-[#FFF4EB] text-[#C25305]'
              }`}
            >
              {step.resolved ? <Check className="w-4 h-4" /> : i + 1}
            </span>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{t(step.titleKey as 'onboard.title')}</h2>
                {step.resolved && (
                  <span className="text-[11px] font-bold text-[#1BA672]">{step.done ? t('onboard.done') : t('onboard.skipped')}</span>
                )}
              </div>
              <p className="text-xs text-[#686B78] leading-relaxed">{t(step.bodyKey as 'onboard.subtitle')}</p>
              {!step.resolved && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button variant="dark" onClick={() => go(step.route)}>
                    {t(step.ctaKey as 'onboard.stepProfileCta')} <ArrowRight className="w-4 h-4" aria-hidden />
                  </Button>
                  {step.skippable && (
                    <Button variant="ghost" onClick={() => skipStep(step.id)}>
                      {t('onboard.skipStep')}
                    </Button>
                  )}
                </div>
              )}
              {skipped.includes(step.id) && step.skipNoteKey && (
                <p className="text-[11px] text-[#B54708]">{t(step.skipNoteKey as 'onboard.skipBudgetNote')}</p>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col sm:flex-row gap-2">
        <Button variant={allDone ? 'primary' : 'outline'} onClick={onDone} className="flex-1">
          {allDone ? t('onboard.goDashboard') : t('onboard.later')}
        </Button>
      </div>
    </div>
  );
}
