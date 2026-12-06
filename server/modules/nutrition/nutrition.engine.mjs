// Pure nutrition calculations (no database access).
export function shannonEntropyNormalized(counts) {
  const entries = Object.values(counts).filter((c) => c > 0);
  if (entries.length <= 1) return 0;
  const total = entries.reduce((s, n) => s + n, 0);
  if (total === 0) return 0;
  let h = 0;
  for (const c of entries) {
    const p = c / total;
    h -= p * Math.log2(p);
  }
  return Math.max(0, Math.min(1, Number((h / Math.log2(entries.length)).toFixed(3))));
}

export function emptyMetrics() {
  return {
    totalMeals: 0, dishRepeatRate: 0, topDishName: '—', topDishCount: 0,
    restaurantConcentration: 0, topRestaurantName: '—', cuisineEntropy: 0,
    foodGroupDiversityScore: 0, friedShare: 0, macroCoverage: 0,
    avgDailyEnergyKcal: null, avgDailyProteinG: null, avgDailyCarbG: null, avgDailyFatG: null,
    hasEnoughMacroData: false,
  };
}

// logs: nutrition records with { mealSnapshot:{name,restaurantName,cuisine}, nutritionFacts:{...}, quality }
export function summarizeLogs(logs) {
  if (!logs || logs.length === 0) return { ...emptyMetrics(), qualityBreakdown: {}, missingDataPct: 100, loggedDays: 0 };
  const dishCounts = {};
  const restCounts = {};
  const cuisineCounts = {};
  const qualityBreakdown = {};
  const byDay = new Map();
  let fried = 0;
  let withMacros = 0;
  let kcal = 0; let protein = 0; let carb = 0; let fat = 0;

  for (const log of logs) {
    const snap = log.mealSnapshot || {};
    const facts = log.nutritionFacts || {};
    dishCounts[snap.name || 'Unknown dish'] = (dishCounts[snap.name || 'Unknown dish'] || 0) + 1;
    restCounts[snap.restaurantName || 'Unknown'] = (restCounts[snap.restaurantName || 'Unknown'] || 0) + 1;
    cuisineCounts[snap.cuisine || 'Other'] = (cuisineCounts[snap.cuisine || 'Other'] || 0) + 1;
    qualityBreakdown[log.quality || 'UNKNOWN'] = (qualityBreakdown[log.quality || 'UNKNOWN'] || 0) + 1;
    if (snap.fried) fried += 1;
    const day = log.dateLabel || 'unknown';
    if (!byDay.has(day)) byDay.set(day, new Set());
    for (const g of snap.foodGroups || []) byDay.get(day).add(g);
    if (facts.energyKcal != null && facts.proteinG != null && facts.carbG != null && facts.fatG != null) {
      withMacros += 1;
      kcal += facts.energyKcal; protein += facts.proteinG; carb += facts.carbG; fat += facts.fatG;
    }
  }

  const total = logs.length;
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0] || ['—', 0];
  const [topDishName, topDishCount] = top(dishCounts);
  const [topRestaurantName, topRest] = top(restCounts);
  const days = Math.max(byDay.size, 1);
  let groups = 0;
  for (const s of byDay.values()) groups += s.size;
  const coverage = Number((withMacros / total).toFixed(2));
  const enough = coverage >= 0.6;

  return {
    totalMeals: total,
    dishRepeatRate: Number((topDishCount / total).toFixed(2)),
    topDishName, topDishCount,
    restaurantConcentration: Number((topRest / total).toFixed(2)),
    topRestaurantName,
    cuisineEntropy: shannonEntropyNormalized(cuisineCounts),
    foodGroupDiversityScore: Math.min(100, Math.round(((groups / days) / 6) * 100)),
    friedShare: Number((fried / total).toFixed(2)),
    macroCoverage: coverage,
    avgDailyEnergyKcal: enough ? Math.round(kcal / days) : null,
    avgDailyProteinG: enough ? Math.round(protein / days) : null,
    avgDailyCarbG: enough ? Math.round(carb / days) : null,
    avgDailyFatG: enough ? Math.round(fat / days) : null,
    hasEnoughMacroData: enough,
    qualityBreakdown,
    missingDataPct: Math.round((1 - coverage) * 100),
    loggedDays: byDay.size,
  };
}

// Deterministic rule-based recommendations over recent logs + eligible catalog items.
export function buildRecommendations({ logs, items, proteinTargetG, perMealCap }) {
  const recent = (logs || []).slice(-14);
  if (recent.length < 4) return [];
  const recs = [];
  const byId = new Map(items.map((i) => [String(i._id || i.id), i]));
  const itemOf = (log) => (log.menuItemId ? byId.get(String(log.menuItemId)) : null);

  // Trigger 1: same grain >= 4 times.
  const grains = new Map();
  for (const log of recent) {
    const item = itemOf(log);
    const grain = item?.nutrition?.grainRole || log.mealSnapshot?.grainRole;
    if (!grain) continue;
    const prev = grains.get(grain) || { count: 0, sample: item || log };
    prev.count += 1;
    grains.set(grain, prev);
  }
  for (const [grain, info] of grains) {
    if (info.count >= 4) {
      const samplePrice = info.sample?.pricePaise ?? info.sample?.mealSnapshot?.pricePaise ?? perMealCap ?? Number.MAX_SAFE_INTEGER;
      const alt = items.find((c) => c.nutrition?.grainRole && c.nutrition.grainRole !== grain
        && String(c._id || c.id) !== String(info.sample?._id || info.sample?.id || info.sample?.menuItemId || '')
        && c.pricePaise <= Math.round(samplePrice * 1.15));
      if (alt) {
        recs.push({
          key: `grain-${grain}`,
          triggerFacts: { rule: 'GRAIN_REPEAT', grain, count: info.count },
          fromItemId: info.sample?._id || info.sample?.id || info.sample?.menuItemId || null,
          fromItemName: info.sample?.name || info.sample?.mealSnapshot?.name || 'recent meals',
          toItemId: alt._id || alt.id, toItemName: alt.name, toRestaurantName: alt.restaurantName || '',
          headline: `Try ${alt.name}`,
          reason: `You had ${grain} dishes ${info.count} times recently. Swapping two meals adds variety within budget.`,
          costDeltaPaise: alt.pricePaise - samplePrice,
          proteinDeltaG: alt.nutrition?.proteinG != null && info.sample?.nutrition?.proteinG != null
            ? alt.nutrition.proteinG - info.sample.nutrition.proteinG : null,
          quality: alt.nutrition?.quality || 'UNKNOWN',
        });
      }
    }
  }

  // Trigger 2: fried share > 35%.
  const friedCount = recent.filter((l) => l.mealSnapshot?.fried).length;
  if (friedCount / recent.length > 0.35) {
    const sample = recent.find((l) => l.mealSnapshot?.fried);
    const sampleItem = sample ? itemOf(sample) : null;
    const alt = items.find((c) => !c.nutrition?.fried
      && String(c._id || c.id) !== String(sample?.menuItemId || '')
      && (perMealCap == null || c.pricePaise <= perMealCap));
    if (alt && sample) {
      const pct = Math.round((friedCount / recent.length) * 100);
      const samplePrice = sampleItem?.pricePaise ?? sample.mealSnapshot?.pricePaise ?? 0;
      recs.push({
        key: 'fried-balance',
        triggerFacts: { rule: 'FRIED_SHARE', pct },
        fromItemId: sample.menuItemId || null,
        fromItemName: sample.mealSnapshot?.name || 'fried meals',
        toItemId: alt._id || alt.id, toItemName: alt.name, toRestaurantName: alt.restaurantName || '',
        headline: `Lighter swap: ${alt.name}`,
        reason: `${pct}% of recent meals were fried. Swap one dinner to cut back while staying in budget.`,
        costDeltaPaise: alt.pricePaise - samplePrice,
        proteinDeltaG: alt.nutrition?.proteinG != null && sampleItem?.nutrition?.proteinG != null
          ? alt.nutrition.proteinG - sampleItem.nutrition.proteinG : null,
        quality: alt.nutrition?.quality || 'UNKNOWN',
      });
    }
  }

  // Trigger 3: protein below target.
  const metrics = summarizeLogs(recent);
  if (metrics.hasEnoughMacroData && metrics.avgDailyProteinG != null && metrics.avgDailyProteinG < proteinTargetG) {
    const sorted = recent
      .map((l) => ({ log: l, p: l.nutritionFacts?.proteinG }))
      .filter((e) => e.p != null)
      .sort((a, b) => a.p - b.p);
    const lowest = sorted[0]?.log;
    const alt = items
      .filter((c) => c.nutrition?.proteinG != null && c.nutrition.proteinG >= 18
        && (perMealCap == null || c.pricePaise <= perMealCap))
      .sort((a, b) => (b.nutrition.proteinG || 0) - (a.nutrition.proteinG || 0))[0];
    if (lowest && alt && String(alt._id || alt.id) !== String(lowest.menuItemId || '')) {
      const lowPrice = itemOf(lowest)?.pricePaise ?? lowest.mealSnapshot?.pricePaise ?? 0;
      recs.push({
        key: 'protein-gap',
        triggerFacts: { rule: 'PROTEIN_GAP', avg: metrics.avgDailyProteinG, target: proteinTargetG },
        fromItemId: lowest.menuItemId || null,
        fromItemName: lowest.mealSnapshot?.name || 'recent meals',
        toItemId: alt._id || alt.id, toItemName: alt.name, toRestaurantName: alt.restaurantName || '',
        headline: `Boost protein: ${alt.name}`,
        reason: `Daily protein averages ${metrics.avgDailyProteinG}g (goal ${proteinTargetG}g). This adds ${alt.nutrition.proteinG}g protein.`,
        costDeltaPaise: alt.pricePaise - lowPrice,
        proteinDeltaG: alt.nutrition.proteinG - (lowest.nutritionFacts.proteinG || 0),
        quality: alt.nutrition?.quality || 'UNKNOWN',
      });
    }
  }
  return recs;
}
