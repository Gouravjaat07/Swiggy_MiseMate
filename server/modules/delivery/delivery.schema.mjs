import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const slotsQuerySchema = z.object({
  campusId: objectIdString.optional(),
  date: dateStr.optional(),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT']).optional(),
}).strict();

export const slotIdParam = z.object({ slotId: objectIdString }).strict();
export const batchIdParam = z.object({ batchId: objectIdString }).strict();

export const joinSchema = z.object({
  orderId: objectIdString,
}).strict();

export const leaveSchema = z.object({
  orderId: objectIdString,
}).strict();

export const verifySchema = z.object({
  orderId: objectIdString,
  code: z.string().trim().min(4).max(16),
}).strict();

export const regenSchema = z.object({
  orderId: objectIdString,
}).strict();
