export type DietType = 'VEG' | 'VEGAN' | 'EGGETARIAN' | 'NON_VEG' | 'JAIN';

export type MealType = 'BREAKFAST' | 'LUNCH' | 'EVENING' | 'DINNER' | 'LATE_NIGHT';

export type NutritionQuality = 'MEASURED' | 'ESTIMATED' | 'RESTAURANT_DECLARED' | 'UNKNOWN';

export type FoodGroup =
  | 'cereals'
  | 'pulses'
  | 'vegetables'
  | 'dairy'
  | 'animal_protein'
  | 'fruits';

export type PlannedMealStatus =
  | 'PLANNED'
  | 'LOCKED'
  | 'ORDERED'
  | 'SKIPPED'
  | 'CANCELLED'
  | 'NEEDS_ATTENTION'
  | 'FAILED'
  | 'COMPLETED';

export type PlannedMealOutcome =
  | 'FOLLOWED'
  | 'FOLLOWED_MESS'
  | 'EXCUSED_PROTECTED'
  | 'PAUSED'
  | 'SKIPPED'
  | 'MISSED'
  | null;

export type OrderState =
  | 'PLANNED'
  | 'VALIDATING'
  | 'READY_TO_SUBMIT'
  | 'SUBMITTING'
  | 'SUBMISSION_UNKNOWN'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'CANCEL_REQUESTED'
  | 'CANCELLED'
  | 'VALIDATION_FAILED'
  | 'PAYMENT_FAILED'
  | 'RESTAURANT_UNAVAILABLE'
  | 'ITEM_UNAVAILABLE'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'EXPIRED';

export type BatchState =
  | 'OPEN'
  | 'CLOSING'
  | 'CANCELLED'
  | 'AWAITING_RESTAURANTS'
  | 'LOCKED'
  | 'PARTIAL'
  | 'RIDER_ASSIGNED'
  | 'PICKING_UP'
  | 'AT_DROP_POINT'
  | 'COMPLETED'
  | 'PARTIALLY_COMPLETED';

export type MandateState =
  | 'CREATED'
  | 'PENDING_AUTH'
  | 'ACTIVE'
  | 'FAILED'
  | 'PAUSED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'SUSPENDED';

export interface NutritionFact {
  foodKey: string;
  datasetVersion: string;
  energyKcal: number | null;
  carbG: number | null;
  proteinG: number | null;
  fatG: number | null;
  fibreG: number | null;
  quality: NutritionQuality;
  sourceLabel: string;
  foodGroups: FoodGroup[];
  fried: boolean;
  grainRole?: string;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  cuisine: string;
  mealTypes: MealType[];
  pricePaise: number;
  diet: DietType;
  veg: boolean;
  allergens: {
    declared: string[];
    mayContain: string[];
    known: boolean;
  };
  available: boolean;
  prepMin: number;
  rating: number;
  nutrition: NutritionFact;
  dishKind: 'dosa' | 'thali' | 'bowl' | 'wrap' | 'biryani' | 'sandwich' | 'wok' | 'idli' | 'roti';
  seedKey?: string;
}

export interface StudentPersona {
  id: string;
  name: string;
  age: number;
  program: string;
  residence: string;
  campusName: string;
  dropPoint: string;
  diet: DietType;
  allergens: string[];
  monthlyBudgetPaise: number;
  weeklyBudgetPaise: number;
  perMealCeilingPaise: number;
  proteinTargetG: number;
  messDays: number[]; // 0=Mon..6=Sun
  goal: string;
  fear: string;
}

export interface PlannedMeal {
  id: string;
  dayIndex: number; // 0=Mon..6=Sun
  istDate: string;
  dayLabel: string;
  mealType: MealType;
  targetTime: string;
  latestAcceptableTime: string;
  menuItemId: string;
  status: PlannedMealStatus;
  outcome: PlannedMealOutcome;
  useCampusSlot: boolean;
  slotId?: string;
  reason?: string;
}

export interface ScheduleVersion {
  versionNumber: number;
  state: 'DRAFT' | 'APPROVED' | 'SUPERSEDED' | 'REJECTED';
  source: 'USER' | 'AI' | 'NUTRITION_AGENT';
  createdAt: string;
  meals: PlannedMeal[];
  notes?: string;
}

export interface PolicyViolation {
  mealId: string;
  code:
    | 'ALLERGEN_CONFLICT'
    | 'ALLERGEN_UNKNOWN'
    | 'DIET_CONFLICT'
    | 'MEAL_BUDGET_EXCEEDED'
    | 'WEEKLY_BUDGET_EXCEEDED'
    | 'ITEM_UNAVAILABLE'
    | 'REPEAT_LIMIT_EXCEEDED';
  message: string;
}

export interface PlanValidationResult {
  ok: boolean;
  violations: PolicyViolation[];
  totalWeeklyPaise: number;
  avgPerMealPaise: number;
}

export interface SimulatedOrder {
  id: string;
  plannedMealId: string;
  istDate: string;
  mealType: MealType;
  itemName: string;
  restaurantName: string;
  mode: 'SIMULATED';
  state: OrderState;
  itemsPaise: number;
  feesPaise: number;
  discountPaise: number;
  totalPaise: number;
  idempotencyKey: string;
  providerRef: string;
  slotId?: string;
  pickupCode?: string;
  timeline: Array<{ state: OrderState; at: string; note: string }>;
}

export interface CampusSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  cutoffTime: string;
  dropPoint: string;
  minOrders: number;
  maxOrders: number;
  joinedCount: number;
  feePaise: number;
  individualFeePaise: number;
  status: BatchState;
  eligibleRestaurants: string[];
  userJoined: boolean;
  pickupCode?: string;
}

export interface HistoricalMealRecord {
  id: string;
  istDate: string;
  mealType: MealType;
  menuItemId: string;
  outcome: 'FOLLOWED' | 'FOLLOWED_MESS' | 'SKIPPED' | 'MISSED' | 'EXCUSED_PROTECTED' | 'PAUSED';
  paidPaise: number;
}

export interface DiversityMetrics {
  totalMeals: number;
  dishRepeatRate: number;
  topDishName: string;
  topDishCount: number;
  restaurantConcentration: number;
  topRestaurantName: string;
  cuisineEntropy: number; // 0 to 1 normalized
  foodGroupDiversityScore: number; // 0 to 100
  friedShare: number; // 0 to 1
  macroCoverage: number; // 0 to 1
  avgDailyEnergyKcal: number | null;
  avgDailyProteinG: number | null;
  avgDailyCarbG: number | null;
  avgDailyFatG: number | null;
  hasEnoughMacroData: boolean;
}

export interface NutritionRecommendation {
  id: string;
  trigger: string;
  factId: string;
  headline: string;
  explanation: string;
  fromItemId: string;
  fromItemName: string;
  toItemId: string;
  toItemName: string;
  toRestaurantName: string;
  costDeltaPaise: number;
  proteinDeltaG: number | null;
  quality: NutritionQuality;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface StreakDay {
  istDate: string;
  dayShort: string;
  status: 'COMPLETE' | 'BROKEN' | 'PAUSED' | 'EXCUSED' | 'OPEN';
  note?: string;
}

export interface RewardMilestone {
  days: number;
  rewardType: 'BADGE' | 'COUPON' | 'OFFER' | 'FEE_BENEFIT' | 'PREMIUM';
  title: string;
  subtitle: string;
  couponCode?: string;
  discountPaise?: number;
  minOrderPaise?: number;
  expiresInDays?: number;
}

export interface DevelopmentPhase {
  id: string;
  phaseNumber: number;
  partId: string;
  title: string;
  duration: string;
  criticalPath: boolean;
  parallelTrack?: string;
  objectives: string;
  prerequisites: string[];
  coreFeatures: string[];
  requirementIds: string[];
  backendModules: string[];
  deliverables: string[];
  exitGate: string;
  primaryRisk: string;
  tasks: Array<{ id: string; label: string }>;
}

export interface DevelopmentPart {
  id: string;
  partNumber: number;
  title: string;
  weeksLabel: string;
  summary: string;
  focusTag: string;
  phaseIds: string[];
}

export interface UnitEconomicsInputs {
  ordersPerStudentPerMonth: number;
  incrementalShare: number;
  aovInr: number;
  commissionRate: number;
  individualDeliveryFeeInr: number;
  campusFeeInr: number;
  individualDeliveryCostInr: number;
  campusBatchCostInr: number;
  batchSize: number;
  campusSlotShare: number;
  rewardCostPerOrderInr: number;
  paymentCostPctGmv: number;
  supportCostPerOrderInr: number;
  aiCostPerOrderInr: number;
  nightWaiverIncidence: number;
  waiverAmountInr: number;
  activeStudentsPerCampus: number;
  fixedCampusOpexInr: number;
}

export interface UnitEconomicsOutputs {
  monthlyGmvPerStudent: number;
  feeRevenuePerOrder: number;
  deliveryCostPerOrder: number;
  contributionPerOrder: number;
  baselineContributionPerOrder: number;
  incrementalOrdersPerMonth: number;
  contributionFromIncremental: number;
  deltaOnCannibalised: number;
  netMonthlyContributionPerStudent: number;
  campusMonthlyNet: number;
  breakEvenStudents: number | null;
}
