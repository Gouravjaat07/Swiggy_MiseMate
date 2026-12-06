import mongoose from 'mongoose';

const slotSchema = new mongoose.Schema(
  {
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', required: true },
    pickupPointId: { type: mongoose.Schema.Types.ObjectId, ref: 'PickupPoint', default: null },
    serviceDate: { type: String, required: true, maxlength: 16 },
    mealType: { type: String, enum: ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'], required: true },
    startTime: { type: String, required: true, maxlength: 8 },
    endTime: { type: String, required: true, maxlength: 8 },
    cutoffTime: { type: String, required: true, maxlength: 8 },
    timeZone: { type: String, required: true, maxlength: 64 },
    feePaise: { type: Number, default: 0, min: 0, validate: { validator: Number.isSafeInteger, message: 'must be integer paise' } },
    individualFeePaise: { type: Number, default: 0, min: 0 },
    minBatch: { type: Number, default: 1, min: 1, max: 10000 },
    maxCapacity: { type: Number, default: 50, min: 1, max: 10000 },
    eligibleRestaurantIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    status: { type: String, enum: ['ACTIVE', 'CANCELLED', 'CLOSED'], default: 'ACTIVE' },
    isDemo: { type: Boolean, default: false },
    seedKey: { type: String, maxlength: 120 },
  },
  { timestamps: true, collection: 'deliverySlots' },
);

slotSchema.index({ campusId: 1, serviceDate: 1, mealType: 1, startTime: 1, pickupPointId: 1 }, { unique: true });
slotSchema.index({ campusId: 1, serviceDate: 1, status: 1 });
slotSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: 'string' } } });

export const DeliverySlot = mongoose.models.DeliverySlot || mongoose.model('DeliverySlot', slotSchema);
