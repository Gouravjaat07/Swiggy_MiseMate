import {
  BatchState,
  OrderState,
  StreakDay,
  UnitEconomicsInputs,
  UnitEconomicsOutputs,
} from './types';

/**
 * Table-driven Order State Machine (Ch. 28.3 & Ch. 35)
 */
export const ORDER_TRANSITIONS: Record<OrderState, OrderState[]> = {
  PLANNED: ['VALIDATING', 'CANCELLED'],
  VALIDATING: ['READY_TO_SUBMIT', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE', 'VALIDATION_FAILED', 'PAYMENT_FAILED'],
  READY_TO_SUBMIT: ['SUBMITTING', 'CANCELLED', 'PAYMENT_FAILED'],
  SUBMITTING: ['CONFIRMED', 'SUBMISSION_UNKNOWN', 'RESTAURANT_UNAVAILABLE'],
  SUBMISSION_UNKNOWN: ['CONFIRMED', 'VALIDATION_FAILED', 'EXPIRED'],
  CONFIRMED: ['PREPARING', 'CANCEL_REQUESTED'],
  PREPARING: ['READY', 'CANCEL_REQUESTED'],
  READY: ['PICKED_UP'],
  PICKED_UP: ['DELIVERED'],
  DELIVERED: [],
  CANCEL_REQUESTED: ['CANCELLED', 'PREPARING'],
  CANCELLED: ['REFUND_PENDING'],
  VALIDATION_FAILED: [],
  PAYMENT_FAILED: ['REFUND_PENDING'],
  RESTAURANT_UNAVAILABLE: ['REFUND_PENDING'],
  ITEM_UNAVAILABLE: [],
  REFUND_PENDING: ['REFUNDED'],
  REFUNDED: [],
  EXPIRED: ['REFUND_PENDING'],
};

export function canTransitionOrder(from: OrderState, to: OrderState): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Table-driven Campus Batch State Machine (Ch. 35)
 */
export const BATCH_TRANSITIONS: Record<BatchState, BatchState[]> = {
  OPEN: ['CLOSING'],
  CLOSING: ['CANCELLED', 'AWAITING_RESTAURANTS'],
  CANCELLED: [],
  AWAITING_RESTAURANTS: ['LOCKED', 'PARTIAL', 'CANCELLED'],
  LOCKED: ['RIDER_ASSIGNED'],
  PARTIAL: ['RIDER_ASSIGNED'],
  RIDER_ASSIGNED: ['PICKING_UP'],
  PICKING_UP: ['AT_DROP_POINT'],
  AT_DROP_POINT: ['COMPLETED', 'PARTIALLY_COMPLETED'],
  COMPLETED: [],
  PARTIALLY_COMPLETED: [],
};

export function canTransitionBatch(from: BatchState, to: BatchState): boolean {
  return BATCH_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Order-independent, idempotent streak computation (Ch. 14.1 & 14.4).
 * PAUSED and EXCUSED days neither increment nor break the streak.
 */
export function computeStreakFromDays(days: StreakDay[]): { current: number; best: number } {
  const sorted = [...days].sort((a, b) => a.istDate.localeCompare(b.istDate));
  let current = 0;
  let best = 0;

  for (const day of sorted) {
    if (day.status === 'COMPLETE') {
      current += 1;
      if (current > best) best = current;
    } else if (day.status === 'BROKEN') {
      current = 0;
    }
    // PAUSED, EXCUSED, OPEN preserve current streak without incrementing
  }

  return { current, best };
}

/**
 * Unit Economics Model from Chapter 50 (exact formulas).
 */
export const ECONOMICS_SCENARIOS: Record<'conservative' | 'base' | 'upside', UnitEconomicsInputs> = {
  conservative: {
    ordersPerStudentPerMonth: 30,
    incrementalShare: 0.3,
    aovInr: 220,
    commissionRate: 0.18,
    individualDeliveryFeeInr: 30,
    campusFeeInr: 20,
    individualDeliveryCostInr: 60,
    campusBatchCostInr: 320,
    batchSize: 6,
    campusSlotShare: 0.4,
    rewardCostPerOrderInr: 4,
    paymentCostPctGmv: 0.005,
    supportCostPerOrderInr: 4,
    aiCostPerOrderInr: 1.0,
    nightWaiverIncidence: 0.1,
    waiverAmountInr: 15,
    activeStudentsPerCampus: 320,
    fixedCampusOpexInr: 60000,
  },
  base: {
    ordersPerStudentPerMonth: 45,
    incrementalShare: 0.5,
    aovInr: 250,
    commissionRate: 0.2,
    individualDeliveryFeeInr: 30,
    campusFeeInr: 20,
    individualDeliveryCostInr: 55,
    campusBatchCostInr: 320,
    batchSize: 10,
    campusSlotShare: 0.5,
    rewardCostPerOrderInr: 3,
    paymentCostPctGmv: 0.005,
    supportCostPerOrderInr: 3,
    aiCostPerOrderInr: 0.8,
    nightWaiverIncidence: 0.1,
    waiverAmountInr: 15,
    activeStudentsPerCampus: 320,
    fixedCampusOpexInr: 60000,
  },
  upside: {
    ordersPerStudentPerMonth: 60,
    incrementalShare: 0.65,
    aovInr: 270,
    commissionRate: 0.22,
    individualDeliveryFeeInr: 30,
    campusFeeInr: 20,
    individualDeliveryCostInr: 55,
    campusBatchCostInr: 320,
    batchSize: 15,
    campusSlotShare: 0.6,
    rewardCostPerOrderInr: 2.5,
    paymentCostPctGmv: 0.005,
    supportCostPerOrderInr: 2.5,
    aiCostPerOrderInr: 0.6,
    nightWaiverIncidence: 0.1,
    waiverAmountInr: 15,
    activeStudentsPerCampus: 320,
    fixedCampusOpexInr: 60000,
  },
};

export function calculateUnitEconomics(input: UnitEconomicsInputs): UnitEconomicsOutputs {
  const s = input.campusSlotShare;
  const feeRevenuePerOrder = (1 - s) * input.individualDeliveryFeeInr + s * input.campusFeeInr;
  const deliveryCostPerOrder =
    (1 - s) * input.individualDeliveryCostInr + s * (input.campusBatchCostInr / Math.max(input.batchSize, 1));
  const paymentCost = input.aovInr * input.paymentCostPctGmv;
  const waiverCost = input.nightWaiverIncidence * input.waiverAmountInr;

  const contributionPerOrder =
    input.aovInr * input.commissionRate +
    feeRevenuePerOrder -
    deliveryCostPerOrder -
    paymentCost -
    input.supportCostPerOrderInr -
    input.aiCostPerOrderInr -
    input.rewardCostPerOrderInr -
    waiverCost;

  const baselineContributionPerOrder =
    input.aovInr * input.commissionRate +
    input.individualDeliveryFeeInr -
    input.individualDeliveryCostInr -
    paymentCost -
    input.supportCostPerOrderInr;

  const incrementalOrdersPerMonth = input.ordersPerStudentPerMonth * input.incrementalShare;
  const cannibalisedOrdersPerMonth = input.ordersPerStudentPerMonth * (1 - input.incrementalShare);

  const contributionFromIncremental = incrementalOrdersPerMonth * contributionPerOrder;
  const deltaOnCannibalised = cannibalisedOrdersPerMonth * (contributionPerOrder - baselineContributionPerOrder);
  const netMonthlyContributionPerStudent = contributionFromIncremental + deltaOnCannibalised;
  const campusMonthlyNet = netMonthlyContributionPerStudent * input.activeStudentsPerCampus;

  const breakEvenStudents =
    netMonthlyContributionPerStudent > 0
      ? Math.ceil(input.fixedCampusOpexInr / netMonthlyContributionPerStudent)
      : null;

  return {
    monthlyGmvPerStudent: Math.round(input.ordersPerStudentPerMonth * input.aovInr),
    feeRevenuePerOrder: Number(feeRevenuePerOrder.toFixed(2)),
    deliveryCostPerOrder: Number(deliveryCostPerOrder.toFixed(2)),
    contributionPerOrder: Number(contributionPerOrder.toFixed(1)),
    baselineContributionPerOrder: Number(baselineContributionPerOrder.toFixed(1)),
    incrementalOrdersPerMonth: Number(incrementalOrdersPerMonth.toFixed(1)),
    contributionFromIncremental: Math.round(contributionFromIncremental),
    deltaOnCannibalised: Math.round(deltaOnCannibalised),
    netMonthlyContributionPerStudent: Math.round(netMonthlyContributionPerStudent),
    campusMonthlyNet: Math.round(campusMonthlyNet),
    breakEvenStudents,
  };
}
