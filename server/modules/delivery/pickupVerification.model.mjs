import mongoose from 'mongoose';

const pickupSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusBatch', required: true },
    membershipId: { type: mongoose.Schema.Types.ObjectId, ref: 'BatchMembership', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    codeHash: { type: String, required: true, maxlength: 64 },
    expiresAt: { type: Date, required: true },
    attemptCount: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 5, min: 1 },
    verifiedAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
    invalidatedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true }, collection: 'pickupVerifications' },
);

pickupSchema.index({ orderId: 1 }, { unique: true });
pickupSchema.index({ userId: 1, batchId: 1 });
pickupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PickupVerification = mongoose.models.PickupVerification || mongoose.model('PickupVerification', pickupSchema);
