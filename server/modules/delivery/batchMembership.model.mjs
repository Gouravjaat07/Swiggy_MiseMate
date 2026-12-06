import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema(
  {
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusBatch', required: true },
    slotId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliverySlot', required: true },
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', default: null },
    mealSlotId: { type: String, default: '', maxlength: 120 },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    status: { type: String, enum: ['ACTIVE', 'LEFT', 'CANCELLED'], default: 'ACTIVE' },
    joinedAt: { type: Date, default: () => new Date() },
    leftAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: '', maxlength: 128 },
  },
  { timestamps: true, collection: 'batchMemberships' },
);

membershipSchema.index({ batchId: 1, userId: 1, mealSlotId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, idempotencyKey: 1 });
membershipSchema.index({ orderId: 1 });
membershipSchema.index({ batchId: 1, status: 1 });

export const BatchMembership = mongoose.models.BatchMembership || mongoose.model('BatchMembership', membershipSchema);
