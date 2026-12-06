import mongoose from 'mongoose';

const claimSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', required: true },
    milestoneDays: { type: Number, default: 0, min: 0 },
    claimState: { type: String, enum: ['CLAIMED', 'REDEEMED', 'EXPIRED'], default: 'CLAIMED' },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    orderRef: { type: String, default: '', maxlength: 128 },
    idempotencyKey: { type: String, default: '', maxlength: 128 },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true }, collection: 'rewardClaims' },
);

// One milestone claim per (user, coupon); order redemptions keyed separately.
claimSchema.index({ userId: 1, couponId: 1, orderRef: 1 }, { unique: true });
claimSchema.index({ userId: 1, createdAt: -1 });
claimSchema.index({ couponId: 1 });

export const RewardClaim = mongoose.models.RewardClaim || mongoose.model('RewardClaim', claimSchema);
