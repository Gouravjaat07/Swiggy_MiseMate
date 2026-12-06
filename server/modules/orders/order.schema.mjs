import { z } from 'zod';
import { objectIdString } from '../auth/auth.schema.mjs';

const directLineSchema = z.object({
  menuItemId: objectIdString,
  quantity: z.number().int().min(1).max(10),
}).strict();

const contactSchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
}).strict();

const addressSchema = z.object({
  label: z.enum(['HOSTEL', 'HOME', 'OTHER']),
  house: z.string().trim().min(1).max(120),
  street: z.string().trim().min(1).max(160),
  locality: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(1).max(80),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit postal code.'),
  landmark: z.string().trim().max(160).optional(),
  instructions: z.string().trim().max(300).optional(),
}).strict();

export const orderCreateSchema = z.object({
  orderKind: z.enum(['DIRECT']).optional(),
  planId: objectIdString.optional(),
  mealSlotId: z.string().min(1).max(120).optional(),
  lines: z.array(directLineSchema).min(1).max(10).optional(),
  contact: contactSchema.optional(),
  address: addressSchema.optional(),
  deliveryMode: z.enum(['CAMPUS_SLOT', 'STANDARD']),
  deliverySlotId: objectIdString.optional(),
  paymentMethodId: objectIdString,
  couponCode: z.string().trim().min(1).max(32).optional(),
  quantity: z.number().int().min(1).max(4).optional(),
  submissionMode: z.enum(['NORMAL', 'SIMULATE_TIMEOUT']).optional(),
}).strict()
  .refine(
    (v) => v.deliveryMode !== 'CAMPUS_SLOT' || v.deliverySlotId,
    { message: 'deliverySlotId is required for CAMPUS_SLOT orders.' },
  )
  .refine(
    (v) => (v.orderKind === 'DIRECT' ? (v.lines && !v.planId && !v.mealSlotId) : (v.planId && v.mealSlotId && !v.lines)),
    { message: 'DIRECT orders use lines; plan orders use planId and mealSlotId.' },
  )
  .refine(
    (v) => v.orderKind !== 'DIRECT' || v.contact,
    { message: 'DIRECT orders require contact details.' },
  )
  .refine(
    (v) => !(v.orderKind === 'DIRECT' && v.deliveryMode === 'STANDARD') || v.address,
    { message: 'Simulated delivery orders require an address snapshot.' },
  );

export const orderIdParam = z.object({ orderId: objectIdString }).strict();
export const emptyBodySchema = z.object({}).strict();

export const ordersQuerySchema = z.object({
  cursor: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  status: z.string().max(32).optional(),
  groupId: z.string().max(64).optional(),
}).strict();
