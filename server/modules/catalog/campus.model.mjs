import mongoose from 'mongoose';

const campusSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    timeZone: { type: String, required: true, default: 'Asia/Kolkata', maxlength: 64 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', required: true },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },
  },
  { timestamps: true, collection: 'campuses' },
);

campusSchema.index({ slug: 1 }, { unique: true });
campusSchema.index({ status: 1 });
campusSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });

export const Campus = mongoose.models.Campus || mongoose.model('Campus', campusSchema);
