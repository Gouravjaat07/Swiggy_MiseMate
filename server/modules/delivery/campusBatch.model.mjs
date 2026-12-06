import mongoose from 'mongoose';

export const BATCH_STATES = [
  'OPEN', 'CLOSING', 'LOCKED', 'PREPARING', 'READY', 'AT_DROP_POINT',
  'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED',
];

const batchSchema = new mongoose.Schema(
  {
    slotId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliverySlot', required: true },
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', required: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    state: { type: String, enum: BATCH_STATES, default: 'OPEN' },
    capacity: { type: Number, required: true, min: 1, max: 10000 },
    memberCount: { type: Number, default: 0, min: 0 },
    version: { type: Number, default: 1, min: 1 },
    cutoffAt: { type: Date, required: true },
    lockedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'campusBatches', optimisticConcurrency: true },
);

batchSchema.index({ slotId: 1, restaurantId: 1 }, { unique: true });
batchSchema.index({ slotId: 1, state: 1 });
batchSchema.index({ state: 1, cutoffAt: 1 });

export const CampusBatch = mongoose.models.CampusBatch || mongoose.model('CampusBatch', batchSchema);
