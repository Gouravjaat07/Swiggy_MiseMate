// Central environment configuration. Single source of truth for server settings.
// Fails fast in production when mandatory configuration is missing.
const NODE_ENVS = ['development', 'test', 'production'];

function asInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) ? n : NaN;
}

function asBool(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  return raw === 'true' || raw === '1';
}

export function loadConfig(env = process.env) {
  const nodeEnv = (env.NODE_ENV || 'development').toLowerCase();
  const errors = [];
  if (!NODE_ENVS.includes(nodeEnv)) errors.push(`NODE_ENV must be one of ${NODE_ENVS.join(', ')}`);
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const sessionSecret = env.SESSION_SECRET || '';
  if (isProd && sessionSecret.length < 32) {
    errors.push('SESSION_SECRET must be at least 32 characters in production');
  }
  const mongodbUri = env.MONGODB_URI || '';
  const mongodbDbName = (env.MONGODB_DB_NAME || '').trim();
  if (isProd && !mongodbUri) errors.push('MONGODB_URI is required in production');

  const openaiModel = env.OPENAI_MODEL || 'gpt-6-luna';
  if (openaiModel !== 'gpt-6-luna') errors.push('OPENAI_MODEL must be gpt-6-luna (pinned provider config)');

  const idleMinutes = asInt(env.SESSION_IDLE_TIMEOUT_MINUTES, 60);
  const absoluteHours = asInt(env.SESSION_ABSOLUTE_TIMEOUT_HOURS, 168);
  if (!Number.isInteger(idleMinutes) || idleMinutes <= 0) errors.push('SESSION_IDLE_TIMEOUT_MINUTES must be a positive integer');
  if (!Number.isInteger(absoluteHours) || absoluteHours <= 0) errors.push('SESSION_ABSOLUTE_TIMEOUT_HOURS must be a positive integer');

  const emailMode = env.EMAIL_VERIFICATION_MODE || 'disabled';
  if (!['disabled', 'dev-passthrough'].includes(emailMode)) {
    errors.push('EMAIL_VERIFICATION_MODE must be disabled or dev-passthrough');
  }
  if (emailMode === 'dev-passthrough' && isProd) {
    errors.push('EMAIL_VERIFICATION_MODE=dev-passthrough is forbidden in production');
  }

  if (errors.length > 0) {
    const err = new Error(`Invalid server configuration: ${errors.join('; ')}`);
    err.code = 'CONFIG_ERROR';
    throw err;
  }

  return {
    nodeEnv,
    isProd,
    isTest,
    isDev: nodeEnv === 'development',
    port: asInt(env.PORT, 3001) || 3001,
    host: env.HOST || '0.0.0.0',
    mongodbUri,
    mongodbDbName,
    sessionSecret: sessionSecret || 'dev-only-ephemeral-secret-not-for-production',
    sessionSecretIsEphemeral: !sessionSecret,
    appOrigin: env.APP_ORIGIN || 'http://localhost:3000',
    cookieDomain: env.COOKIE_DOMAIN || '',
    cookieSecure: asBool(env.COOKIE_SECURE, isProd),
    openaiApiKey: env.OPENAI_API_KEY || '',
    openaiModel,
    logLevel: env.LOG_LEVEL || (isTest ? 'silent' : 'info'),
    sessionIdleMinutes: idleMinutes,
    sessionAbsoluteHours: absoluteHours,
    emailVerificationMode: emailMode,
    requireAdultAttestation: asBool(env.REQUIRE_ADULT_ATTESTATION, true),
    termsNoticeVersion: env.TERMS_NOTICE_VERSION || 'phase-1-v1',
    privacyNoticeVersion: env.PRIVACY_NOTICE_VERSION || 'phase-1-v1',
    corsOrigins: (env.CORS_ORIGINS || env.APP_ORIGIN || 'http://localhost:3000')
      .split(',').map((s) => s.trim()).filter(Boolean),
    // Phase 2 worker / simulation settings (validated bounds, safe defaults).
    workerEnabled: asBool(env.WORKER_ENABLED, false),
    workerPollMs: Math.min(Math.max(asInt(env.WORKER_POLL_INTERVAL_MS, 3000) || 3000, 500), 60000),
    workerConcurrency: Math.min(Math.max(asInt(env.WORKER_CONCURRENCY, 5) || 5, 1), 32),
    workerLeaseMs: Math.min(Math.max(asInt(env.WORKER_LEASE_MS, 30000) || 30000, 5000), 300000),
    workerMaxAttempts: Math.min(Math.max(asInt(env.WORKER_MAX_ATTEMPTS, 8) || 8, 1), 25),
    workerTriggerSecret: env.WORKER_TRIGGER_SECRET || '',
    workerTriggerBatchLimit: Math.min(Math.max(asInt(env.WORKER_TRIGGER_BATCH_LIMIT, 2) || 2, 1), 8),
    mockPaymentScenario: ['SUCCESS', 'FAILURE', 'PENDING'].includes(env.MOCK_PAYMENT_DEFAULT_SCENARIO)
      ? env.MOCK_PAYMENT_DEFAULT_SCENARIO : 'PENDING',
    autoOrderMaxDaysAhead: Math.min(Math.max(asInt(env.AUTO_ORDER_MAX_DAYS_AHEAD, 30) || 30, 1), 90),
    pickupCodeTtlMinutes: Math.min(Math.max(asInt(env.PICKUP_CODE_TTL_MINUTES, 30) || 30, 5), 1440),
    pickupCodeMaxAttempts: Math.min(Math.max(asInt(env.PICKUP_CODE_MAX_ATTEMPTS, 5) || 5, 1), 20),
    orderPriceTolerancePct: 10,
    workerId: env.WORKER_ID || `worker-${Math.random().toString(36).slice(2, 10)}`,
  };
}

export const config = loadConfig();
