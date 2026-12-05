import {
  DietType,
  MealType,
  MenuItem,
  PlannedMeal,
  PlanValidationResult,
  PolicyViolation,
  StudentPersona,
} from './types';

export function formatInr(paise: number, showSign = false): string {
  const abs = Math.abs(paise) / 100;
  const formatted = Number.isInteger(abs)
    ? abs.toLocaleString('en-IN')
    : abs.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (paise < 0) return `-₹${formatted}`;
  if (showSign && paise > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function isDietCompatible(studentDiet: DietType, item: MenuItem): boolean {
  if (studentDiet === 'NON_VEG') return true;
  if (studentDiet === 'EGGETARIAN') {
    return item.diet === 'VEG' || item.diet === 'VEGAN' || item.diet === 'JAIN' || item.diet === 'EGGETARIAN';
  }
  if (studentDiet === 'VEG') {
    return item.veg && (item.diet === 'VEG' || item.diet === 'VEGAN' || item.diet === 'JAIN');
  }
  if (studentDiet === 'VEGAN') {
    return item.diet === 'VEGAN';
  }
  if (studentDiet === 'JAIN') {
    return item.diet === 'JAIN';
  }
  return false;
}

/**
 * Policy Engine rule (Ch. 31.3 & Ch. 33):
 * Unknown allergen status = FAIL for users with declared allergies.
 */
export function isAllergenSafe(
  studentAllergens: string[],
  item: MenuItem
): { safe: boolean; reason?: 'ALLERGEN_UNKNOWN' | 'ALLERGEN_CONFLICT'; matched?: string } {
  if (studentAllergens.length === 0) {
    return { safe: true };
  }
  if (!item.allergens.known) {
    return { safe: false, reason: 'ALLERGEN_UNKNOWN' };
  }
  const normalized = studentAllergens.map((a) => a.toLowerCase());
  const itemAllergens = [...item.allergens.declared, ...item.allergens.mayContain].map((a) =>
    a.toLowerCase()
  );
  for (const allergen of normalized) {
    if (itemAllergens.includes(allergen)) {
      return { safe: false, reason: 'ALLERGEN_CONFLICT', matched: allergen };
    }
  }
  return { safe: true };
}

export function getCandidateMenuItems(
  catalog: MenuItem[],
  student: StudentPersona,
  mealType: MealType,
  maxPricePaise = student.perMealCeilingPaise
): MenuItem[] {
  return catalog.filter((item) => {
    if (!item.available) return false;
    if (!item.mealTypes.includes(mealType)) return false;
    if (!isDietCompatible(student.diet, item)) return false;
    if (!isAllergenSafe(student.allergens, item).safe) return false;
    if (item.pricePaise > maxPricePaise) return false;
    return true;
  });
}

export function validatePlan(
  meals: PlannedMeal[],
  catalog: MenuItem[],
  student: StudentPersona,
  maxRepeatsPerWeek = 2
): PlanValidationResult {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const violations: PolicyViolation[] = [];
  const itemCounts = new Map<string, number>();

  let totalWeeklyPaise = 0;
  let activeCount = 0;

  for (const meal of meals) {
    if (meal.status === 'SKIPPED' || meal.status === 'CANCELLED' || meal.outcome === 'FOLLOWED_MESS' || meal.outcome === 'PAUSED') {
      continue;
    }
    const item = byId.get(meal.menuItemId);
    if (!item || !item.available) {
      violations.push({
        mealId: meal.id,
        code: 'ITEM_UNAVAILABLE',
        message: `${meal.dayLabel} ${meal.mealType.toLowerCase()} item is currently unavailable.`,
      });
      continue;
    }

    activeCount += 1;
    totalWeeklyPaise += item.pricePaise;

    if (!isDietCompatible(student.diet, item)) {
      violations.push({
        mealId: meal.id,
        code: 'DIET_CONFLICT',
        message: `${item.name} conflicts with ${student.diet} preference.`,
      });
    }

    const allergenCheck = isAllergenSafe(student.allergens, item);
    if (!allergenCheck.safe) {
      violations.push({
        mealId: meal.id,
        code: allergenCheck.reason === 'ALLERGEN_UNKNOWN' ? 'ALLERGEN_UNKNOWN' : 'ALLERGEN_CONFLICT',
        message:
          allergenCheck.reason === 'ALLERGEN_UNKNOWN'
            ? `${item.name} has unverified allergen data and is blocked for your allergy profile.`
            : `${item.name} contains declared allergen (${allergenCheck.matched}).`,
      });
    }

    if (item.pricePaise > student.perMealCeilingPaise) {
      violations.push({
        mealId: meal.id,
        code: 'MEAL_BUDGET_EXCEEDED',
        message: `${item.name} (${formatInr(item.pricePaise)}) exceeds per-meal cap (${formatInr(student.perMealCeilingPaise)}).`,
      });
    }

    const nextCount = (itemCounts.get(item.id) ?? 0) + 1;
    itemCounts.set(item.id, nextCount);
    if (nextCount > maxRepeatsPerWeek) {
      violations.push({
        mealId: meal.id,
        code: 'REPEAT_LIMIT_EXCEEDED',
        message: `${item.name} is scheduled ${nextCount} times this week (max ${maxRepeatsPerWeek}).`,
      });
    }
  }

  if (totalWeeklyPaise > student.weeklyBudgetPaise) {
    const overage = totalWeeklyPaise - student.weeklyBudgetPaise;
    violations.push({
      mealId: 'WEEKLY_CAP',
      code: 'WEEKLY_BUDGET_EXCEEDED',
      message: `Weekly plan total (${formatInr(totalWeeklyPaise)}) exceeds weekly cap (${formatInr(student.weeklyBudgetPaise)}) by ${formatInr(overage)}.`,
    });
  }

  return {
    ok: violations.length === 0,
    violations,
    totalWeeklyPaise,
    avgPerMealPaise: activeCount > 0 ? Math.round(totalWeeklyPaise / activeCount) : 0,
  };
}

/**
 * Deterministic rule-based planner with variety penalty (Ch. 12.3 step 5 & AI fallback):
 * Picks strictly from candidate pool respecting diet, allergen safety, per-meal cap,
 * weekly budget cap, cuisine/restaurant diversity, and max 2 repeats per 7 days.
 */
export function generateDeterministicPlan(
  existingMeals: PlannedMeal[],
  catalog: MenuItem[],
  student: StudentPersona,
  seedOffset = 0
): { meals: PlannedMeal[]; validation: PlanValidationResult } {
  const dishUsage = new Map<string, number>();
  const restaurantUsage = new Map<string, number>();
  const cuisineUsage = new Map<string, number>();

  const activeSlots = existingMeals.filter(
    (m) => m.status !== 'SKIPPED' && m.outcome !== 'FOLLOWED_MESS' && m.outcome !== 'PAUSED'
  );
  const avgTargetPaise =
    activeSlots.length > 0
      ? Math.floor(student.weeklyBudgetPaise / activeSlots.length)
      : student.perMealCeilingPaise;

  let runningSpend = 0;

  const nextMeals: PlannedMeal[] = existingMeals.map((meal, idx) => {
    if (meal.status === 'SKIPPED' || meal.outcome === 'FOLLOWED_MESS' || meal.outcome === 'PAUSED') {
      return { ...meal };
    }

    const candidates = getCandidateMenuItems(catalog, student, meal.mealType);
    if (candidates.length === 0) {
      return { ...meal };
    }

    const remainingMeals = activeSlots.length - activeSlots.findIndex((s) => s.id === meal.id);
    const remainingBudget = Math.max(student.weeklyBudgetPaise - runningSpend, 0);
    const dynamicMax = Math.min(
      student.perMealCeilingPaise,
      remainingMeals > 0 ? Math.floor((remainingBudget / remainingMeals) * 1.15) : student.perMealCeilingPaise
    );

    const affordable = candidates.filter((c) => c.pricePaise <= dynamicMax);
    const pool = affordable.length > 0 ? affordable : [...candidates].sort((a, b) => a.pricePaise - b.pricePaise);

    // Score each candidate: lower is better (variety + restaurant spread + budget alignment + protein bonus)
    const scored = pool.map((item, cIdx) => {
      const dCount = dishUsage.get(item.id) ?? 0;
      const rCount = restaurantUsage.get(item.restaurantId) ?? 0;
      const cCount = cuisineUsage.get(item.cuisine) ?? 0;
      const repeatPenalty = dCount >= 2 ? 1000 : dCount * 45;
      const restPenalty = rCount >= 4 ? 500 : rCount * 14;
      const cuisinePenalty = cCount * 10;
      const priceDiffPenalty = Math.abs(item.pricePaise - avgTargetPaise) / 1000;
      const proteinBonus = item.nutrition.proteinG ? -Math.min(item.nutrition.proteinG, 25) * 0.4 : 0;
      const friedPenalty = item.nutrition.fried ? 12 : 0;
      const tieBreak = ((idx + cIdx + seedOffset) % pool.length) * 0.25;

      return {
        item,
        score: repeatPenalty + restPenalty + cuisinePenalty + priceDiffPenalty + proteinBonus + friedPenalty + tieBreak,
      };
    });

    scored.sort((a, b) => a.score - b.score);
    const chosen = scored[0].item;

    dishUsage.set(chosen.id, (dishUsage.get(chosen.id) ?? 0) + 1);
    restaurantUsage.set(chosen.restaurantId, (restaurantUsage.get(chosen.restaurantId) ?? 0) + 1);
    cuisineUsage.set(chosen.cuisine, (cuisineUsage.get(chosen.cuisine) ?? 0) + 1);
    runningSpend += chosen.pricePaise;

    return {
      ...meal,
      menuItemId: chosen.id,
      status: 'PLANNED',
      reason: `${chosen.cuisine} pick within ${formatInr(chosen.pricePaise)} (${chosen.nutrition.quality.toLowerCase()} data)`,
    };
  });

  let validation = validatePlan(nextMeals, catalog, student);

  // Blueprint Ch. 12.3 step 5: deterministic budget repair pass if weekly cap exceeded,
  // while strictly preserving max 2 repeats per dish per 7 days.
  if (validation.totalWeeklyPaise > student.weeklyBudgetPaise) {
    const byId = new Map(catalog.map((c) => [c.id, c]));
    let currentTotal = validation.totalWeeklyPaise;

    // Sort active meal indexes by current price descending
    const activeIndexes = nextMeals
      .map((m, i) => ({ m, i, price: byId.get(m.menuItemId)?.pricePaise ?? 0 }))
      .filter(({ m }) => m.status !== 'SKIPPED' && m.outcome !== 'FOLLOWED_MESS' && m.outcome !== 'PAUSED')
      .sort((a, b) => b.price - a.price);

    for (const entry of activeIndexes) {
      if (currentTotal <= student.weeklyBudgetPaise) break;
      const currentId = nextMeals[entry.i].menuItemId;
      const candidates = getCandidateMenuItems(catalog, student, entry.m.mealType).sort(
        (a, b) => a.pricePaise - b.pricePaise
      );
      const cheaper = candidates.find(
        (c) => c.id !== currentId && c.pricePaise < entry.price && (dishUsage.get(c.id) ?? 0) < 2
      );
      if (cheaper) {
        dishUsage.set(currentId, Math.max(0, (dishUsage.get(currentId) ?? 1) - 1));
        dishUsage.set(cheaper.id, (dishUsage.get(cheaper.id) ?? 0) + 1);
        currentTotal -= entry.price - cheaper.pricePaise;
        nextMeals[entry.i] = {
          ...nextMeals[entry.i],
          menuItemId: cheaper.id,
          reason: `Budget-repaired pick (${formatInr(cheaper.pricePaise)}) to respect weekly cap`,
        };
      }
    }

    validation = validatePlan(nextMeals, catalog, student);
  }

  return { meals: nextMeals, validation };
}
