// Pure deterministic meal-plan engine (no database access).
// Mirrors the policy rules in src/domain/planner.ts; the backend is authoritative.
import { sumPaise } from '../../shared/utils/utils.mjs';

export const DEFAULT_SLOT_MEALS = ['LUNCH', 'DINNER'];
export const MAX_REPEATS_PER_WEEK = 2;

// Default local wall-clock times per meal slot (HH:MM). Students override
// per slot via patchDraft; stored times are wall-clock, never UTC-shifted.
export const DEFAULT_MEAL_TIMES = {
  BREAKFAST: '08:30',
  LUNCH: '13:00',
  EVENING: '17:30',
  DINNER: '20:30',
  LATE_NIGHT: '23:00',
};

export function defaultTimeFor(mealType) {
  return DEFAULT_MEAL_TIMES[mealType] || '12:00';
}

export function isValidPlannedTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

const DIET_ACCEPTS = {
  NON_VEG: ['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'],
  EGGETARIAN: ['VEG', 'VEGAN', 'EGGETARIAN', 'JAIN'],
  VEG: ['VEG', 'VEGAN', 'JAIN'],
  VEGAN: ['VEGAN'],
  JAIN: ['JAIN'],
};

export function isDietCompatible(dietType, item) {
  const labels = item.dietLabels?.length ? item.dietLabels : [item.diet || (item.veg === false ? 'NON_VEG' : 'VEG')];
  const accepts = DIET_ACCEPTS[dietType] || DIET_ACCEPTS.VEG;
  return labels.some((l) => accepts.includes(l));
}

// Unknown allergen status FAILS for students with declared allergies (conservative).
export function allergenCheck(declaredAllergens, item) {
  if (!declaredAllergens || declaredAllergens.length === 0) return { safe: true };
  const known = item.allergenKnown ?? item.allergens?.known ?? false;
  if (!known) return { safe: false, reason: 'ALLERGEN_UNKNOWN' };
  const declared = item.allergensDeclared ?? item.allergens?.declared ?? [];
  const mayContain = item.allergensMayContain ?? item.allergens?.mayContain ?? [];
  const itemSet = new Set([...declared, ...mayContain].map((a) => String(a).toLowerCase()));
  for (const a of declaredAllergens) {
    if (itemSet.has(String(a).toLowerCase())) return { safe: false, reason: 'ALLERGEN_CONFLICT', matched: a };
  }
  return { safe: true };
}

export function ingredientCheck(disliked, item) {
  if (!disliked || disliked.length === 0) return { ok: true };
  const hay = [...(item.ingredients || []), ...(item.cuisineLabels || [item.cuisine].filter(Boolean))]
    .join(' ').toLowerCase();
  for (const d of disliked) {
    if (d && hay.includes(String(d).toLowerCase())) return { ok: false, matched: d };
  }
  return { ok: true };
}

export function cuisineCheck(prefs, item) {
  const labels = item.cuisineLabels || (item.cuisine ? [item.cuisine] : []);
  if (prefs.cuisineExclude?.length && labels.some((c) => prefs.cuisineExclude.includes(c))) {
    return { ok: false, reason: 'CUISINE_EXCLUDED' };
  }
  return { ok: true };
}

export function candidateItems(items, prefs, mealType, maxPricePaise) {
  return items.filter((item) => {
    if ((item.availabilityStatus || (item.available === false ? 'UNAVAILABLE' : 'AVAILABLE')) !== 'AVAILABLE') return false;
    if (!(item.mealTypes || []).includes(mealType)) return false;
    if (!isDietCompatible(prefs.dietType, item)) return false;
    if (!allergenCheck(prefs.allergens, item).safe) return false;
    if (!ingredientCheck(prefs.dislikedIngredients, item).ok) return false;
    if (!cuisineCheck(prefs, item).ok) return false;
    if (maxPricePaise != null && item.pricePaise > maxPricePaise) return false;
    return true;
  });
}

export function slotIdFor(dateLabel, mealType) {
  return `${dateLabel}:${mealType}`;
}

// Blank slot skeleton for manual planning from scratch. Same meal shape as
// generateMeals; empty slots validate as violations so approval stays blocked
// until every PLANNED slot is filled or skipped.
export function emptyMeals(days, slotMeals) {
  const meals = [];
  for (const day of days) {
    for (const mealType of slotMeals) {
      meals.push({
        mealSlotId: slotIdFor(day.label, mealType), date: day.date, dateLabel: day.label, mealType,
        plannedTime: defaultTimeFor(mealType), menuItemId: null, status: 'PLANNED', reason: '',
      });
    }
  }
  return meals;
}

// Full draft validation. Hard violations block approval; warnings are informational.
export function validateDraft(meals, itemsById, prefs, budget, periodType) {
  const violations = [];
  const warnings = [];
  const counts = new Map();
  const perDay = {};
  let total = 0;
  let active = 0;
  const seenSlots = new Set();

  for (const meal of meals) {
    if (seenSlots.has(meal.mealSlotId)) {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'DUPLICATE_SLOT', message: `Duplicate meal slot ${meal.mealSlotId}.` });
      continue;
    }
    seenSlots.add(meal.mealSlotId);
    if (meal.status === 'SKIPPED' || meal.status === 'CANCELLED') continue;
    const item = itemsById.get(String(meal.menuItemId));
    if (!item) {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'ITEM_UNAVAILABLE', message: `${meal.mealSlotId} has no menu item assigned.` });
      continue;
    }
    if ((item.availabilityStatus || 'AVAILABLE') !== 'AVAILABLE') {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'ITEM_UNAVAILABLE', message: `${item.name} is currently unavailable.` });
      continue;
    }
    if (!isDietCompatible(prefs.dietType, item)) {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'DIET_CONFLICT', message: `${item.name} conflicts with ${prefs.dietType}.` });
    }
    const ac = allergenCheck(prefs.allergens, item);
    if (!ac.safe) {
      violations.push({
        mealSlotId: meal.mealSlotId,
        code: ac.reason,
        message: ac.reason === 'ALLERGEN_UNKNOWN'
          ? `${item.name} has unverified allergen data and is blocked for your allergy profile.`
          : `${item.name} contains declared allergen (${ac.matched}).`,
      });
    }
    const ic = ingredientCheck(prefs.dislikedIngredients, item);
    if (!ic.ok) {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'INGREDIENT_EXCLUDED', message: `${item.name} contains excluded ingredient (${ic.matched}).` });
    }
    if (budget?.perMealPaise != null && item.pricePaise > budget.perMealPaise) {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'MEAL_BUDGET_EXCEEDED', message: `${item.name} exceeds the per-meal cap.` });
    }
    const n = (counts.get(String(meal.menuItemId)) || 0) + 1;
    counts.set(String(meal.menuItemId), n);
    if (n > MAX_REPEATS_PER_WEEK && periodType === 'WEEK') {
      violations.push({ mealSlotId: meal.mealSlotId, code: 'REPEAT_LIMIT_EXCEEDED', message: `${item.name} repeats ${n} times (max ${MAX_REPEATS_PER_WEEK}).` });
    }
    total = sumPaise([total, item.pricePaise]);
    perDay[meal.dateLabel] = sumPaise([perDay[meal.dateLabel] || 0, item.pricePaise]);
    active += 1;
    const quality = item.nutrition?.quality || 'UNKNOWN';
    if (quality === 'UNKNOWN') {
      warnings.push({ mealSlotId: meal.mealSlotId, code: 'UNKNOWN_NUTRITION', message: `${item.name} has no nutrition data; totals are incomplete.` });
    }
  }

  if (budget?.dailyPaise != null) {
    for (const [day, dayTotal] of Object.entries(perDay)) {
      if (dayTotal > budget.dailyPaise) {
        violations.push({ mealSlotId: day, code: 'DAILY_BUDGET_EXCEEDED', message: `${day} exceeds the daily budget.` });
      }
    }
  }
  if (periodType === 'WEEK' && budget?.weeklyPaise != null && total > budget.weeklyPaise) {
    violations.push({ mealSlotId: 'PERIOD_CAP', code: 'WEEKLY_BUDGET_EXCEEDED', message: `Plan total exceeds the weekly budget.` });
  }
  if (periodType === 'MONTH' && budget?.monthlyPaise != null && total > budget.monthlyPaise) {
    violations.push({ mealSlotId: 'PERIOD_CAP', code: 'MONTHLY_BUDGET_EXCEEDED', message: `Plan total exceeds the monthly budget.` });
  }

  return {
    ok: violations.length === 0,
    violations,
    warnings,
    totalPaise: total,
    perDayPaise: perDay,
    avgPerMealPaise: active > 0 ? Math.round(total / active) : 0,
    activeMeals: active,
  };
}

// Deterministic generation with variety scoring + budget repair pass.
export function generateMeals({ days, slotMeals, items, prefs, budget, seedOffset = 0, carryMeals = [] }) {
  const dishUsage = new Map();
  const restUsage = new Map();
  const cuisineUsage = new Map();
  const perMealCap = budget?.perMealPaise ?? Number.MAX_SAFE_INTEGER;
  const periodCap = budget?.weeklyPaise ?? budget?.monthlyPaise ?? Number.MAX_SAFE_INTEGER;
  const avgTarget = days.length * slotMeals.length > 0 && periodCap !== Number.MAX_SAFE_INTEGER
    ? Math.floor(periodCap / (days.length * slotMeals.length)) : perMealCap;

  const carried = new Map(carryMeals.map((m) => [m.mealSlotId, m]));
  let running = 0;
  const total = days.length * slotMeals.length;

  const meals = [];
  let idx = 0;
  for (const day of days) {
    for (const mealType of slotMeals) {
      const slotId = slotIdFor(day.label, mealType);
      const locked = carried.get(slotId);
      if (locked && (locked.status === 'SKIPPED' || locked.status === 'CANCELLED')) {
        meals.push({ ...locked });
        idx += 1;
        continue;
      }
      const candidates = candidateItems(items, prefs, mealType, perMealCap);
      if (candidates.length === 0) {
        meals.push({
          mealSlotId: slotId, date: day.date, dateLabel: day.label, mealType,
          plannedTime: defaultTimeFor(mealType),
          menuItemId: null, status: 'PLANNED', reason: 'No eligible menu item for this slot.',
        });
        idx += 1;
        continue;
      }
      const remaining = total - idx;
      const remainingBudget = Math.max(periodCap - running, 0);
      const dynamicMax = Math.min(
        perMealCap,
        remaining > 0 && periodCap !== Number.MAX_SAFE_INTEGER
          ? Math.floor((remainingBudget / remaining) * 1.15) : perMealCap,
      );
      const affordable = candidates.filter((c) => c.pricePaise <= dynamicMax);
      const pool = affordable.length > 0 ? affordable : [...candidates].sort((a, b) => a.pricePaise - b.pricePaise);
      const scored = pool.map((item, cIdx) => {
        const d = dishUsage.get(item._id || item.id) || 0;
        const r = restUsage.get(item.restaurantId) || 0;
        const cuisine = (item.cuisineLabels || [item.cuisine])[0] || '';
        const c = cuisineUsage.get(cuisine) || 0;
        const score = (d >= MAX_REPEATS_PER_WEEK ? 1000 : d * 45)
          + (r >= 4 ? 500 : r * 14) + c * 10
          + Math.abs(item.pricePaise - Math.min(avgTarget, perMealCap)) / 1000
          + (item.nutrition?.proteinG ? -Math.min(item.nutrition.proteinG, 25) * 0.4 : 0)
          + (item.nutrition?.fried ? 12 : 0)
          + (((idx + cIdx + seedOffset) % pool.length) * 0.25);
        return { item, score };
      });
      scored.sort((a, b) => a.score - b.score);
      const chosen = scored[0].item;
      const key = chosen._id || chosen.id;
      dishUsage.set(key, (dishUsage.get(key) || 0) + 1);
      restUsage.set(chosen.restaurantId, (restUsage.get(chosen.restaurantId) || 0) + 1);
      const cuisine = (chosen.cuisineLabels || [chosen.cuisine])[0] || '';
      cuisineUsage.set(cuisine, (cuisineUsage.get(cuisine) || 0) + 1);
      running = sumPaise([running, chosen.pricePaise]);
      meals.push({
        mealSlotId: slotId, date: day.date, dateLabel: day.label, mealType,
        plannedTime: defaultTimeFor(mealType),
        menuItemId: chosen._id || chosen.id, status: 'PLANNED',
        reason: `Deterministic pick within budget (${chosen.nutrition?.quality || 'UNKNOWN'} data)`,
      });
      idx += 1;
    }
  }

  // Budget repair pass: swap priciest slots for cheaper eligible alternates.
  if (periodCap !== Number.MAX_SAFE_INTEGER) {
    const byId = new Map(items.map((i) => [String(i._id || i.id), i]));
    let current = meals.reduce((s, m) => s + (m.menuItemId ? (byId.get(String(m.menuItemId))?.pricePaise || 0) : 0), 0);
    const order = meals
      .map((m, i) => ({ m, i, price: m.menuItemId ? (byId.get(String(m.menuItemId))?.pricePaise || 0) : 0 }))
      .filter((e) => e.price > 0 && e.m.status === 'PLANNED')
      .sort((a, b) => b.price - a.price);
    for (const entry of order) {
      if (current <= periodCap) break;
      const cands = candidateItems(items, prefs, entry.m.mealType, perMealCap)
        .sort((a, b) => a.pricePaise - b.pricePaise);
      const cheaper = cands.find((c) => String(c._id || c.id) !== String(entry.m.menuItemId)
        && c.pricePaise < entry.price && (dishUsage.get(c._id || c.id) || 0) < MAX_REPEATS_PER_WEEK);
      if (cheaper) {
        const oldKey = String(entry.m.menuItemId);
        dishUsage.set(oldKey, Math.max(0, (dishUsage.get(oldKey) || 1) - 1));
        const nk = cheaper._id || cheaper.id;
        dishUsage.set(nk, (dishUsage.get(nk) || 0) + 1);
        current -= entry.price - cheaper.pricePaise;
        meals[entry.i] = { ...entry.m, menuItemId: cheaper._id || cheaper.id, reason: 'Budget-repaired pick to respect period cap' };
      }
    }
  }
  return meals;
}
