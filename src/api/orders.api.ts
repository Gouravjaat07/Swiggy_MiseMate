import { get, post, postIdem, idemKey } from './client';
import type { OrderDto, OrderEventDto } from './phase2.types';

export const listOrders = (params: { cursor?: string; limit?: string; status?: string; groupId?: string } = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
  return get<{ items: OrderDto[]; nextCursor: string | null }>(`/api/v1/orders${qs ? `?${qs}` : ''}`, signal);
};

export interface DirectOrderLine {
  menuItemId: string;
  quantity: number;
}

export interface DirectOrderContact {
  name: string;
  phone: string;
}

export interface DirectOrderAddress {
  label: 'HOSTEL' | 'HOME' | 'OTHER';
  house: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  landmark?: string;
  instructions?: string;
}

export const createOrder = (body: {
  planId: string; mealSlotId: string; deliveryMode: 'CAMPUS_SLOT' | 'STANDARD';
  deliverySlotId?: string; paymentMethodId: string; couponCode?: string; submissionMode?: 'NORMAL' | 'SIMULATE_TIMEOUT';
}) => postIdem<{ order: OrderDto; payment: unknown; pickupCode: string | null }>('/api/v1/orders', body, idemKey());

export const createDirectOrder = (body: {
  orderKind: 'DIRECT';
  lines: DirectOrderLine[];
  contact: DirectOrderContact;
  address?: DirectOrderAddress;
  deliveryMode: 'CAMPUS_SLOT' | 'STANDARD';
  deliverySlotId?: string; paymentMethodId: string; couponCode?: string;
}) => postIdem<{ order: OrderDto; payment: unknown; pickupCode: string | null }>('/api/v1/orders', body, idemKey());

export interface OrderGroupDto {
  orderGroupId: string;
  reference: string;
  restaurantCount: number;
  itemCount: number;
  subtotalPaise: number;
  feePaise: number;
  discountPaise: number;
  totalPaise: number;
  orders: OrderDto[];
  payments: unknown[];
  pickupCodes: Record<string, string>;
}

export const createGroupOrder = (body: {
  orderKind: 'DIRECT';
  lines: DirectOrderLine[];
  contact: DirectOrderContact;
  address?: DirectOrderAddress;
  deliveryMode: 'CAMPUS_SLOT' | 'STANDARD';
  deliverySlotId?: string; paymentMethodId: string; couponCode?: string;
}) => postIdem<{ group: OrderGroupDto }>('/api/v1/orders/group', body, idemKey());

export const getOrder = (id: string, signal?: AbortSignal) =>
  get<OrderDto & { payment: unknown }>(`/api/v1/orders/${id}`, signal);

export const getTimeline = (id: string, signal?: AbortSignal) =>
  get<{ order: OrderDto; events: OrderEventDto[] }>(`/api/v1/orders/${id}/timeline`, signal);

export const cancelOrder = (id: string) =>
  postIdem(`/api/v1/orders/${id}/cancel`, {}, idemKey());

export const advanceOrder = (id: string) =>
  post<{ order: OrderDto }>(`/api/v1/orders/${id}/advance`, {});

export const reconcileOrder = (id: string) =>
  post<{ order: OrderDto }>(`/api/v1/orders/${id}/reconcile`, {});
