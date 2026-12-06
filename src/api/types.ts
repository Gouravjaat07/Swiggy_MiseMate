// DTOs mirroring the /api/v1 contracts. IDs are strings; money is integer paise.

export interface UserDto {
  id: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  status: string;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface ProfileDto {
  _id: string;
  userId: string;
  displayName: string;
  program: string;
  campusId: string | null;
  residenceType: string;
  residenceLabel: string;
  timeZone: string;
  localeId: string;
  languagePackVersion: number;
  proteinTargetG: number;
  profileVersion: number;
}

export interface PreferencesDto {
  _id: string;
  userId: string;
  dietType: 'VEG' | 'VEGAN' | 'EGGETARIAN' | 'NON_VEG' | 'JAIN';
  cuisineInclude: string[];
  cuisineExclude: string[];
  dislikedIngredients: string[];
  allergens: string[];
  spice: string;
  mealTimes: Record<string, string>;
  restrictions: string[];
  version: number;
}

export interface AuthPayload {
  user: UserDto;
  profile: ProfileDto | null;
  preferences: PreferencesDto | null;
  csrfToken: string;
  consents: Record<string, { granted: boolean; noticeVersion: string; at: string }>;
}

export interface CampusDto {
  _id: string;
  name: string;
  slug: string;
  timeZone: string;
  status: string;
  isDemo: boolean;
}

export interface PickupPointDto {
  _id: string;
  campusId: string;
  name: string;
  instructions: string;
  status: string;
}

export interface RestaurantDto {
  _id: string;
  name: string;
  description: string;
  campusIds: string[];
  cuisineLabels: string[];
  status: string;
  demoRating: number;
  demoEtaMinutes: number;
  priceBand: 'BUDGET' | 'MID' | 'PREMIUM';
  sourceType: 'DEMO' | 'PARTNER';
  isDemo: boolean;
  seedKey?: string;
}

export interface MenuItemDto {
  _id: string;
  restaurantId: string;
  campusIds: string[];
  name: string;
  description: string;
  cuisineLabels: string[];
  category?: string;
  mealTypes: string[];
  pricePaise: number;
  dietLabels: string[];
  veg: boolean;
  ingredients: string[];
  allergensDeclared: string[];
  allergensMayContain: string[];
  allergenKnown: boolean;
  allergenSource: string;
  availabilityStatus: string;
  nutrition: {
    foodKey?: string;
    datasetVersion?: string;
    energyKcal: number | null;
    carbG: number | null;
    proteinG: number | null;
    fatG: number | null;
    fibreG: number | null;
    quality: 'MEASURED' | 'ESTIMATED' | 'RESTAURANT_DECLARED' | 'UNKNOWN';
    sourceLabel?: string;
    foodGroups: string[];
    fried: boolean;
    grainRole?: string | null;
  };
  prepMin: number;
  rating: number;
  dishKind: string;
  isDemo: boolean;
  seedKey?: string;
}

export interface BudgetDto {
  _id: string;
  currency: 'INR';
  dailyPaise: number | null;
  weeklyPaise: number | null;
  monthlyPaise: number | null;
  perMealPaise: number | null;
  version: number;
}

export interface MealSnapshotDto {
  mealSlotId: string;
  date: string;
  dateLabel: string;
  mealType: 'BREAKFAST' | 'LUNCH' | 'EVENING' | 'DINNER' | 'LATE_NIGHT';
  plannedTime?: string;
  menuItemId: string | null;
  menuItemName: string;
  restaurantId: string | null;
  restaurantName: string;
  pricePaise: number;
  dietLabels: string[];
  allergensDeclared: string[];
  allergensMayContain: string[];
  allergenKnown: boolean;
  allergenSource: string;
  nutrition: MenuItemDto['nutrition'];
  nutritionQuality: string;
  status: 'PLANNED' | 'SKIPPED' | 'LOCKED' | 'CANCELLED';
  reason: string;
}

export interface PlanValidationDto {
  ok: boolean;
  violations: Array<{ mealSlotId: string; code: string; message: string }>;
  warnings: Array<{ mealSlotId: string; code: string; message: string }>;
  totalPaise: number;
  perDayPaise: Record<string, number>;
  avgPerMealPaise: number;
  activeMeals: number;
}

export interface PlanDto {
  _id: string;
  userId: string;
  periodType: 'WEEK' | 'MONTH';
  periodStart: string;
  periodEnd: string;
  timeZone: string;
  state: string;
  currentDraftVersion: number;
  currentApprovedVersion: number;
  staleValidation?: boolean;
}

export interface PlanVersionDto {
  _id: string;
  planId: string;
  version: number;
  state: 'DRAFT' | 'APPROVED' | 'SUPERSEDED' | 'REJECTED';
  source: string;
  meals: MealSnapshotDto[];
  validation: PlanValidationDto;
  totalPaise: number;
  notes: string;
  createdAt: string;
}

export interface PlanDetail {
  plan: PlanDto | null;
  draft: PlanVersionDto | null;
  approved: PlanVersionDto | null;
  versions?: Array<{ version: number; state: string; source: string; createdAt: string; totalPaise: number }>;
  validation?: PlanValidationDto;
}

export interface MealLogDto {
  _id: string;
  menuItemId: string | null;
  mealSnapshot: Record<string, unknown>;
  nutritionFacts: { energyKcal?: number | null; carbG?: number | null; proteinG?: number | null; fatG?: number | null; fibreG?: number | null };
  quality: string;
  provenance: 'SELF_REPORTED' | 'USER_CORRECTED';
  recordedAt: string;
  dateLabel: string;
  mealType: string;
  note: string;
}

export interface RecommendationDto {
  _id: string;
  triggerFacts?: unknown;
  fromItemId: string | null;
  fromItemName: string;
  toItemId: string | null;
  toItemName: string;
  toRestaurantName: string;
  headline: string;
  reason: string;
  costDeltaPaise: number;
  proteinDeltaG: number | null;
  quality: string;
  status: 'PENDING' | 'APPLIED' | 'DISMISSED' | 'EXPIRED';
  generatedAt: string;
}

export interface DashboardDto {
  profile: { displayName: string; program: string; timeZone: string; localeId: string; campus: { id: string; name: string; slug: string } | null } | null;
  hasProfile: boolean;
  hasPreferences: boolean;
  hasBudget: boolean;
  hasPlan: boolean;
  plan: {
    id: string;
    periodType: string;
    periodStart: string;
    periodEnd: string;
    state: string;
    currentDraftVersion: number;
    currentApprovedVersion: number;
    totalPaise: number;
    activeMeals: number;
    violations: PlanValidationDto['violations'];
    warnings: PlanValidationDto['warnings'];
  } | null;
  upcomingMeals: Array<{ mealSlotId: string; date: string; mealType: string; name: string; restaurantName: string; pricePaise: number }>;
  budget: { dailyPaise: number | null; weeklyPaise: number | null; monthlyPaise: number | null; perMealPaise: number | null; plannedSpendPaise: number } | null;
  nutrition: {
    totalMeals: number; dishRepeatRate: number; topDishName: string; topDishCount: number;
    restaurantConcentration: number; topRestaurantName: string; cuisineEntropy: number;
    foodGroupDiversityScore: number; friedShare: number; macroCoverage: number;
    avgDailyEnergyKcal: number | null; avgDailyProteinG: number | null;
    avgDailyCarbG: number | null; avgDailyFatG: number | null;
    hasEnoughMacroData: boolean; missingDataPct: number; loggedDays: number; logsCount: number;
  };
  alerts: Array<{ code: string; message: string }>;
  orders: { connected: boolean; message: string };
  streaks: { connected: boolean; message: string };
}
