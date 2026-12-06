import type { CampusSlot, MandateState } from '../domain/types';
import type { DeliverySlotDto, MandateDto } from '../api/phase2.types';

export type MandateUiState =
  | 'loading'
  | 'error'
  | 'none'
  | 'active-match'
  | 'active-other-method'
  | 'suspended';

/**
 * Single authority for mandate checkout UI. Uniqueness is per USER (contract B),
 * so an ACTIVE/SUSPENDED mandate on another method still blocks creation and
 * must be surfaced — never answered with a doomed Create button.
 */
/** Normalize the mandate→method reference (populated object or id string). */
export function mandateMethodId(mandate: MandateDto | null): string {
  if (!mandate) return '';
  const ref = mandate.paymentMethodId as unknown;
  if (typeof ref === 'string') return ref;
  if (ref && typeof ref === 'object' && '_id' in ref) return String((ref as { _id: unknown })._id);
  return '';
}

export interface MandateMethodLike {
  _id: string;
  nickname: string;
  methodType: string;
}

/**
 * Resolve the mandate's method display name: populated data first, then the
 * user's own method list. Returns null when the method is genuinely gone,
 * which callers must render as an explicit unavailable state.
 */
export function mandateMethodName(
  mandate: MandateDto | null,
  methods: MandateMethodLike[],
  typeLabel: (methodType: string) => string = (methodType) => methodType,
): string | null {
  if (!mandate) return null;
  const ref = mandate.paymentMethodId as unknown;
  if (ref && typeof ref === 'object' && '_id' in ref) {
    const nick = (ref as { nickname?: unknown }).nickname;
    const type = (ref as { methodType?: unknown }).methodType;
    if (typeof nick === 'string' && nick) {
      return typeof type === 'string' && type ? `${nick} · ${typeLabel(type)}` : nick;
    }
  }
  const id = mandateMethodId(mandate);
  const found = methods.find((m) => String(m._id) === id);
  return found ? `${found.nickname} · ${typeLabel(found.methodType)}` : null;
}

export function mandateUiState(args: {
  mandate: MandateDto | null;
  loading: boolean;
  error: string | null;
  methodId: string;
}): MandateUiState {
  const { mandate, loading, error, methodId } = args;
  if (loading) return 'loading';
  if (error && !mandate) return 'error';
  if (!mandate) return 'none';
  if (mandate.status === 'SUSPENDED') return 'suspended';
  if (mandate.status === 'ACTIVE') {
    return mandateMethodId(mandate) === String(methodId) ? 'active-match' : 'active-other-method';
  }
  // REVOKED/EXPIRED are history only and never block creation.
  return 'none';
}

export function mandateToLegacy(status: string | undefined): MandateState {
  if (status === 'ACTIVE') return 'ACTIVE';
  if (status === 'SUSPENDED') return 'PAUSED';
  if (status === 'REVOKED') return 'REVOKED';
  return 'CREATED';
}

export function deliverySlotsToCampusSlots(slots: DeliverySlotDto[]): CampusSlot[] {
  return slots.map((s) => ({
    id: s._id,
    label: `${s.serviceDate} ${s.mealType}`,
    startTime: s.startTime,
    endTime: s.endTime,
    cutoffTime: s.cutoffTime,
    dropPoint: '',
    minOrders: 1,
    maxOrders: s.maxCapacity,
    joinedCount: (s.batches || []).reduce((a, b) => a + (b.memberCount || 0), 0),
    feePaise: s.feePaise,
    individualFeePaise: s.feePaise,
    status: 'OPEN',
    eligibleRestaurants: [],
    userJoined: false,
  }));
}

export interface OrderTargetInput {
  plan: { plan: { _id: string } | null } | null;
  approvedMeals: Array<{ id: string; istDate: string; mealType: string; menuItemId: string; status: string }>;
  catalogById: Map<string, { name: string; pricePaise: number }>;
}

export interface OrderTarget {
  planId: string;
  mealSlotId: string;
  dateLabel: string;
  mealType: string;
  itemName: string;
  pricePaise: number;
}

export function orderTargetsFrom(input: OrderTargetInput, todayLabel: string, limit = 14): OrderTarget[] {
  const planId = input.plan?.plan?._id;
  if (!planId) return [];
  return input.approvedMeals
    .filter((m) => m.status === 'PLANNED' && m.menuItemId && m.istDate >= todayLabel)
    .map((m) => ({
      planId,
      mealSlotId: m.id,
      dateLabel: m.istDate,
      mealType: m.mealType,
      itemName: input.catalogById.get(m.menuItemId)?.name || m.menuItemId,
      pricePaise: input.catalogById.get(m.menuItemId)?.pricePaise || 0,
    }))
    .slice(0, limit);
}
