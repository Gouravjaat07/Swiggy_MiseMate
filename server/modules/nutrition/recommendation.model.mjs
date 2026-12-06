import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    triggerFacts: { type: mongoose.Schema.Types.Mixed, default: {} },
    fromItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    fromItemName: { type: String, default: '', maxlength: 200 },
    toItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    toItemName: { type: String, default: '', maxlength: 200 },
    toRestaurantName: { type: String, default: '', maxlength: 160 },
    headline: { type: String, default: '', maxlength: 300 },
    reason: { type: String, default: '', maxlength: 2000 },
    costDeltaPaise: { type: Number, default: 0 },
    proteinDeltaG: { type: Number, default: null },
    quality: { type: String, enum: ['MEASURED', 'ESTIMATED', 'RESTAURANT_DECLARED', 'UNKNOWN'], default: 'UNKNOWN' },
    status: { type: String, enum: ['PENDING', 'APPLIED', 'DISMISSED', 'EXPIRED'], default: 'PENDING' },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', default: null },
    generatedAt: { type: Date, default: () => new Date() },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'nutritionRecommendations' },
);

recommendationSchema.index({ userId: 1, status: 1, generatedAt: -1 });
recommendationSchema.index({ userId: 1, generatedAt: -1 });

export const NutritionRecommendation = mongoose.models.NutritionRecommendation || mongoose.model('NutritionRecommendation', recommendationSchema);
