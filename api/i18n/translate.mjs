import { translateLanguage, safeTranslationError } from '../../server/translationService.mjs';

const attempts = new Map();
const WINDOW_MS = 60_000;
const LIMIT = 3;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const key = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const bucket = attempts.get(key);
  const state = !bucket || now - bucket.startedAt >= WINDOW_MS ? { startedAt: now, count: 0 } : bucket;
  if (state.count >= LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((state.startedAt + WINDOW_MS - now) / 1000)));
    return res.status(429).json({ error: 'temporarily_unavailable' });
  }
  state.count += 1;
  attempts.set(key, state);
  try {
    let body = req.body;
    if (typeof body === 'string') {
      if (Buffer.byteLength(body) > 3072) return res.status(413).json({ error: 'invalid_language_name' });
      body = JSON.parse(body);
    }
    if (!body || Object.keys(body).length !== 1 || typeof body.languageName !== 'string') {
      return res.status(400).json({ error: 'invalid_language_name' });
    }
    const result = await translateLanguage(body.languageName);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(result);
  } catch (error) {
    const mapped = safeTranslationError(error);
    return res.status(mapped.status).json({ error: mapped.error });
  }
}
