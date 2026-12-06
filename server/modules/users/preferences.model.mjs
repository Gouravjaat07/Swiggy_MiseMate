import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dietType: { type: String, enum: ['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'], default: 'VEG', required: true },
    cuisineInclude: { type: [String], default: [] },
    cuisineExclude: { type: [String], default: [] },
    dislikedIngredients: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    spice: { type: String, enum: ['MILD', 'MEDIUM', 'SPICY', 'ANY'], default: 'ANY' },
    mealTimes: {
      type: Map,
      of: String,
      default: { BREAKFAST: '08:30', LUNCH: '13:00', EVENING: '17:30', DINNER: '20:30', LATE_NIGHT: '23:00' },
    },
    restrictions: { type: [String], default: [] },
    version: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true, collection: 'userPreferences' },
);

preferencesSchema.index({ userId: 1 }, { unique: true });

export const UserPreferences = mongoose.models.UserPreferences || mongoose.model('UserPreferences', preferencesSchema);
