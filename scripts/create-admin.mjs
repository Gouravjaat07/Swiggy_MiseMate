// Guarded admin provisioning for development/staging.
// Usage: CREATE_ADMIN_TOKEN=<shared-secret> node scripts/create-admin.mjs <email> <password> <token>
// The token must match CREATE_ADMIN_TOKEN; there is no default and no public path.
import 'dotenv/config';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { User } from '../server/modules/auth/user.model.mjs';
import { StudentProfile } from '../server/modules/users/profile.model.mjs';
import { UserPreferences } from '../server/modules/users/preferences.model.mjs';
import { hashPassword, checkPasswordStrength } from '../server/modules/auth/crypto.mjs';
import { normalizeEmail, isValidEmail } from '../server/shared/utils/utils.mjs';

async function main() {
  const [emailRaw, password, token] = process.argv.slice(2);
  const expected = process.env.CREATE_ADMIN_TOKEN || '';
  if (!expected || token !== expected) {
    console.error('create-admin: invalid or missing setup token.');
    process.exit(1);
  }
  const email = normalizeEmail(emailRaw || '');
  if (!isValidEmail(email)) { console.error('create-admin: invalid email.'); process.exit(1); }
  const issues = checkPasswordStrength(password || '');
  if (issues.length > 0) { console.error(`create-admin: ${issues[0]}`); process.exit(1); }

  await connectDb();
  try {
    let user = await User.findOne({ emailNormalized: email }).exec();
    if (user) {
      user.role = 'ADMIN';
      user.status = 'ACTIVE';
      user.passwordHash = await hashPassword(password);
      await user.save();
      console.log(`admin updated: ${email}`);
    } else {
      user = await User.create({ emailNormalized: email, passwordHash: await hashPassword(password), role: 'ADMIN', status: 'ACTIVE' });
      await StudentProfile.create({ userId: user._id, displayName: 'Administrator' });
      await UserPreferences.create({ userId: user._id });
      console.log(`admin created: ${email}`);
    }
  } finally {
    await disconnectDb();
  }
}

main().then(
  () => process.exit(0),
  (err) => { console.error(err?.message || err); process.exit(1); },
);
