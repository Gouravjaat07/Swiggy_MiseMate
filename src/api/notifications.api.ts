import { api, get } from './client';
import type { NotificationDto } from './phase2.types';

export const listNotifications = (params: { unread?: string } = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ items: NotificationDto[]; total: number; page: number; unread: number }>(
    `/api/v1/notifications${qs ? `?${qs}` : ''}`, signal);
};

export const markRead = (id: string) =>
  api(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });

export const markAllRead = () =>
  api('/api/v1/notifications/read-all', { method: 'PATCH' });
