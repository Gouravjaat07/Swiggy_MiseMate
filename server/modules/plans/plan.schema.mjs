import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const planIdParam = z.object({ planId: objectIdString }).strict();

export const generateSchema = z.object({
  periodType: z.enum(['WEEK', 'MONTH']),
  date: dateStr.optional(),
  slotMeals: z.array(z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'])).min(1).max(5).optional(),
  seedOffset: z.number().int().min(0).max(1000).optional(),
}).strict();

export const blankSchema = z.object({
  periodType: z.enum(['WEEK', 'MONTH']),
  date: dateStr.optional(),
  slotMeals: z.array(z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'])).min(1).max(5).optional(),
}).strict();

export const currentQuerySchema = z.object({
  period: z.enum(['WEEK', 'MONTH']).optional(),
  date: dateStr.optional(),
}).strict();

export const listQuerySchema = z.object({
  from: dateStr.optional(),
  to: dateStr.optional(),
  status: z.enum(['DRAFT', 'APPROVED', 'SUPERSEDED', 'PAUSED', 'ARCHIVED']).optional(),
}).strict();

export const draftPatchSchema = z.object({
  expectedVersion: z.number().int().min(1),
  meals: z.array(z.object({
    mealSlotId: z.string().min(1).max(120),
    menuItemId: objectIdString.nullable().optional(),
    status: z.enum(['PLANNED', 'SKIPPED', 'CANCELLED']).optional(),
    reason: z.string().max(500).optional(),
    plannedTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)').optional(),
  }).strict()).min(1).max(200),
  notes: z.string().max(2000).optional(),
}).strict();

export const replaceMealSchema = z.object({
  expectedVersion: z.number().int().min(1),
  mealSlotId: z.string().min(1).max(120),
  menuItemId: objectIdString,
}).strict();

export const copyDaySchema = z.object({
  expectedVersion: z.number().int().min(1),
  fromDate: dateStr,
  toDates: z.array(dateStr).min(1).max(31),
}).strict();

export const expectedVersionSchema = z.object({
  expectedVersion: z.number().int().min(1),
}).strict();

export const slotParamSchema = z.object({
  planId: objectIdString,
  mealSlotId: z.string().min(1).max(120),
}).strict();
