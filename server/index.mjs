import 'dotenv/config';
import { createApp } from './app.mjs';
import { connectDb, disconnectDb } from './shared/db/connect.mjs';
import { logger } from './shared/logger/logger.mjs';
import { config } from './config/env.mjs';

export async function start() {
  const app = createApp();

  if (config.mongodbUri) {
    try {
      await connectDb();
      logger.info('Connected to MongoDB.');
    } catch (err) {
      logger.error({ err: err?.message }, 'MongoDB connection failed at startup');
      if (config.isProd) throw err; // fail fast in production; degrade honestly in dev
    }
  } else if (config.isProd) {
    throw new Error('MONGODB_URI is required in production');
  } else {
    logger.warn('MONGODB_URI is not set; API routes requiring the database will return 503 until configured.');
  }

  if (config.sessionSecretIsEphemeral) {
    logger.warn('SESSION_SECRET is not set; using an ephemeral dev secret. Sessions will not survive restarts.');
  }

  const server = app.listen(config.port, config.host, () => {
    logger.info(`Swiggy MiseMate API listening on http://${config.host}:${config.port} (${config.nodeEnv})`);
  });

  async function shutdown(signal) {
    logger.info({ signal }, 'Shutting down gracefully.');
    server.close(async () => {
      try {
        await disconnectDb();
      } catch { /* already closed */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun || process.argv[1]?.endsWith('server.mjs') || process.argv[1]?.endsWith('index.mjs')) {
  start().catch((err) => {
    logger.error({ err: err?.message }, 'Failed to start server');
    process.exit(1);
  });
}
