import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { requestId } from './middleware/requestId.mjs';
import { notFound, errorHandler } from './middleware/errorHandler.mjs';
import { v1Router } from './http/routes/index.mjs';
import { translateLanguage, safeTranslationError } from './translationService.mjs';
import { isDbConnected } from './shared/db/connect.mjs';
import { logger } from './shared/logger/logger.mjs';
import { config } from './config/env.mjs';
import { isAuthorizedWorkerTrigger } from './jobs/workerTrigger.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

const translationAttempts = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 3;

function translationRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const current = translationAttempts.get(key);
  const windowState = !current || now - current.startedAt >= RATE_WINDOW_MS
    ? { startedAt: now, count: 0 }
    : current;
  if (windowState.count >= RATE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((windowState.startedAt + RATE_WINDOW_MS - now) / 1000)));
    return res.status(429).json({ error: 'temporarily_unavailable' });
  }
  windowState.count += 1;
  translationAttempts.set(key, windowState);
  next();
}

async function handleTranslate(req, res) {
  try {
    if (!req.body || Object.keys(req.body).length !== 1 || typeof req.body.languageName !== 'string') {
      return res.status(400).json({ error: 'invalid_language_name' });
    }
    // Shared DB cache: serve validated packs across processes when available.
    const name = req.body.languageName;
    if (isDbConnected()) {
      try {
        const { LanguagePack } = await import('./modules/i18n/languagePack.model.mjs');
        const key = `gpt-6-luna:v2:${name.normalize('NFKC').trim().toLocaleLowerCase()}`;
        const hit = await LanguagePack.findOne({ key }).lean().exec();
        if (hit) {
          res.setHeader('Cache-Control', 'no-store');
          return res.json({
            id: hit.languageId, nativeName: hit.nativeName, locale: hit.locale, dir: hit.dir,
            translations: hit.translations, cached: true,
          });
        }
      } catch { /* fall through to the translation service */ }
    }
    const result = await translateLanguage(name);
    if (isDbConnected() && result && !result.cached) {
      try {
        const { LanguagePack } = await import('./modules/i18n/languagePack.model.mjs');
        const { validateTranslationPack } = await import('./translationValidation.mjs');
        const catalog = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/i18n/locales/en.json'), 'utf8'));
        const checked = validateTranslationPack(
          { language_valid: true, language_code: result.locale, native_name: result.nativeName, translations: result.translations },
          catalog,
        );
        const key = `gpt-6-luna:v2:${name.normalize('NFKC').trim().toLocaleLowerCase()}`;
        await LanguagePack.updateOne(
          { key },
          {
            $set: {
              key, languageName: name.trim(), languageId: result.id, nativeName: checked.nativeName,
              locale: checked.languageCode, dir: result.dir, model: 'gpt-6-luna', catalogVersion: 2,
              translations: checked.translations,
            },
          },
          { upsert: true },
        ).exec();
      } catch { /* cache failures must not fail translation */ }
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json(result);
  } catch (error) {
    const mapped = safeTranslationError(error);
    return res.status(mapped.status).json({ error: mapped.error });
  }
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: false, // SPA + inline Vite assets; API responses are JSON.
    crossOriginEmbedderPolicy: false,
  }));
  app.use(requestId);
  app.use((req, res, next) => {
    // Private authenticated API responses must not be cached by intermediaries.
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '100kb', strict: true }));
  app.use(cookieParser());

  app.use((req, _res, next) => {
    logger.debug({ method: req.method, path: req.path }, 'request');
    next();
  });

  // Liveness: process is up. Readiness: required deps (Mongo) are usable.
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', env: config.nodeEnv });
  });
  app.get('/readyz', (_req, res) => {
    const db = isDbConnected();
    res.status(db ? 200 : 503).json({ status: db ? 'ready' : 'degraded', db, translation: 'ok' });
  });

  // Optional no-card scheduler: GitHub Actions calls this bounded, secret-protected
  // endpoint. No database credentials leave Render; job and outbox leases remain
  // the source of truth for safe claims and retries.
  app.post('/internal/worker/run', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!config.workerTriggerSecret || config.workerTriggerSecret.length < 32) {
      return res.status(503).json({ error: 'worker_trigger_not_configured' });
    }
    if (!isAuthorizedWorkerTrigger(req.get('authorization'), config.workerTriggerSecret)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'database_unavailable', retryable: true });
    }
    try {
      const { runWorkerCycle } = await import('./jobs/workerRuntime.mjs');
      const result = await runWorkerCycle({
        owner: `scheduled-${randomUUID()}`,
        limit: config.workerTriggerBatchLimit,
      });
      return res.status(200).json({ status: 'completed', ...result });
    } catch (err) {
      if (err?.code === 'WORKER_CYCLE_BUSY') {
        return res.status(409).json({ error: 'worker_cycle_busy', retryable: true });
      }
      logger.error({ err: err?.message, code: err?.code }, 'scheduled worker cycle failed');
      return res.status(500).json({ error: 'worker_cycle_failed', retryable: true });
    }
  });

  // Preserved legacy translation route + versioned alias.
  app.post('/api/i18n/translate', translationRateLimit, handleTranslate);
  app.post('/api/v1/i18n/translate', translationRateLimit, handleTranslate);

  app.use('/api/v1', v1Router);

  // Unknown API routes -> JSON 404 (never the SPA shell).
  app.use(notFound);

  app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use('/assets', (_req, res) => { res.status(404).end(); });
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));

  app.get('*', (req, res) => {
    if (!fs.existsSync(indexHtmlPath)) {
      res.status(503).send('Build output not found. Run "npm run build" first.');
      return;
    }
    if (req.path.startsWith('/assets/')) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtmlPath);
  });

  app.use(errorHandler);
  return app;
}
