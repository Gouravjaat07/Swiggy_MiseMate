import type {
  DiversityMetrics, MealType, MenuItem, NutritionRecommendation, PlannedMeal, StudentPersona,
} from '../domain/types';
import type {
  DashboardDto, MealSnapshotDto, MenuItemDto, PreferencesDto, ProfileDto,
  RecommendationDto, UserDto,
} from './types';

export function toMenuItem(dto: MenuItemDto, restaurantName: string): MenuItem {
  return {
    id: dto._id,
    restaurantId: dto.restaurantId,
    restaurantName,
    name: dto.name,
    cuisine: dto.cuisineLabels[0] || 'Other',
    mealTypes: dto.mealTypes as MealType[],
    pricePaise: dto.pricePaise,
    diet: (dto.dietLabels[0] || 'VEG') as MenuItem['diet'],
    veg: dto.veg,
    allergens: { declared: dto.allergensDeclared, mayContain: dto.allergensMayContain, known: dto.allergenKnown },
    available: dto.availabilityStatus === 'AVAILABLE',
    prepMin: dto.prepMin,
    rating: dto.rating,
    nutrition: {
      foodKey: dto.nutrition.foodKey || dto._id,
      datasetVersion: dto.nutrition.datasetVersion || 'curated-v1',
      energyKcal: dto.nutrition.energyKcal,
      carbG: dto.nutrition.carbG,
      proteinG: dto.nutrition.proteinG,
      fatG: dto.nutrition.fatG,
      fibreG: dto.nutrition.fibreG,
      quality: dto.nutrition.quality,
      sourceLabel: dto.nutrition.sourceLabel || '',
      foodGroups: (dto.nutrition.foodGroups || []) as MenuItem['nutrition']['foodGroups'],
      fried: dto.nutrition.fried,
      grainRole: dto.nutrition.grainRole || undefined,
    },
    dishKind: (dto.dishKind as MenuItem['dishKind']) || 'bowl',
    seedKey: dto.seedKey,
  };
}

const DAY_MS = 24 * 3_600_000;

export function dayIndexFor(periodStart: string, dateLabel: string): number {
  const start = new Date(`${periodStart.slice(0, 10)}T00:00:00Z`).getTime();
  const day = new Date(`${dateLabel}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((day - start) / DAY_MS));
}

export function weekdayLabel(dateLabel: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${dateLabel}T12:00:00Z`));
  } catch {
    return dateLabel;
  }
}

const DEFAULT_TIMES: Record<string, string> = {
  BREAKFAST: '08:30', LUNCH: '13:00', EVENING: '17:30', DINNER: '20:30', LATE_NIGHT: '23:00',
};

export function toPlannedMeal(
  snap: MealSnapshotDto,
  periodStart: string,
  mealTimes: Record<string, string> | undefined,
  locale: string,
): PlannedMeal {
  const targetTime = snap.plannedTime || mealTimes?.[snap.mealType] || DEFAULT_TIMES[snap.mealType] || '12:00';
  return {
    id: snap.mealSlotId,
    dayIndex: dayIndexFor(periodStart, snap.dateLabel),
    istDate: snap.dateLabel,
    dayLabel: weekdayLabel(snap.dateLabel, locale),
    mealType: snap.mealType,
    targetTime,
    latestAcceptableTime: targetTime,
    menuItemId: snap.menuItemId || '',
    status: snap.status === 'SKIPPED' ? 'SKIPPED' : snap.status === 'CANCELLED' ? 'CANCELLED' : 'PLANNED',
    outcome: snap.status === 'SKIPPED' ? 'SKIPPED' : null,
    useCampusSlot: false,
    reason: snap.reason,
  };
}

export function toPersona(
  user: UserDto,
  profile: ProfileDto | null,
  prefs: PreferencesDto | null,
  budget: { dailyPaise: number | null; weeklyPaise: number | null; monthlyPaise: number | null; perMealPaise: number | null } | null,
  campusName: string,
): StudentPersona {
  return {
    id: user.id,
    name: profile?.displayName || user.email.split('@')[0],
    age: 20,
    program: profile?.program || 'Student',
    residence: profile?.residenceLabel || 'Campus',
    campusName,
    dropPoint: 'Campus pickup point',
    diet: prefs?.dietType || 'VEG',
    allergens: prefs?.allergens || [],
    monthlyBudgetPaise: budget?.monthlyPaise ?? 450000,
    weeklyBudgetPaise: budget?.weeklyPaise ?? 112500,
    perMealCeilingPaise: budget?.perMealPaise ?? 13500,
    proteinTargetG: profile?.proteinTargetG ?? 55,
    messDays: [],
    goal: '',
    fear: '',
  };
}

function factIdFor(rec: RecommendationDto): string {
  const rule = (rec.triggerFacts as { rule?: string } | undefined)?.rule;
  if (rule === 'FRIED_SHARE') return 'F-FRIED-1';
  if (rule === 'PROTEIN_GAP') return 'F-PROT-1';
  return 'F-GRAIN-1';
}

export function toRecommendation(rec: RecommendationDto): NutritionRecommendation {
  return {
    id: rec._id,
    trigger: rec.reason,
    factId: factIdFor(rec),
    headline: rec.headline,
    explanation: rec.reason,
    fromItemId: rec.fromItemId || '',
    fromItemName: rec.fromItemName,
    toItemId: rec.toItemId || '',
    toItemName: rec.toItemName,
    toRestaurantName: rec.toRestaurantName,
    costDeltaPaise: rec.costDeltaPaise,
    proteinDeltaG: rec.proteinDeltaG,
    quality: (rec.quality || 'UNKNOWN') as NutritionRecommendation['quality'],
    status: rec.status === 'APPLIED' ? 'APPROVED' : rec.status === 'DISMISSED' ? 'REJECTED' : 'PENDING',
  };
}

export function toDiversityMetrics(n: DashboardDto['nutrition']): DiversityMetrics {
  return {
    totalMeals: n.totalMeals,
    dishRepeatRate: n.dishRepeatRate,
    topDishName: n.topDishName,
    topDishCount: n.topDishCount,
    restaurantConcentration: n.restaurantConcentration,
    topRestaurantName: n.topRestaurantName,
    cuisineEntropy: n.cuisineEntropy,
    foodGroupDiversityScore: n.foodGroupDiversityScore,
    friedShare: n.friedShare,
    macroCoverage: n.macroCoverage,
    avgDailyEnergyKcal: n.avgDailyEnergyKcal,
    avgDailyProteinG: n.avgDailyProteinG,
    avgDailyCarbG: n.avgDailyCarbG,
    avgDailyFatG: n.avgDailyFatG,
    hasEnoughMacroData: n.hasEnoughMacroData,
  };
}
