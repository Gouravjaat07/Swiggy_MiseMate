import {
  DiversityMetrics,
  FoodGroup,
  HistoricalMealRecord,
  MenuItem,
  NutritionRecommendation,
  StudentPersona,
} from './types';
import { isAllergenSafe, isDietCompatible } from './planner';

/**
 * Normalized Shannon entropy over cuisine shares:
 * H = -Σ p_i log2(p_i) / log2(k), bounded in [0, 1].
 */
export function shannonEntropyNormalized(counts: Record<string, number>): number {
  const entries = Object.values(counts).filter((c) => c > 0);
  const k = entries.length;
  if (k <= 1) return 0;
  const total = entries.reduce((sum, n) => sum + n, 0);
  if (total === 0) return 0;

  let h = 0;
  for (const count of entries) {
    const p = count / total;
    h -= p * Math.log2(p);
  }
  const normalized = h / Math.log2(k);
  return Math.max(0, Math.min(1, Number(normalized.toFixed(3))));
}

/**
 * Deterministic nutrition & food diversity calculation (Ch. 13.1).
 * Reporting rule: if coverage < 60%, dashboard shows "Not enough nutrition data" instead of totals.
 */
export function computeDiversityMetrics(
  history: HistoricalMealRecord[],
  catalog: MenuItem[]
): DiversityMetrics {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const delivered = history.filter((h) => h.outcome === 'FOLLOWED');

  if (delivered.length === 0) {
    return {
      totalMeals: 0,
      dishRepeatRate: 0,
      topDishName: '—',
      topDishCount: 0,
      restaurantConcentration: 0,
      topRestaurantName: '—',
      cuisineEntropy: 0,
      foodGroupDiversityScore: 0,
      friedShare: 0,
      macroCoverage: 0,
      avgDailyEnergyKcal: null,
      avgDailyProteinG: null,
      avgDailyCarbG: null,
      avgDailyFatG: null,
      hasEnoughMacroData: false,
    };
  }

  const dishCounts: Record<string, number> = {};
  const restCounts: Record<string, number> = {};
  const cuisineCounts: Record<string, number> = {};
  const groupsByDay = new Map<string, Set<FoodGroup>>();

  let friedCount = 0;
  let itemsWithMacros = 0;
  let totalKcal = 0;
  let totalProtein = 0;
  let totalCarb = 0;
  let totalFat = 0;

  for (const rec of delivered) {
    const item = byId.get(rec.menuItemId);
    if (!item) continue;

    dishCounts[item.name] = (dishCounts[item.name] ?? 0) + 1;
    restCounts[item.restaurantName] = (restCounts[item.restaurantName] ?? 0) + 1;
    cuisineCounts[item.cuisine] = (cuisineCounts[item.cuisine] ?? 0) + 1;

    if (item.nutrition.fried) friedCount += 1;

    if (!groupsByDay.has(rec.istDate)) {
      groupsByDay.set(rec.istDate, new Set());
    }
    const daySet = groupsByDay.get(rec.istDate)!;
    for (const fg of item.nutrition.foodGroups) {
      daySet.add(fg);
    }

    if (
      item.nutrition.energyKcal !== null &&
      item.nutrition.proteinG !== null &&
      item.nutrition.carbG !== null &&
      item.nutrition.fatG !== null
    ) {
      itemsWithMacros += 1;
      totalKcal += item.nutrition.energyKcal;
      totalProtein += item.nutrition.proteinG;
      totalCarb += item.nutrition.carbG;
      totalFat += item.nutrition.fatG;
    }
  }

  const totalMeals = delivered.length;

  let topDishName = '—';
  let topDishCount = 0;
  for (const [name, cnt] of Object.entries(dishCounts)) {
    if (cnt > topDishCount) {
      topDishName = name;
      topDishCount = cnt;
    }
  }

  let topRestaurantName = '—';
  let topRestCount = 0;
  for (const [name, cnt] of Object.entries(restCounts)) {
    if (cnt > topRestCount) {
      topRestaurantName = name;
      topRestCount = cnt;
    }
  }

  const dayCount = Math.max(groupsByDay.size, 1);
  let totalDistinctGroups = 0;
  for (const set of groupsByDay.values()) {
    totalDistinctGroups += set.size;
  }
  const avgGroupsPerDay = totalDistinctGroups / dayCount;
  const foodGroupDiversityScore = Math.min(100, Math.round((avgGroupsPerDay / 6) * 100));

  const macroCoverage = Number((itemsWithMacros / totalMeals).toFixed(2));
  const hasEnoughMacroData = macroCoverage >= 0.6;

  return {
    totalMeals,
    dishRepeatRate: Number((topDishCount / totalMeals).toFixed(2)),
    topDishName,
    topDishCount,
    restaurantConcentration: Number((topRestCount / totalMeals).toFixed(2)),
    topRestaurantName,
    cuisineEntropy: shannonEntropyNormalized(cuisineCounts),
    foodGroupDiversityScore,
    friedShare: Number((friedCount / totalMeals).toFixed(2)),
    macroCoverage,
    avgDailyEnergyKcal: hasEnoughMacroData ? Math.round(totalKcal / dayCount) : null,
    avgDailyProteinG: hasEnoughMacroData ? Math.round(totalProtein / dayCount) : null,
    avgDailyCarbG: hasEnoughMacroData ? Math.round(totalCarb / dayCount) : null,
    avgDailyFatG: hasEnoughMacroData ? Math.round(totalFat / dayCount) : null,
    hasEnoughMacroData,
  };
}

/**
 * Deterministic rule triggers (Ch. 13.2):
 * Produces grounded, non-medical food-pattern suggestions citing factual IDs.
 */
export function generateNutritionRecommendations(
  history: HistoricalMealRecord[],
  catalog: MenuItem[],
  student: StudentPersona
): NutritionRecommendation[] {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const recent = history.filter((h) => h.outcome === 'FOLLOWED').slice(-14);
  if (recent.length < 4) return [];

  const recs: NutritionRecommendation[] = [];

  // Trigger 1: Same grain item >= 4 times in recent window
  const grainCounts = new Map<string, { count: number; sampleItem: MenuItem }>();
  for (const h of recent) {
    const item = byId.get(h.menuItemId);
    if (!item || !item.nutrition.grainRole) continue;
    const prev = grainCounts.get(item.nutrition.grainRole);
    grainCounts.set(item.nutrition.grainRole, {
      count: (prev?.count ?? 0) + 1,
      sampleItem: item,
    });
  }

  for (const [grain, info] of grainCounts.entries()) {
    if (info.count >= 4) {
      const alt = catalog.find(
        (c) =>
          c.available &&
          c.id !== info.sampleItem.id &&
          c.nutrition.grainRole !== grain &&
          c.nutrition.grainRole !== undefined &&
          isDietCompatible(student.diet, c) &&
          isAllergenSafe(student.allergens, c).safe &&
          c.pricePaise <= Math.round(info.sampleItem.pricePaise * 1.15)
      );
      if (alt) {
        recs.push({
          id: `rec-grain-${grain}`,
          trigger: `Same grain (${grain}) repeated ${info.count} times in recent meals`,
          factId: `F-GRAIN-${info.count}`,
          headline: `Try ${alt.name}`,
          explanation: `You had ${grain} dishes ${info.count} times recently. Swapping two meals adds variety within budget.`,
          fromItemId: info.sampleItem.id,
          fromItemName: info.sampleItem.name,
          toItemId: alt.id,
          toItemName: alt.name,
          toRestaurantName: alt.restaurantName,
          costDeltaPaise: alt.pricePaise - info.sampleItem.pricePaise,
          proteinDeltaG:
            alt.nutrition.proteinG !== null && info.sampleItem.nutrition.proteinG !== null
              ? alt.nutrition.proteinG - info.sampleItem.nutrition.proteinG
              : null,
          quality: alt.nutrition.quality,
          status: 'PENDING',
        });
      }
    }
  }

  // Trigger 2: Fried share > 35%
  const friedMeals = recent.filter((h) => byId.get(h.menuItemId)?.nutrition.fried);
  if (friedMeals.length / recent.length > 0.35) {
    const sampleFried = byId.get(friedMeals[0].menuItemId)!;
    const alt = catalog.find(
      (c) =>
        c.available &&
        !c.nutrition.fried &&
        c.id !== sampleFried.id &&
        isDietCompatible(student.diet, c) &&
        isAllergenSafe(student.allergens, c).safe &&
        c.pricePaise <= student.perMealCeilingPaise
    );
    if (alt) {
      const pct = Math.round((friedMeals.length / recent.length) * 100);
      recs.push({
        id: 'rec-fried-balance',
        trigger: `Fried meal share at ${pct}% (> 35% threshold)`,
        factId: `F-FRIED-${pct}`,
        headline: `Lighter swap: ${alt.name}`,
        explanation: `${pct}% of recent meals were fried. Swap one dinner to cut back while staying under ₹${student.perMealCeilingPaise / 100}.`,
        fromItemId: sampleFried.id,
        fromItemName: sampleFried.name,
        toItemId: alt.id,
        toItemName: alt.name,
        toRestaurantName: alt.restaurantName,
        costDeltaPaise: alt.pricePaise - sampleFried.pricePaise,
        proteinDeltaG:
          alt.nutrition.proteinG !== null && sampleFried.nutrition.proteinG !== null
            ? alt.nutrition.proteinG - sampleFried.nutrition.proteinG
            : null,
        quality: alt.nutrition.quality,
        status: 'PENDING',
      });
    }
  }

  // Trigger 3: Protein coverage below target
  const metrics = computeDiversityMetrics(recent, catalog);
  if (
    metrics.hasEnoughMacroData &&
    metrics.avgDailyProteinG !== null &&
    metrics.avgDailyProteinG < student.proteinTargetG
  ) {
    const lowestProtein = recent
      .map((h) => byId.get(h.menuItemId))
      .filter((i): i is MenuItem => Boolean(i && i.nutrition.proteinG !== null))
      .sort((a, b) => (a.nutrition.proteinG ?? 0) - (b.nutrition.proteinG ?? 0))[0];

    const highProteinAlt = catalog
      .filter(
        (c) =>
          c.available &&
          c.nutrition.proteinG !== null &&
          c.nutrition.proteinG >= 18 &&
          isDietCompatible(student.diet, c) &&
          isAllergenSafe(student.allergens, c).safe &&
          c.pricePaise <= student.perMealCeilingPaise
      )
      .sort((a, b) => (b.nutrition.proteinG ?? 0) - (a.nutrition.proteinG ?? 0))[0];

    if (lowestProtein && highProteinAlt && lowestProtein.id !== highProteinAlt.id) {
      recs.push({
        id: 'rec-protein-gap',
        trigger: `Average daily protein (${metrics.avgDailyProteinG}g) below your ${student.proteinTargetG}g preference`,
        factId: `F-PROT-${metrics.avgDailyProteinG}`,
        headline: `Boost protein: ${highProteinAlt.name}`,
        explanation: `Your daily protein averages ${metrics.avgDailyProteinG}g (goal: ${student.proteinTargetG}g). This bowl adds ${highProteinAlt.nutrition.proteinG}g protein.`,
        fromItemId: lowestProtein.id,
        fromItemName: lowestProtein.name,
        toItemId: highProteinAlt.id,
        toItemName: highProteinAlt.name,
        toRestaurantName: highProteinAlt.restaurantName,
        costDeltaPaise: highProteinAlt.pricePaise - lowestProtein.pricePaise,
        proteinDeltaG:
          highProteinAlt.nutrition.proteinG !== null && lowestProtein.nutrition.proteinG !== null
            ? highProteinAlt.nutrition.proteinG - lowestProtein.nutrition.proteinG
            : null,
        quality: highProteinAlt.nutrition.quality,
        status: 'PENDING',
      });
    }
  }

  return recs;
}
