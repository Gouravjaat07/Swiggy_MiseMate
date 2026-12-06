import mongoose from 'mongoose';

const planSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    periodType: { type: String, enum: ['WEEK', 'MONTH'], required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    timeZone: { type: String, required: true, default: 'Asia/Kolkata', maxlength: 64 },
    state: { type: String, enum: ['DRAFT', 'APPROVED', 'SUPERSEDED', 'PAUSED', 'ARCHIVED'], default: 'DRAFT', required: true },
    currentDraftVersion: { type: Number, default: 1, min: 0 },
    currentApprovedVersion: { type: Number, default: 0, min: 0 },
    staleValidation: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'mealPlans', optimisticConcurrency: true },
);

planSchema.index({ userId: 1, periodType: 1, periodStart: 1 }, { unique: true });
planSchema.index({ userId: 1, state: 1, periodStart: -1 });

export const MealPlan = mongoose.models.MealPlan || mongoose.model('MealPlan', planSchema);
