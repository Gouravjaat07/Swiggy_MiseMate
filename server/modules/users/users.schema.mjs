import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const strArr = (max = 40, len = 64) => z.array(z.string().trim().min(1).max(len)).max(max).default([]);

export const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  program: z.string().trim().max(120).optional(),
  campusId: objectIdString.nullable().optional(),
  residenceType: z.enum(['HOSTEL', 'PG', 'DAY_SCHOLAR', 'OTHER', '']).optional(),
  residenceLabel: z.string().trim().max(120).optional(),
  timeZone: z.string().trim().min(1).max(64).optional(),
  proteinTargetG: z.number().min(0).max(500).optional(),
}).strict();

export const preferencesSchema = z.object({
  dietType: z.enum(['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN']),
  cuisineInclude: strArr().optional(),
  cuisineExclude: strArr().optional(),
  dislikedIngredients: strArr().optional(),
  allergens: strArr().optional(),
  spice: z.enum(['MILD', 'MEDIUM', 'SPICY', 'ANY']).optional(),
  mealTimes: z.record(z.string(), z.string().regex(/^\d{2}:\d{2}$/)).optional(),
  restrictions: strArr().optional(),
}).strict();

export const languageSchema = z.object({
  localeId: z.string().trim().min(2).max(32),
  languagePackVersion: z.number().int().min(1).max(999).optional(),
}).strict();

export const consentSchema = z.object({
  purpose: z.enum(['TERMS_PRIVACY', 'MEAL_PERSONALIZATION', 'CUSTOM_LANGUAGE']),
  granted: z.boolean(),
  noticeVersion: z.string().trim().min(1).max(64),
  locale: z.string().trim().max(32).optional(),
}).strict();
