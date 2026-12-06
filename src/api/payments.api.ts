import { get, post, postIdem, idemKey } from './client';
import type { MandateDto, MockPaymentDto, PaymentMethodDto } from './phase2.types';

export const listMethods = (signal?: AbortSignal) =>
  get<{ items: PaymentMethodDto[] }>('/api/v1/payments/methods', signal);

export const createMethod = (body: { methodType: 'DEMO_WALLET' | 'DEMO_UPI'; nickname: string }) =>
  post<{ item: PaymentMethodDto }>('/api/v1/payments/methods', body);

export const currentMandate = (signal?: AbortSignal) =>
  get<{ item: MandateDto | null }>('/api/v1/payments/mandates/current', signal);

export const createMandate = (body: {
  paymentMethodId: string; dailyCapPaise: number; weeklyCapPaise: number;
  monthlyCapPaise: number; perOrderCapPaise: number; consentVersion: string; consentConfirmed: true;
}) => post<{ item: MandateDto }>('/api/v1/payments/mandates', body);

export const mandateAction = (id: string, action: 'revoke' | 'suspend' | 'activate', reason?: string) =>
  post<{ item: MandateDto }>(`/api/v1/payments/mandates/${id}/${action}`, { reason });

export const paymentHistory = (signal?: AbortSignal) =>
  get<{ items: MockPaymentDto[]; total: number; page: number }>('/api/v1/payments/history', signal);

export const simulatePayment = (id: string, scenario: 'SUCCESS' | 'FAILURE') =>
  post<{ item: MockPaymentDto }>(`/api/v1/payments/${id}/simulate`, { scenario });

export const refundPayment = (id: string, body: { amountPaise: number; reasonCode: string }) =>
  postIdem(`/api/v1/payments/${id}/refund-simulate`, body, idemKey());
