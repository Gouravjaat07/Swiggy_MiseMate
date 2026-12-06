import mongoose from 'mongoose';
import { config } from '../../config/env.mjs';
import { logger } from '../logger/logger.mjs';
import { resolveDbName } from './dbName.mjs';

let connecting = null;

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDb(uri = config.mongodbUri, options = {}) {
  if (isDbConnected()) return mongoose.connection;
  if (!uri) {
    throw Object.assign(new Error('MONGODB_URI is not configured'), { code: 'DB_NOT_CONFIGURED' });
  }
  // Resolve through the shared resolver so every connector (API, worker,
  // seed, scripts) lands on the same database — never the driver's silent
  // `test` fallback when the URI has no database path.
  let dbName;
  try {
    // A caller-supplied URI (integration tests, migrations) resolves from its
    // own path; the configured MONGODB_DB_NAME only applies to the default URI.
    const configured = uri === config.mongodbUri ? config.mongodbDbName : '';
    dbName = options.dbName || resolveDbName({ mongodbUri: uri, explicitDbName: configured });
  } catch (err) {
    throw Object.assign(
      new Error(`Database name is not configured: ${err.message} Set MONGODB_DB_NAME or include a database path in MONGODB_URI.`),
      { code: 'DB_NOT_CONFIGURED' },
    );
  }
  if (!connecting) {
    mongoose.set('strictQuery', true);
    connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, dbName, ...options }).then(
      (m) => { connecting = null; return m.connection; },
      (err) => { connecting = null; throw err; },
    );
  }
  return connecting;
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

mongoose.connection.on('error', (err) => {
  logger.error({ err: err?.message }, 'mongodb connection error');
});
