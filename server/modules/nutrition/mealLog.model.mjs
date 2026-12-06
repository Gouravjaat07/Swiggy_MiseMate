import mongoose from 'mongoose';

// Explicit user-recorded consumption history. Planned meals are NEVER auto-inserted here.
const mealLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', default: null },
    mealSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    nutritionFacts: { type: mongoose.Schema.Types.Mixed, default: {} },
    quality: { type: String, enum: ['MEASURED', 'ESTIMATED', 'RESTAURANT_DECLARED', 'UNKNOWN'], default: 'UNKNOWN' },
    provenance: { type: String, enum: ['SELF_REPORTED', 'USER_CORRECTED'], default: 'SELF_REPORTED' },
    recordedAt: { type: Date, required: true },
    dateLabel: { type: String, default: '', maxlength: 16 },
    mealType: { type: String, enum: ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT', 'SNACK'], default: 'LUNCH' },
    note: { type: String, default: '', maxlength: 500 },
    correctedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'nutritionRecords' },
);

mealLogSchema.index({ userId: 1, recordedAt: -1 });
mealLogSchema.index({ userId: 1, dateLabel: 1 });

export const NutritionRecord = mongoose.models.NutritionRecord || mongoose.model('NutritionRecord', mealLogSchema);
