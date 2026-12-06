import { get, post, postIdem, idemKey } from './client';
import type { BatchDto, DeliverySlotDto, MembershipDto } from './phase2.types';

export const listSlots = (params: { date?: string; mealType?: string } = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
  return get<{ items: DeliverySlotDto[] }>(`/api/v1/campus-slots${qs ? `?${qs}` : ''}`, signal);
};

export const joinSlot = (slotId: string, orderId: string) =>
  postIdem<{ membership: MembershipDto; batch: BatchDto; rawCode: string | null }>(
    `/api/v1/campus-slots/${slotId}/join`, { orderId }, idemKey());

export const leaveSlot = (slotId: string, orderId: string) =>
  postIdem(`/api/v1/campus-slots/${slotId}/leave`, { orderId }, idemKey());

export const getBatch = (batchId: string, signal?: AbortSignal) =>
  get<{ batch: BatchDto; slot: DeliverySlotDto; membership: MembershipDto[] }>(`/api/v1/batches/${batchId}`, signal);

export const verifyPickup = (batchId: string, body: { orderId: string; code: string }) =>
  post<{ verified: boolean }>(`/api/v1/batches/${batchId}/verify-pickup`, body);

export const regenerateCode = (batchId: string, orderId: string) =>
  post<{ rawCode: string }>(`/api/v1/batches/${batchId}/regenerate-code`, { orderId });
