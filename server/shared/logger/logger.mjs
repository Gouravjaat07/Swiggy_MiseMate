import pino from 'pino';
import { config } from '../../config/env.mjs';

// Structured logger with aggressive redaction of secrets. Never log raw credentials.
export const REDACTED_PATHS = [
  'password',
  '*.password',
  'passwordHash',
  '*.passwordHash',
  'sessionToken',
  '*.sessionToken',
  'csrfToken',
  '*.csrfToken',
  'tokenHash',
  '*.tokenHash',
  'csrfTokenHash',
  '*.csrfTokenHash',
  'apiKey',
  '*.apiKey',
  'OPENAI_API_KEY',
  '*.OPENAI_API_KEY',
  'authorization',
  'req.headers.authorization',
  'req.headers.cookie',
  '*.cookie',
  'set-cookie',
  '*.DATABASE_URL',
  '*.MONGODB_URI',
];

export function createLogger() {
  return pino({
    level: config.logLevel === 'silent' ? 'silent' : config.logLevel,
    redact: { paths: REDACTED_PATHS, censor: '[REDACTED]' },
    base: { service: 'misemate-api' },
  });
}

export const logger = createLogger();
