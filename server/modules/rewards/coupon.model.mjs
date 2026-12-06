import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 32 },
    milestoneDays: { type: Number, default: 0, min: 0, max: 3650 },
    rewardType: { type: String, enum: ['BADGE', 'COUPON', 'OFFER', 'FEE_BENEFIT', 'PREMIUM'], required: true },
    title: { type: String, required: true, maxlength: 160 },
    subtitle: { type: String, default: '', maxlength: 300 },
    discountPaise: { type: Number, default: 0, min: 0, validate: { validator: Number.isSafeInteger, message: 'must be integer paise' } },
    maxDiscountPaise: { type: Number, default: null, min: 0 },
    minOrderPaise: { type: Number, default: 0, min: 0 },
    validFrom: { type: Date, default: () => new Date() },
    validTo: { type: Date, default: null },
    usageLimit: { type: Number, default: 1000000, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    perUserLimit: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
    termsVersion: { type: String, default: 'v1', maxlength: 32 },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
  },
  { timestamps: true, collection: 'coupons' },
);

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ status: 1, validTo: 1 });
couponSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });

export const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
