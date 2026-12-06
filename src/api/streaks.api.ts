import { get, post, postIdem, idemKey } from './client';
import type { RewardDto, StreakDto } from './phase2.types';

export const getStreaks = (signal?: AbortSignal) =>
  get<{
    streak: StreakDto; today: string; timeZone: string;
    events: Array<{ eventType: string; serviceDate: string; evidence: string }>;
    pauses: Array<{ serviceDate: string; status: string }>;
  }>('/api/v1/streaks', signal);

export const createPause = (body: { serviceDate: string; reason: string }) =>
  post('/api/v1/streaks/pauses', body);

export const selfReportMeal = (serviceDate: string) =>
  post('/api/v1/streaks/self-report', { serviceDate });

export const listRewards = (signal?: AbortSignal) =>
  get<{ streak: StreakDto; items: RewardDto[] }>('/api/v1/rewards', signal);

export const claimReward = (rewardId: string) =>
  postIdem(`/api/v1/rewards/${rewardId}/claim`, {}, idemKey());
