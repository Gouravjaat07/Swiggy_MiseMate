// Phase 2 DTOs. Money is integer paise; everything simulated is flagged.

export interface PaymentMethodDto {
  _id: string;
  methodType: 'DEMO_WALLET' | 'DEMO_UPI';
  nickname: string;
  maskedSuffix: string;
  status: string;
  simulated: boolean;
}

export interface MandateDto {
  _id: string;
  // The backend populates this reference: it may arrive as an id string or
  // as the populated method object. Always normalize via mandateMethodId().
  paymentMethodId: string | { _id: string; nickname?: string; methodType?: string };
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED' | 'EXPIRED';
  dailyCapPaise: number;
  weeklyCapPaise: number;
  monthlyCapPaise: number;
  perOrderCapPaise: number;
  consentVersion: string;
  consentedAt: string;
  simulated: boolean;
}

export interface MockPaymentDto {
  _id: string;
  orderId: string;
  reference: string;
  status: string;
  amountPaise: number;
  scenario: string;
  settledAt: string | null;
  failureCode: string;
  simulated: boolean;
  createdAt: string;
}

export interface OrderLineDto {
  menuItemId: string;
  name: string;
  restaurantName: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface OrderDto {
  _id: string;
  id: string;
  reference: string;
  orderKind?: 'PLAN' | 'DIRECT';
  planId: string | null;
  mealSlotId: string;
  lines?: OrderLineDto[];
  contactSnapshot?: { name: string; phone: string } | null;
  addressSnapshot?: {
    label: string; house: string; street: string; locality: string;
    city: string; state: string; postalCode: string; landmark?: string; instructions?: string;
  } | null;
  serviceDate: string;
  mealType: string;
  restaurantId: string;
  deliverySlotId: string | null;
  batchId: string | null;
  itemSnapshot: { name: string; restaurantName: string; pricePaise: number };
  unitPricePaise: number;
  quantity: number;
  feePaise: number;
  discountPaise: number;
  totalPaise: number;
  deliveryMode: 'CAMPUS_SLOT' | 'STANDARD';
  orderSource: string;
  status: string;
  paymentId: string | null;
  payment?: MockPaymentDto | null;
  simulated: boolean;
  provider: string;
  orderGroupId?: string | null;
  restaurantLocation?: { lat: number; lng: number } | null;
  restaurantDisplayName?: string;
  pickupLocation?: { lat: number; lng: number } | null;
  pickupName?: string;
  campusLocation?: { lat: number; lng: number } | null;
  createdAt: string;
}

export interface OrderEventDto {
  _id: string;
  fromState: string;
  toState: string;
  actorType: string;
  eventType: string;
  message: string;
  createdAt: string;
}

export interface DeliverySlotDto {
  _id: string;
  campusId: string;
  serviceDate: string;
  mealType: string;
  startTime: string;
  endTime: string;
  cutoffTime: string;
  feePaise: number;
  maxCapacity: number;
  status: string;
  batches: Array<{ batchId: string; restaurantId: string; state: string; memberCount: number; capacity: number }>;
}

export interface BatchDto {
  _id: string;
  slotId: string;
  restaurantId: string;
  state: string;
  capacity: number;
  memberCount: number;
  cutoffAt: string;
}

export interface MembershipDto {
  _id: string;
  batchId: string;
  slotId: string;
  orderId: string | null;
  status: string;
  joinedAt: string;
}

export interface AutoOrderSettingsDto {
  _id: string;
  enabled: boolean;
  mandateId: string | null;
  consentVersion: string;
  perOrderCapPaise: number | null;
  dailyCapPaise: number | null;
  weeklyCapPaise: number | null;
  monthlyCapPaise: number | null;
  paymentScenario: string;
}

export interface StreakDto {
  current: number;
  best: number;
  lastServiceDate: string;
}

export interface StreakDayDto {
  date: string;
  status: 'COMPLETE' | 'PAUSED' | 'MISSED';
  evidence: string;
}

export interface RewardDto {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  milestoneDays: number;
  rewardType: string;
  discountPaise: number;
  minOrderPaise: number;
  validTo: string | null;
  eligible: boolean;
  claimed: unknown | null;
}

export interface NotificationDto {
  _id: string;
  eventType: string;
  translationKey: string;
  params: Record<string, string>;
  refType: string;
  refId: string;
  readAt: string | null;
  createdAt: string;
}

export interface SupportTicketDto {
  _id: string;
  category: string;
  subject: string;
  status: string;
  messages: Array<{ authorType: string; body: string; at: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewDto {
  demo: boolean;
  users: number;
  campuses: number;
  restaurants: number;
  menuItems: number;
  orders: number;
  paymentsByStatus: Record<string, number>;
  activeMandates: number;
  openSlots: number;
  batchesByState: Record<string, number>;
  openTickets: number;
  rewardClaims: number;
  jobsByState: Record<string, number>;
  outboxPending: number;
  simulatedOrderTotalsPaise: number;
}
