import { get, post, postIdem, idemKey } from './client';
import type { SupportTicketDto } from './phase2.types';

export const listTickets = (signal?: AbortSignal) =>
  get<{ items: SupportTicketDto[]; total: number; page: number }>('/api/v1/support-tickets', signal);

export const createTicket = (body: { category: string; subject: string; message: string }) =>
  postIdem<{ item: SupportTicketDto }>('/api/v1/support-tickets', body, idemKey());

export const getTicket = (id: string, signal?: AbortSignal) =>
  get<{ item: SupportTicketDto }>(`/api/v1/support-tickets/${id}`, signal);

export const replyTicket = (id: string, message: string) =>
  post<{ item: SupportTicketDto }>(`/api/v1/support-tickets/${id}/replies`, { message });
