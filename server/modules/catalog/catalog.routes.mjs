import { Router } from 'express';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth, requireRole } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import {
  restaurantQuerySchema, menuQuerySchema, idParamSchema, campusCreateSchema, campusPatchSchema,
  restaurantCreateSchema, restaurantPatchSchema, menuItemCreateSchema, menuItemPatchSchema, pickupCreateSchema,
} from './catalog.schema.mjs';
import { Campus } from './campus.model.mjs';
import { PickupPoint } from './pickupPoint.model.mjs';
import { Restaurant } from './restaurant.model.mjs';
import { MenuItem } from './menuItem.model.mjs';
import { StudentProfile } from '../users/profile.model.mjs';
import { asyncHandler, parsePagination } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { notFound, validationError } from '../../shared/errors/AppError.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const catalogRouter = Router();

// ---- Public reads (needed before registration) ----
catalogRouter.get('/campuses', asyncHandler(async (req, res) => {
  requireDb();
  const campuses = await Campus.find({ status: 'ACTIVE' }).sort({ name: 1 }).lean().exec();
  sendOk(res, { items: campuses });
}));

// ---- Student reads ----

catalogRouter.get('/campuses/:id/pickup-points', requireAuth, validate({ params: idParamSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const campus = await Campus.findOne({ _id: req.params.id, status: 'ACTIVE' }).lean().exec();
  if (!campus) throw notFound('Campus was not found.');
  const profile = await StudentProfile.findOne({ userId: req.auth.user._id }).lean().exec();
  if (profile?.campusId && String(profile.campusId) !== String(campus._id)) {
    throw validationError('Pickup points are only visible for your own campus.');
  }
  const items = await PickupPoint.find({ campusId: campus._id, status: 'ACTIVE' }).sort({ name: 1 }).lean().exec();
  sendOk(res, { items });
}));

function restaurantFilter(q) {
  const filter = { status: 'ACTIVE' };
  if (q.campusId) filter.campusIds = q.campusId;
  return filter;
}

catalogRouter.get('/restaurants', requireAuth, validate({ query: restaurantQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip } = parsePagination(req.query);
  const filter = restaurantFilter(req.query);
  if (req.query.q) filter.$text = { $search: req.query.q };
  const [items, total] = await Promise.all([
    Restaurant.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean().exec(),
    Restaurant.countDocuments(filter).exec(),
  ]);
  let filtered = items;
  if (req.query.mealType) {
    const ids = await MenuItem.distinct('restaurantId', {
      availabilityStatus: 'AVAILABLE', mealTypes: req.query.mealType,
      restaurantId: { $in: items.map((r) => r._id) },
    }).exec();
    const set = new Set(ids.map(String));
    filtered = items.filter((r) => set.has(String(r._id)));
  }
  sendOk(res, { items: filtered, total });
}));

catalogRouter.get('/restaurants/:id/menu', requireAuth, validate({ params: idParamSchema, query: menuQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  const restaurant = await Restaurant.findOne({ _id: req.params.id, status: 'ACTIVE' }).lean().exec();
  if (!restaurant) throw notFound('Restaurant was not found.');
  const { limit, skip } = parsePagination(req.query);
  const filter = { restaurantId: restaurant._id, availabilityStatus: 'AVAILABLE' };
  if (req.query.mealType) filter.mealTypes = req.query.mealType;
  if (req.query.diet) filter.dietLabels = req.query.diet;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) filter.$text = { $search: req.query.q };
  if (req.query.maxPricePaise !== undefined) filter.pricePaise = { $lte: req.query.maxPricePaise };
  const [items, total] = await Promise.all([
    MenuItem.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean().exec(),
    MenuItem.countDocuments(filter).exec(),
  ]);
  sendOk(res, { restaurant, items, total });
}));

// Eligible menu items across the student's campus (used by the planner UI).
catalogRouter.get('/menu-items', requireAuth, validate({ query: menuQuerySchema }), asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip } = parsePagination(req.query);
  const profile = await StudentProfile.findOne({ userId: req.auth.user._id }).lean().exec();
  const filter = { availabilityStatus: 'AVAILABLE' };
  if (profile?.campusId) filter.campusIds = profile.campusId;
  if (req.query.mealType) filter.mealTypes = req.query.mealType;
  if (req.query.diet) filter.dietLabels = req.query.diet;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) filter.$text = { $search: req.query.q };
  if (req.query.maxPricePaise !== undefined) filter.pricePaise = { $lte: req.query.maxPricePaise };
  const [items, total] = await Promise.all([
    MenuItem.find(filter).sort({ pricePaise: 1 }).skip(skip).limit(limit).lean().exec(),
    MenuItem.countDocuments(filter).exec(),
  ]);
  sendOk(res, { items, total });
}));

// ---- Admin writes ----
export const adminCatalogRouter = Router();
const admin = [requireAuth, requireRole('ADMIN'), originCheck, csrf];

adminCatalogRouter.get('/campuses', admin, asyncHandler(async (_req, res) => {
  requireDb();
  sendOk(res, { items: await Campus.find({}).sort({ name: 1 }).lean().exec() });
}));
adminCatalogRouter.post('/campuses', admin, validate({ body: campusCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const created = await Campus.create(req.body);
  sendOk(res, { item: created }, {}, 201);
}));
adminCatalogRouter.patch('/campuses/:id', admin, validate({ params: idParamSchema, body: campusPatchSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const updated = await Campus.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Campus was not found.');
  sendOk(res, { item: updated });
}));
adminCatalogRouter.post('/campuses/:id/pickup-points', admin, validate({ params: idParamSchema, body: pickupCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const campus = await Campus.findById(req.params.id).exec();
  if (!campus) throw notFound('Campus was not found.');
  const created = await PickupPoint.create({ ...req.body, campusId: campus._id });
  sendOk(res, { item: created }, {}, 201);
}));

adminCatalogRouter.get('/restaurants', admin, asyncHandler(async (_req, res) => {
  requireDb();
  sendOk(res, { items: await Restaurant.find({}).sort({ name: 1 }).lean().exec() });
}));
adminCatalogRouter.post('/restaurants', admin, validate({ body: restaurantCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const created = await Restaurant.create(req.body);
  sendOk(res, { item: created }, {}, 201);
}));
adminCatalogRouter.patch('/restaurants/:id', admin, validate({ params: idParamSchema, body: restaurantPatchSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const updated = await Restaurant.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Restaurant was not found.');
  sendOk(res, { item: updated });
}));
adminCatalogRouter.post('/restaurants/:id/menu-items', admin, validate({ params: idParamSchema, body: menuItemCreateSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const restaurant = await Restaurant.findById(req.params.id).exec();
  if (!restaurant) throw notFound('Restaurant was not found.');
  const created = await MenuItem.create({ ...req.body, restaurantId: restaurant._id });
  sendOk(res, { item: created }, {}, 201);
}));
adminCatalogRouter.patch('/menu-items/:id', admin, validate({ params: idParamSchema, body: menuItemPatchSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const updated = await MenuItem.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' }).exec();
  if (!updated) throw notFound('Menu item was not found.');
  sendOk(res, { item: updated });
}));
