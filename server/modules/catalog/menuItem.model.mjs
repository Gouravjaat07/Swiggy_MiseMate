import mongoose from 'mongoose';

const nutritionSub = new mongoose.Schema(
  {
    foodKey: { type: String, default: '', maxlength: 120 },
    datasetVersion: { type: String, default: 'curated-v1', maxlength: 64 },
    energyKcal: { type: Number, default: null, min: 0, max: 5000 },
    carbG: { type: Number, default: null, min: 0, max: 1000 },
    proteinG: { type: Number, default: null, min: 0, max: 1000 },
    fatG: { type: Number, default: null, min: 0, max: 1000 },
    fibreG: { type: Number, default: null, min: 0, max: 1000 },
    quality: { type: String, enum: ['MEASURED', 'ESTIMATED', 'RESTAURANT_DECLARED', 'UNKNOWN'], default: 'UNKNOWN' },
    sourceLabel: { type: String, default: '', maxlength: 200 },
    foodGroups: { type: [String], default: [] },
    fried: { type: Boolean, default: false },
    grainRole: { type: String, default: null, maxlength: 64 },
  },
  { _id: false },
);

const menuItemSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    campusIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'Campus', default: [] },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 2000 },
    cuisineLabels: { type: [String], default: [] },
    category: { type: String, default: '', maxlength: 64 },
    mealTypes: { type: [String], enum: ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'], default: [] },
    pricePaise: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER, validate: Number.isSafeInteger },
    dietLabels: { type: [String], enum: ['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'], default: ['VEG'] },
    veg: { type: Boolean, default: true },
    ingredients: { type: [String], default: [] },
    allergensDeclared: { type: [String], default: [] },
    allergensMayContain: { type: [String], default: [] },
    allergenKnown: { type: Boolean, default: false },
    allergenSource: { type: String, enum: ['VERIFIED', 'RESTAURANT_DECLARED', 'ESTIMATED', 'UNKNOWN'], default: 'UNKNOWN' },
    allergenReviewedAt: { type: Date, default: null },
    availabilityStatus: { type: String, enum: ['AVAILABLE', 'UNAVAILABLE', 'SEASONAL'], default: 'AVAILABLE' },
    servingWindows: { type: [{ days: [Number], open: String, close: String }], default: [] },
    nutrition: { type: nutritionSub, default: () => ({}) },
    prepMin: { type: Number, default: 15, min: 0, max: 600 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    dishKind: { type: String, default: 'bowl', maxlength: 32 },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
  },
  { timestamps: true, collection: 'menuItems' },
);

menuItemSchema.index({ restaurantId: 1, availabilityStatus: 1 });
menuItemSchema.index({ campusIds: 1, availabilityStatus: 1 });
menuItemSchema.index({ mealTypes: 1, availabilityStatus: 1 });
menuItemSchema.index({ category: 1, availabilityStatus: 1 });
menuItemSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });
menuItemSchema.index({ name: 'text' });

export const MenuItem = mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema);
