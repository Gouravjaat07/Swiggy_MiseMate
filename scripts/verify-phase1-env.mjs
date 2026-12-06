
import 'dotenv/config';
import mongoose from 'mongoose';
import OpenAI from 'openai';

let failures = 0;

function pass(name, detail = '') {
  console.log(`✅ PASS: ${name}${detail ? ` — ${detail}` : ''}`);
}

function fail(name, detail = '') {
  failures++;
  console.log(`❌ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
}

function warn(name, detail = '') {
  console.log(`⚠️ SKIP: ${name}${detail ? ` — ${detail}` : ''}`);
}

function safeDatabaseError(error) {
  const code = error?.code ?? error?.codeName ?? error?.name ?? 'UNKNOWN';
  if (code === 18 || code === 'AuthenticationFailed') {
    return 'Database authentication failed. Check Atlas credentials.';
  }
  if (code === 'ENOTFOUND') return 'Database hostname could not be resolved.';
  if (code === 'ETIMEDOUT' || code === 'ECONNREFUSED') {
    return 'Connection timed out or was refused.';
  }
  if (String(error?.message).includes('replica set')) {
    return 'Replica-set/transaction support unavailable.';
  }
  return `Connection check failed (${String(code).slice(0, 60)}).`;
}

async function checkMongo(label, uri) {
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
    fail(label, 'Missing or invalid MongoDB URI format.');
    return;
  }

  let connection;

  try {
    connection = mongoose.createConnection(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });

    await connection.asPromise();

    const hello = await connection.db.admin().command({ hello: 1 });

    if (!hello.setName && hello.msg !== 'isdbgrid') {
      throw new Error('Replica set or mongos required for transactions.');
    }

    const session = await connection.startSession();

    try {
      session.startTransaction();
      await connection.db.collection('users').findOne({}, { session });
      await session.commitTransaction();
    } catch (error) {
      if (session.inTransaction()) await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }

    pass(label, 'Connected; replica-set transaction read succeeded.');
  } catch (error) {
    fail(label, safeDatabaseError(error));
  } finally {
    if (connection) await connection.close().catch(() => {});
  }
}

async function main() {
  console.log('\n--- SWIGGY MISEMATE ENVIRONMENT CHECK ---\n');

  // 1. Session secret
  const secret = process.env.SESSION_SECRET ?? '';
  const secretValid =
    Buffer.byteLength(secret, 'utf8') >= 32 &&
    !/replace-with|change-me|your-secret/i.test(secret);

  if (secretValid) {
    pass('SESSION_SECRET', 'Present and at least 32 bytes.');
  } else {
    fail('SESSION_SECRET', 'Missing, placeholder, or shorter than 32 bytes.');
  }

  // 2. Main application database
  await checkMongo('MONGODB_URI', process.env.MONGODB_URI);

  // 3. Separate integration-test database
  if (process.env.MONGODB_URI_TEST) {
    await checkMongo('MONGODB_URI_TEST', process.env.MONGODB_URI_TEST);
  } else {
    warn('MONGODB_URI_TEST', 'Not configured; integration tests will skip.');
  }

  // 4. OpenAI API key and configured model
  const apiKey = process.env.OPENAI_API_KEY ?? '';
  const model = process.env.OPENAI_MODEL || 'gpt-6-luna';

  if (!apiKey || /replace-with|your-api-key/i.test(apiKey)) {
    fail('OPENAI_API_KEY', 'Missing or placeholder key.');
  } else {
    try {
      const openai = new OpenAI({
        apiKey,
        timeout: 25000,
        maxRetries: 0,
      });

      // One very small Responses API request to verify actual model access.
      await openai.responses.create({
        model,
        input: 'Reply with exactly OK.',
        max_output_tokens: 16,
        reasoning: { effort: 'none' },
      });

      pass('OPENAI_API_KEY', `Authentication and Responses API access succeeded (${model}).`);
    } catch (error) {
      const status = error?.status;
      if (status === 401) {
        fail('OPENAI_API_KEY', 'Authentication rejected (401).');
      } else if (status === 403) {
        fail('OPENAI_API_KEY', 'Key does not have permission (403).');
      } else if (status === 404) {
        fail('OPENAI_MODEL', `Model unavailable or not accessible: ${model}.`);
      } else if (status === 429) {
        fail('OPENAI_API_KEY', 'Rate limit, quota, or billing restriction (429).');
      } else {
        fail('OPENAI API', `Request failed (${error?.name ?? 'unknown error'}${status ? `, ${status}` : ''}).`);
      }
    }
  }

  console.log('\n--- RESULT ---');
  console.log(`Failures: ${failures}`);
  console.log('No environment secrets were printed.');

  process.exitCode = failures > 0 ? 1 : 0;
}

main().catch(() => {
  fail('ENVIRONMENT CHECK', 'Unexpected verification-script failure.');
  process.exitCode = 1;
});
