import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth, requireRole } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { profilePatchSchema, preferencesSchema, languageSchema, consentSchema } from './users.schema.mjs';
import { StudentProfile } from './profile.model.mjs';
import { UserPreferences } from './preferences.model.mjs';
import { Consent } from './consent.model.mjs';
import { Campus } from '../catalog/campus.model.mjs';
import { asyncHandler, assertValidTimeZone, parsePagination } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { notFound, validationError } from '../../shared/errors/AppError.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const usersRouter = Router();
const PROFILE_ALLOWLIST = ['displayName', 'program', 'campusId', 'residenceType', 'residenceLabel', 'timeZone', 'proteinTargetG'];

usersRouter.get('/me/profile', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const profile = await StudentProfile.findOne({ userId: req.auth.user._id }).lean().exec();
  if (!profile) throw notFound('Student profile was not found.');
  sendOk(res, { profile });
}));

usersRouter.patch('/me/profile', requireAuth, originCheck, csrf, validate({ body: profilePatchSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const patch = {};
  for (const key of PROFILE_ALLOWLIST) {
    if (req.body[key] !== undefined) patch[key] = req.body[key];
  }
  if (patch.timeZone) assertValidTimeZone(patch.timeZone);
  if (patch.campusId) {
    const campus = await Campus.findById(patch.campusId).exec();
    if (!campus || campus.status !== 'ACTIVE') throw validationError('The selected campus is not available.');
  }
  const profile = await StudentProfile.findOneAndUpdate(
    { userId: req.auth.user._id },
    { $set: patch, $inc: { profileVersion: 1 } },
    { returnDocument: 'after' },
  ).exec();
  if (!profile) throw notFound('Student profile was not found.');
  sendOk(res, { profile });
}));

usersRouter.get('/me/preferences', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const preferences = await UserPreferences.findOne({ userId: req.auth.user._id }).lean().exec();
  if (!preferences) throw notFound('Preferences were not found.');
  sendOk(res, { preferences });
}));

usersRouter.put('/me/preferences', requireAuth, originCheck, csrf, validate({ body: preferencesSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const preferences = await UserPreferences.findOneAndUpdate(
    { userId: req.auth.user._id },
    { $set: req.body, $inc: { version: 1 } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  ).exec();
  // Flag current drafts as needing revalidation (staleValidation=true on plan doc).
  const { MealPlan } = await import('../plans/plan.model.mjs');
  await MealPlan.updateMany(
    { userId: req.auth.user._id, state: 'DRAFT' },
    { $set: { staleValidation: true } },
  ).exec();
  sendOk(res, { preferences });
}));

usersRouter.put('/me/preferences/language', requireAuth, originCheck, csrf, validate({ body: languageSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const profile = await StudentProfile.findOneAndUpdate(
    { userId: req.auth.user._id },
    {
      $set: {
        localeId: req.body.localeId,
        ...(req.body.languagePackVersion ? { languagePackVersion: req.body.languagePackVersion } : {}),
      },
      $inc: { profileVersion: 1 },
    },
    { returnDocument: 'after' },
  ).exec();
  if (!profile) throw notFound('Student profile was not found.');
  sendOk(res, { profile });
}));

usersRouter.post('/me/consents', requireAuth, originCheck, csrf, validate({ body: consentSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const consent = await Consent.create({
    userId: req.auth.user._id,
    purpose: req.body.purpose,
    granted: req.body.granted,
    noticeVersion: req.body.noticeVersion,
    source: 'web',
    locale: req.body.locale || req.auth.user.localeId || 'en',
  });
  sendOk(res, { consent }, {}, 201);
}));

usersRouter.get('/me/consents', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    Consent.find({ userId: req.auth.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    Consent.countDocuments({ userId: req.auth.user._id }).exec(),
  ]);
  sendOk(res, { items, total });
}));

// Admin guard example lives on catalog routes; keep a role probe for tests.
usersRouter.get('/admin-probe', requireAuth, requireRole('ADMIN'), asyncHandler(async (req, res) => {
  sendOk(res, { admin: true, email: req.auth.user.emailNormalized });
}));
