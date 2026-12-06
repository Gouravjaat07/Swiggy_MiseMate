import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const paise = z.number().int().min(1).max(100_000_000);

export const enableSchema = z.object({
  mandateId: objectIdString,
  consentVersion: z.string().trim().min(1).max(64),
  consentConfirmed: z.literal(true),
  caps: z.object({
    perOrderPaise: paise,
    dailyPaise: paise,
    weeklyPaise: paise,
    monthlyPaise: paise,
  }).strict(),
  paymentScenario: z.enum(['SUCCESS', 'FAILURE', 'PENDING']).optional(),
  leadMinutesBeforeMeal: z.number().int().min(5).max(4320).optional(),
}).strict();

export const disableSchema = z.object({
  reason: z.string().trim().max(64).optional(),
}).strict();
