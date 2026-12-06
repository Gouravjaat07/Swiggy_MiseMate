import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const paise = z.number().int().min(0).max(100_000_000);

export const methodCreateSchema = z.object({
  methodType: z.enum(['DEMO_WALLET', 'DEMO_UPI']),
  nickname: z.string().trim().min(1).max(60),
}).strict();

export const mandateCreateSchema = z.object({
  paymentMethodId: objectIdString,
  dailyCapPaise: paise,
  weeklyCapPaise: paise,
  monthlyCapPaise: paise,
  perOrderCapPaise: paise,
  consentVersion: z.string().trim().min(1).max(64),
  consentConfirmed: z.literal(true),
}).strict();

export const mandateStatusSchema = z.object({
  reason: z.string().trim().max(64).optional(),
}).strict();

export const simulateSchema = z.object({
  scenario: z.enum(['SUCCESS', 'FAILURE']),
}).strict();

export const refundSchema = z.object({
  amountPaise: z.number().int().min(1).max(100_000_000),
  reasonCode: z.enum(['ORDER_CANCELLED', 'ITEM_UNAVAILABLE', 'DUPLICATE_CHARGE_SIM', 'ADMIN_ADJUSTMENT']),
}).strict();

export const idParam = z.object({ id: objectIdString }).strict();
export const paymentIdParam = z.object({ paymentId: objectIdString }).strict();
