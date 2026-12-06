import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, loginSchema } from '../../server/modules/auth/auth.schema.mjs';
import { profilePatchSchema, preferencesSchema, consentSchema } from '../../server/modules/users/users.schema.mjs';
import { generateSchema, blankSchema, draftPatchSchema } from '../../server/modules/plans/plan.schema.mjs';

const goodRegister = {
  email: 'Student@Campus.edu', password: 'Str0ng!Pass', displayName: 'Aarav',
  adultConfirmed: true,
};

test('registration schema normalizes email and rejects unknown fields', () => {
  const out = registerSchema.safeParse(goodRegister);
  assert.ok(out.success);
  assert.equal(out.data.email, 'student@campus.edu');
  assert.ok(!registerSchema.safeParse({ ...goodRegister, role: 'ADMIN' }).success);
  assert.ok(!registerSchema.safeParse({ ...goodRegister, adultConfirmed: false }).success);
  assert.ok(!registerSchema.safeParse({ ...goodRegister, email: 'nope' }).success);
  assert.ok(!registerSchema.safeParse({ ...goodRegister, password: 'short' }).success);
});

test('login schema requires both fields', () => {
  assert.ok(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success);
  assert.ok(!loginSchema.safeParse({ email: 'a@b.co' }).success);
  assert.ok(!loginSchema.safeParse({ email: 'a@b.co', password: 'x', extra: 1 }).success);
});

test('profile patch rejects privileged fields', () => {
  assert.ok(profilePatchSchema.safeParse({ displayName: 'Meera' }).success);
  assert.ok(!profilePatchSchema.safeParse({ role: 'ADMIN' }).success);
  assert.ok(!profilePatchSchema.safeParse({ passwordHash: 'x' }).success);
  assert.ok(!profilePatchSchema.safeParse({ profileVersion: 99 }).success);
});

test('preferences schema enforces enums and array bounds', () => {
  assert.ok(preferencesSchema.safeParse({ dietType: 'JAIN', allergens: ['peanut'] }).success);
  assert.ok(!preferencesSchema.safeParse({ dietType: 'KETO' }).success);
  assert.ok(!preferencesSchema.safeParse({ dietType: 'VEG', allergens: 'peanut' }).success);
  assert.ok(!preferencesSchema.safeParse({ dietType: 'VEG', mealTimes: { LUNCH: 'noon' } }).success);
});

test('consent schema forbids Phase 2 scheduled-order consent', () => {
  assert.ok(consentSchema.safeParse({ purpose: 'TERMS_PRIVACY', granted: true, noticeVersion: 'phase-1-v1' }).success);
  assert.ok(!consentSchema.safeParse({ purpose: 'SCHEDULED_ORDERS', granted: true, noticeVersion: 'x' }).success);
});

test('plan schemas validate periods, dates and versions', () => {
  assert.ok(generateSchema.safeParse({ periodType: 'WEEK' }).success);
  assert.ok(generateSchema.safeParse({ periodType: 'MONTH', date: '2026-12-05' }).success);
  assert.ok(!generateSchema.safeParse({ periodType: 'YEAR' }).success);
  assert.ok(!generateSchema.safeParse({ periodType: 'WEEK', date: '05/12/2026' }).success);
  const patch = { expectedVersion: 1, meals: [{ mealSlotId: '2026-12-07:LUNCH', status: 'SKIPPED' }] };
  assert.ok(draftPatchSchema.safeParse(patch).success);
  assert.ok(!draftPatchSchema.safeParse({ expectedVersion: 0, meals: [] }).success);
  assert.ok(!draftPatchSchema.safeParse({ expectedVersion: 1, meals: patch.meals, state: 'APPROVED' }).success);
});

test('draft patch accepts HH:MM planned times and rejects malformed ones', () => {
  const base = { expectedVersion: 2, meals: [{ mealSlotId: '2026-12-07:LUNCH' }] };
  assert.ok(draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: '12:30' }] }).success);
  assert.ok(draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: '12:30' }, { mealSlotId: '2026-12-08:LUNCH', plannedTime: '12:30' }] }).success);
  assert.ok(!draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: '24:00' }] }).success);
  assert.ok(!draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: '9:30' }] }).success);
  assert.ok(!draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: 'noon' }] }).success);
  assert.ok(!draftPatchSchema.safeParse({ ...base, meals: [{ mealSlotId: '2026-12-07:LUNCH', plannedTime: null }] }).success);
});

test('blank schema mirrors generate without seed controls', () => {
  assert.ok(blankSchema.safeParse({ periodType: 'WEEK' }).success);
  assert.ok(blankSchema.safeParse({ periodType: 'MONTH', date: '2026-12-05', slotMeals: ['LUNCH'] }).success);
  assert.ok(!blankSchema.safeParse({ periodType: 'YEAR' }).success);
  assert.ok(!blankSchema.safeParse({ periodType: 'WEEK', slotMeals: ['BRUNCH'] }).success);
  assert.ok(!blankSchema.safeParse({ periodType: 'WEEK', seedOffset: 3 }).success);
  assert.ok(!blankSchema.safeParse({ periodType: 'WEEK', state: 'APPROVED' }).success);
});
