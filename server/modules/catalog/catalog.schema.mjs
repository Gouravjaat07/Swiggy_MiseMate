import { z } from 'zod';

export const restaurantQuerySchema = z.object({
  campusId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT']).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const menuQuerySchema = z.object({
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT']).optional(),
  diet: z.enum(['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN']).optional(),
  category: z.string().trim().min(1).max(64).optional(),
  q: z.string().trim().min(1).max(80).optional(),
  maxPricePaise: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid id'),
}).strict();

const nutritionInput = z.object({
  foodKey: z.string().max(120).optional(),
  datasetVersion: z.string().max(64).optional(),
  energyKcal: z.number().min(0).max(5000).nullable().optional(),
  carbG: z.number().min(0).max(1000).nullable().optional(),
  proteinG: z.number().min(0).max(1000).nullable().optional(),
  fatG: z.number().min(0).max(1000).nullable().optional(),
  fibreG: z.number().min(0).max(1000).nullable().optional(),
  quality: z.enum(['MEASURED', 'ESTIMATED', 'RESTAURANT_DECLARED', 'UNKNOWN']).optional(),
  sourceLabel: z.string().max(200).optional(),
  foodGroups: z.array(z.string().max(40)).max(12).optional(),
  fried: z.boolean().optional(),
  grainRole: z.string().max(64).nullable().optional(),
}).strict().optional();

const locationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
}).strict().optional();

export const campusCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  timeZone: z.string().trim().min(1).max(64),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  location: locationSchema,
}).strict();

export const campusPatchSchema = campusCreateSchema.partial().strict();

export const restaurantCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().max(2000).optional(),
  campusIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).max(50).optional(),
  cuisineLabels: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  demoRating: z.number().min(0).max(5).optional(),
  demoEtaMinutes: z.number().int().min(0).max(600).optional(),
  priceBand: z.enum(['BUDGET', 'MID', 'PREMIUM']).optional(),
  sourceType: z.enum(['DEMO', 'PARTNER']).optional(),
  location: locationSchema,
}).strict();

export const restaurantPatchSchema = restaurantCreateSchema.partial().strict();

export const menuItemCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  cuisineLabels: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  category: z.string().trim().min(1).max(64).optional(),
  mealTypes: z.array(z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'])).min(1).max(5),
  pricePaise: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  dietLabels: z.array(z.enum(['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'])).min(1).max(5),
  veg: z.boolean().optional(),
  ingredients: z.array(z.string().trim().min(1).max(80)).max(80).optional(),
  allergensDeclared: z.array(z.string().trim().min(1).max(64)).max(40).optional(),
  allergensMayContain: z.array(z.string().trim().min(1).max(64)).max(40).optional(),
  allergenKnown: z.boolean().optional(),
  allergenSource: z.enum(['VERIFIED', 'RESTAURANT_DECLARED', 'ESTIMATED', 'UNKNOWN']).optional(),
  availabilityStatus: z.enum(['AVAILABLE', 'UNAVAILABLE', 'SEASONAL']).optional(),
  nutrition: nutritionInput,
  prepMin: z.number().int().min(0).max(600).optional(),
  rating: z.number().min(0).max(5).optional(),
  dishKind: z.string().max(32).optional(),
  campusIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).max(50).optional(),
}).strict();

export const menuItemPatchSchema = menuItemCreateSchema.partial().strict();

export const pickupCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  instructions: z.string().max(1000).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  location: locationSchema,
}).strict();
