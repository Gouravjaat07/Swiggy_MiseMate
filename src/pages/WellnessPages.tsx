import React, { useState } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useBackend } from '../hooks/useBackend';
import type { Phase2 } from '../hooks/usePhase2';
import { PageHeader } from '../app/ui';
import { NutritionAndStreaksView } from '../components/NutritionAndStreaksView';

type Backend = ReturnType<typeof useBackend>;

interface SharedProps {
  backend: Backend;
  phase2: Phase2;
  showToast: (msg: string) => void;
}

function useNutritionCallbacks({ backend, showToast }: SharedProps) {
  const { t } = useTranslation();
  return {
    t,
    recommendations: backend.recommendations,
    onApproveRecommendation: (id: string) => {
      backend.approveRecommendation(id).then(() => showToast(t('toast.recommendationAdded')));
    },
    onDismissRecommendation: (id: string) => {
      backend.dismissRecommendation(id).then(() => showToast(t('toast.recommendationDismissed')));
    },
  };
}

export function NutritionPage(props: SharedProps) {
  const { t } = useTranslation();
  const { backend, phase2 } = props;
  const cb = useNutritionCallbacks(props);
  const [lowCoverageDemo, setLowCoverageDemo] = useState(false);
  return (
    <div className="space-y-5">
      <PageHeader title={t('nutrition.pageTitle')} subtitle={t('nutrition.pageSubtitle')} />
      <NutritionAndStreaksView
        persona={backend.persona}
        metrics={backend.metrics}
        lowCoverageDemo={lowCoverageDemo}
        onToggleLowCoverageDemo={() => setLowCoverageDemo((v) => !v)}
        recommendations={cb.recommendations}
        onApproveRecommendation={cb.onApproveRecommendation}
        onDismissRecommendation={cb.onDismissRecommendation}
        serverStreak={phase2.streak.data ? { current: phase2.streak.data.streak.current, best: phase2.streak.data.streak.best, days: phase2.streak.data.days } : null}
        serverRewards={phase2.rewards.data.map((r) => ({ id: r.id, code: r.code, title: r.title, subtitle: r.subtitle, milestoneDays: r.milestoneDays, rewardType: r.rewardType, discountPaise: r.discountPaise, minOrderPaise: r.minOrderPaise, validTo: r.validTo, eligible: r.eligible, claimed: r.claimed }))}
        onClaimReward={(id) => { phase2.claimReward(id); }}
        onPauseDay={(date, reason) => { phase2.pauseStreak(date, reason); }}
        onSelfReport={() => { phase2.selfReport(new Date().toISOString().slice(0, 10)); }}
        streakBusy={phase2.busy}
        sections={['nutrition', 'streaks']}
      />
    </div>
  );
}

export function RewardsPage(props: SharedProps) {
  const { t } = useTranslation();
  const { backend, phase2 } = props;
  const cb = useNutritionCallbacks(props);
  return (
    <div className="space-y-5">
      <PageHeader title={t('rewards.pageTitle')} subtitle={t('rewards.pageSubtitle')} />
      <NutritionAndStreaksView
        persona={backend.persona}
        metrics={backend.metrics}
        lowCoverageDemo={false}
        onToggleLowCoverageDemo={() => {}}
        recommendations={cb.recommendations}
        onApproveRecommendation={cb.onApproveRecommendation}
        onDismissRecommendation={cb.onDismissRecommendation}
        serverStreak={phase2.streak.data ? { current: phase2.streak.data.streak.current, best: phase2.streak.data.streak.best, days: phase2.streak.data.days } : null}
        serverRewards={phase2.rewards.data.map((r) => ({ id: r.id, code: r.code, title: r.title, subtitle: r.subtitle, milestoneDays: r.milestoneDays, rewardType: r.rewardType, discountPaise: r.discountPaise, minOrderPaise: r.minOrderPaise, validTo: r.validTo, eligible: r.eligible, claimed: r.claimed }))}
        onClaimReward={(id) => { phase2.claimReward(id); }}
        onPauseDay={(date, reason) => { phase2.pauseStreak(date, reason); }}
        onSelfReport={() => { phase2.selfReport(new Date().toISOString().slice(0, 10)); }}
        streakBusy={phase2.busy}
        sections={['rewards']}
      />
    </div>
  );
}
