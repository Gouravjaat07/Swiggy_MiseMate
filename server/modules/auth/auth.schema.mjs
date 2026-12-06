import { z } from 'zod';

export const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid id');

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().min(5).max(254).email('Enter a valid email address.'),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(1).max(80),
  campusId: objectIdString.optional(),
  adultConfirmed: z.literal(true, { message: 'Adult attestation is required to register.' }),
  noticeVersion: z.string().trim().min(1).max(64).optional(),
  personalizationConsent: z.boolean().optional().default(false),
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(128),
}).strict();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
}).strict();
