import { MONEY_POLICY_MAX_PAISA, MAX_PAGE_LIMIT, DEFAULT_PAGE_LIMIT } from '../../config/constants.mjs';

// ---- Money (integer paise only; never floats) ----
export function assertPaise(value, field = 'amount') {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw Object.assign(new Error(`${field} must be an integer number of paise`), { code: 'VALIDATION_ERROR', status: 400 });
  }
  if (value < 0) throw Object.assign(new Error(`${field} must not be negative`), { code: 'VALIDATION_ERROR', status: 400 });
  if (value > MONEY_POLICY_MAX_PAISA) {
    throw Object.assign(new Error(`${field} exceeds the maximum allowed amount`), { code: 'VALIDATION_ERROR', status: 400 });
  }
  return value;
}

export function sumPaise(values) {
  let total = 0;
  for (const v of values) {
    if (!Number.isSafeInteger(v) || v < 0) throw new Error('invalid paise summand');
    total += v;
    if (!Number.isSafeInteger(total)) throw new Error('paise total overflow');
  }
  return total;
}

// Accepts "125.50" | 125.5 | 12550(paise int?) -> paise. Strings are rupees; numbers may be rupees.
export function rupeesToPaise(input, field = 'amount') {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) throw Object.assign(new Error(`${field} is invalid`), { code: 'VALIDATION_ERROR', status: 400 });
    const rounded = Math.round(input * 100);
    if (Math.abs(input * 100 - rounded) > 1e-6) {
      throw Object.assign(new Error(`${field} supports at most two decimal places`), { code: 'VALIDATION_ERROR', status: 400 });
    }
    return assertPaise(rounded, field);
  }
  if (typeof input === 'string') {
    const t = input.trim().replace(/^₹/, '');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) {
      throw Object.assign(new Error(`${field} must look like 125.50 (max two decimals)`), { code: 'VALIDATION_ERROR', status: 400 });
    }
    const [rs, ps = ''] = t.split('.');
    return assertPaise(Number(rs) * 100 + Number((ps + '00').slice(0, 2)), field);
  }
  throw Object.assign(new Error(`${field} must be a number or decimal string`), { code: 'VALIDATION_ERROR', status: 400 });
}

export function paiseToRupees(paise) {
  assertPaise(paise);
  return paise / 100;
}

export function formatInrPaise(paise) {
  assertPaise(paise);
  const abs = paise / 100;
  const formatted = Number.isInteger(abs)
    ? abs.toLocaleString('en-IN')
    : abs.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `₹${formatted}`;
}

// ---- Dates ----
export function assertValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    throw Object.assign(new Error(`Invalid IANA timezone: ${tz}`), { code: 'VALIDATION_ERROR', status: 400 });
  }
}

export function toDateOnlyUTC(d) {
  return d.toISOString().slice(0, 10);
}

// Local calendar date (YYYY-MM-DD) in tz for an instant.
export function zonedDateOnly(instant, timeZone) {
  assertValidTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// Monday-start week range containing `date` in tz. Returns {start,end} as UTC midnights of local dates.
export function weekRange(date, timeZone) {
  assertValidTimeZone(timeZone);
  const local = zonedDateOnly(date, timeZone);
  const [y, m, d] = local.split('-').map(Number);
  const noon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dow = (noon.getUTCDay() + 6) % 7; // Mon=0
  const start = new Date(Date.UTC(y, m - 1, d - dow, 0, 0, 0));
  const end = new Date(Date.UTC(y, m - 1, d - dow + 6, 0, 0, 0));
  return { start, end };
}

export function monthRange(year, month /* 1-12 */) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw Object.assign(new Error('month must be 1-12 with integer year'), { code: 'VALIDATION_ERROR', status: 400 });
  }
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 0, 0, 0));
  return { start, end };
}

export function eachDay(startUTC, endUTC) {
  const days = [];
  const cur = new Date(startUTC);
  while (cur <= endUTC) {
    days.push(new Date(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

// ---- Pagination ----
export function parsePagination(query, allowedSort = []) {
  const limitRaw = Number(query.limit ?? DEFAULT_PAGE_LIMIT);
  const limit = Number.isInteger(limitRaw) ? Math.min(Math.max(limitRaw, 1), MAX_PAGE_LIMIT) : DEFAULT_PAGE_LIMIT;
  const pageRaw = Number(query.page ?? 1);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  let sort = query.sort;
  if (sort && !allowedSort.includes(sort)) sort = allowedSort[0];
  return { limit, page, skip: (page - 1) * limit, sort: sort || null };
}

// ---- Misc ----
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/.test(email);
}
