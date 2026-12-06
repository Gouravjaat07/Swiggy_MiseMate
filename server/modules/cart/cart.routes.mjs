import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { Cart } from './cart.model.mjs';
import { asyncHandler } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { conflict } from '../../shared/errors/AppError.mjs';
import { requireDb } from '../../shared/db/transact.mjs';

export const cartRouter = Router();

const MAX_LINES = 50;
const MAX_QTY = 10;
const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be an ObjectId');

const linesSchema = z.object({
  lines: z.array(z.object({
    menuItemId: objectIdString,
    quantity: z.number().int().min(1).max(MAX_QTY),
  }).strict()).max(MAX_LINES),
}).strict();

const putSchema = linesSchema.extend({ expectedVersion: z.number().int().min(0) }).strict();

// Deduplicate by menuItemId (keep the highest quantity, capped); the cart UI
// treats one line per dish as canonical.
function normalizeLines(lines) {
  const byId = new Map();
  for (const l of lines) {
    byId.set(l.menuItemId, Math.min(MAX_QTY, Math.max(byId.get(l.menuItemId) || 0, l.quantity)));
  }
  return [...byId.entries()].map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
}

function toDto(doc) {
  return {
    lines: (doc?.lines || []).map((l) => ({ menuItemId: String(l.menuItemId), quantity: l.quantity })),
    version: doc?.version || 0,
  };
}

// Union-merge for guest-cart migration and conflict recovery: deterministic,
// quantity takes the max per dish so no device silently loses items.
export function unionLines(a, b) {
  return normalizeLines([...a, ...b]);
}

cartRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const doc = await Cart.findOne({ userId: req.auth.user._id }).lean().exec();
  sendOk(res, toDto(doc));
}));

cartRouter.put('/', requireAuth, originCheck, csrf, validate({ body: putSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const lines = normalizeLines(req.body.lines);
  const { expectedVersion } = req.body;
  let doc = null;
  try {
    doc = await Cart.findOneAndUpdate(
      { userId: req.auth.user._id, version: expectedVersion },
      { $set: { lines }, $inc: { version: 1 } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ).exec();
  } catch (err) {
    // Lost an atomic create/update race: another writer owns this version.
    if (err?.code === 11000) throw conflict('CART_VERSION_CONFLICT', 'The cart changed elsewhere. Reload and retry.');
    throw err;
  }
  if (!doc) throw conflict('CART_VERSION_CONFLICT', 'The cart changed elsewhere. Reload and retry.');
  sendOk(res, toDto(doc));
}));

cartRouter.post('/merge', requireAuth, originCheck, csrf, validate({ body: linesSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const incoming = normalizeLines(req.body.lines);
  // Small bounded retry: merge is commutative, so a version race just retries.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await Cart.findOne({ userId: req.auth.user._id }).lean().exec();
    const merged = unionLines((current?.lines || []).map((l) => ({ menuItemId: String(l.menuItemId), quantity: l.quantity })), incoming);
    if (merged.length > MAX_LINES) throw conflict('CART_TOO_LARGE', `The cart holds at most ${MAX_LINES} dishes.`);
    const doc = await Cart.findOneAndUpdate(
      { userId: req.auth.user._id, version: current?.version || 0 },
      { $set: { lines: merged }, $inc: { version: 1 } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ).exec().catch((err) => {
      if (err?.code === 11000) return null;
      throw err;
    });
    if (doc) {
      sendOk(res, toDto(doc));
      return;
    }
  }
  throw conflict('CART_VERSION_CONFLICT', 'The cart changed elsewhere. Reload and retry.');
}));

cartRouter.delete('/', requireAuth, originCheck, csrf, asyncHandler(async (req, res) => {
  requireDb();
  const doc = await Cart.findOneAndUpdate(
    { userId: req.auth.user._id },
    { $set: { lines: [] }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  ).exec();
  sendOk(res, toDto(doc));
}));
