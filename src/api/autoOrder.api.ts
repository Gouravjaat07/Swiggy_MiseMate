import { get, post } from './client';
import type { AutoOrderSettingsDto } from './phase2.types';

export const getAutoOrder = (signal?: AbortSignal) =>
  get<{ settings: AutoOrderSettingsDto | null; pendingJobs: number }>('/api/v1/auto-order/settings', signal);

export const enableAutoOrder = (body: {
  mandateId: string; consentVersion: string; consentConfirmed: true;
  caps: { perOrderPaise: number; dailyPaise: number; weeklyPaise: number; monthlyPaise: number };
  paymentScenario?: 'SUCCESS' | 'FAILURE' | 'PENDING';
}) => post('/api/v1/auto-order/enable', body);

export const disableAutoOrder = (reason?: string) =>
  post('/api/v1/auto-order/disable', { reason });
