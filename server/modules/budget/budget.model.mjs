import mongoose from 'mongoose';

const paiseField = { type: Number, default: null, min: 0, max: 100_000_000, validate: { validator: (v) => v === null || Number.isSafeInteger(v), message: 'must be integer paise' } };

const budgetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    dailyPaise: { ...paiseField },
    weeklyPaise: { ...paiseField },
    monthlyPaise: { ...paiseField },
    perMealPaise: { ...paiseField },
    effectiveFrom: { type: Date, default: () => new Date() },
    version: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true, collection: 'userBudgets' },
);

budgetSchema.index({ userId: 1 }, { unique: true });

export const UserBudget = mongoose.models.UserBudget || mongoose.model('UserBudget', budgetSchema);
