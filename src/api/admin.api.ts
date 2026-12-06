import { api, get, post, postIdem, idemKey } from './client';
import type { AdminOverviewDto } from './phase2.types';

const patch = <T,>(path: string, body: unknown): Promise<T> => api<T>(path, { method: 'PATCH', body });

export const adminOverview = (signal?: AbortSignal) =>
  get<AdminOverviewDto>('/api/v1/admin/overview', signal);

export const adminList = (resource: string, params: Record<string, string> = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ items: Array<Record<string, unknown>>; total?: number }>(
    `/api/v1/admin/${resource}${qs ? `?${qs}` : ''}`, signal);
};

export const adminCreate = (resource: string, body: unknown) =>
  post<{ item: Record<string, unknown> }>(`/api/v1/admin/${resource}`, body);

export const adminPatch = (resource: string, id: string, body: unknown) =>
  patch<{ item: Record<string, unknown> }>(`/api/v1/admin/${resource}/${id}`, body);

export const adminTransitionBatch = (id: string, to: string) =>
  post(`/api/v1/admin/batches/${id}/transition`, { to });

export const adminForceVerify = (id: string, membershipId: string) =>
  post(`/api/v1/admin/batches/${id}/force-verify`, { membershipId });

export const adminResolvePayment = (id: string, scenario: 'SUCCESS' | 'FAILURE') =>
  post(`/api/v1/admin/payments/${id}/resolve`, { scenario });

export const adminRefund = (body: { paymentId: string; amountPaise: number; reasonCode: string }) =>
  postIdem('/api/v1/admin/refunds', body, idemKey());

export const adminPatchTicket = (id: string, body: { status?: string; message?: string }) =>
  patch(`/api/v1/admin/support-tickets/${id}`, body);

export const adminReplayJob = (id: string) =>
  post(`/api/v1/admin/jobs/${id}/replay`, {});
