import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 2000 },
    campusIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'Campus', default: [] },
    cuisineLabels: { type: [String], default: [] },
    openingWindows: { type: [{ days: [Number], open: String, close: String }], default: [] },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', required: true },
    demoRating: { type: Number, default: 0, min: 0, max: 5 },
    demoEtaMinutes: { type: Number, default: 30, min: 0, max: 600 },
    priceBand: { type: String, enum: ['BUDGET', 'MID', 'PREMIUM'], default: 'MID' },
    sourceType: { type: String, enum: ['DEMO', 'PARTNER'], default: 'DEMO', required: true },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
    location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },
  },
  { timestamps: true, collection: 'restaurants' },
);

restaurantSchema.index({ status: 1 });
restaurantSchema.index({ campusIds: 1, status: 1 });
restaurantSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });
restaurantSchema.index({ name: 'text' });

export const Restaurant = mongoose.models.Restaurant || mongoose.model('Restaurant', restaurantSchema);
