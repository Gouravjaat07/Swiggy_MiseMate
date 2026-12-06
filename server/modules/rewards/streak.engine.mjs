// Pure deterministic streak computation over eligible events + pauses.
// All dates are service-date strings (YYYY-MM-DD) in the student's timezone.
export const STREAK_ELIGIBLE = new Set(['SIMULATED_ORDER_DELIVERED', 'MESS_MEAL_SELF_REPORTED']);

function addDays(label, n) {
  const d = new Date(`${label}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function computeStreak({ events, pauses, today }) {
  const eligibleDays = new Set();
  for (const e of events || []) {
    if (STREAK_ELIGIBLE.has(e.eventType)) eligibleDays.add(e.serviceDate);
  }
  const pauseDays = new Set((pauses || []).filter((p) => p.status !== 'CANCELLED').map((p) => p.serviceDate));

  // Current: walk back from today (today may be incomplete -> start yesterday if missing).
  let current = 0;
  let cursor = today;
  if (!eligibleDays.has(cursor) && !pauseDays.has(cursor)) cursor = addDays(cursor, -1);
  while (eligibleDays.has(cursor) || pauseDays.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  // Best: longest run over the union window.
  const allDays = [...new Set([...eligibleDays, ...pauseDays])].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of allDays) {
    if (prev && addDays(prev, 1) === day) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = day;
  }
  const lastServiceDate = [...eligibleDays].sort().pop() || '';
  return { current, best, lastServiceDate };
}
