import mongoose from 'mongoose';

const pickupSchema = new mongoose.Schema(
  {
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    instructions: { type: String, default: '', maxlength: 1000 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', required: true },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
    location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },
  },
  { timestamps: true, collection: 'pickupPoints' },
);

pickupSchema.index({ campusId: 1, status: 1 });
pickupSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });

export const PickupPoint = mongoose.models.PickupPoint || mongoose.model('PickupPoint', pickupSchema);
