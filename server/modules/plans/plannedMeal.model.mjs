import mongoose from 'mongoose';

// Stable logical meal slots on the currently approved plan version.
const plannedMealSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', required: true },
    mealSlotId: { type: String, required: true, maxlength: 120 },
    approvedVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlanVersion', default: null },
    approvedVersion: { type: Number, default: 0, min: 0 },
    date: { type: Date, required: true },
    mealType: { type: String, enum: ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'], required: true },
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    menuSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['PLANNED', 'SKIPPED', 'LOCKED', 'CANCELLED'], default: 'PLANNED' },
  },
  { timestamps: true, collection: 'plannedMeals' },
);

plannedMealSchema.index({ planId: 1, mealSlotId: 1 }, { unique: true });
plannedMealSchema.index({ userId: 1, date: 1 });
plannedMealSchema.index({ userId: 1, status: 1, date: 1 });

export const PlannedMeal = mongoose.models.PlannedMealDoc || mongoose.model('PlannedMealDoc', plannedMealSchema);
