import mongoose from 'mongoose';

// Immutable meal-plan versions. Approved versions are never mutated; edits create new drafts.
const mealSnapshot = new mongoose.Schema(
  {
    mealSlotId: { type: String, required: true, maxlength: 120 },
    date: { type: Date, required: true },
    dateLabel: { type: String, default: '', maxlength: 16 },
    mealType: { type: String, enum: ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'], required: true },
    plannedTime: { type: String, default: '', maxlength: 5 },
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    menuItemName: { type: String, default: '', maxlength: 200 },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    restaurantName: { type: String, default: '', maxlength: 160 },
    pricePaise: { type: Number, default: 0, min: 0 },
    dietLabels: { type: [String], default: [] },
    allergensDeclared: { type: [String], default: [] },
    allergensMayContain: { type: [String], default: [] },
    allergenKnown: { type: Boolean, default: false },
    allergenSource: { type: String, default: 'UNKNOWN', maxlength: 32 },
    nutrition: { type: mongoose.Schema.Types.Mixed, default: {} },
    nutritionQuality: { type: String, default: 'UNKNOWN', maxlength: 32 },
    status: { type: String, enum: ['PLANNED', 'SKIPPED', 'LOCKED', 'CANCELLED'], default: 'PLANNED' },
    reason: { type: String, default: '', maxlength: 500 },
  },
  { _id: false },
);

const versionSchema = new mongoose.Schema(
  {
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, required: true, min: 1 },
    state: { type: String, enum: ['DRAFT', 'APPROVED', 'SUPERSEDED', 'REJECTED'], default: 'DRAFT', required: true },
    source: { type: String, enum: ['USER', 'SYSTEM', 'NUTRITION_AGENT'], default: 'SYSTEM' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    meals: { type: [mealSnapshot], default: [] },
    validation: { type: mongoose.Schema.Types.Mixed, default: {} },
    totalPaise: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '', maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'mealPlanVersions' },
);

versionSchema.index({ planId: 1, version: 1 }, { unique: true });
versionSchema.index({ userId: 1, planId: 1, createdAt: -1 });

export const MealPlanVersion = mongoose.models.MealPlanVersion || mongoose.model('MealPlanVersion', versionSchema);
