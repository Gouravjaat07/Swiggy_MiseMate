import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plannedMealId: { type: String, default: '', maxlength: 200 },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    eventType: {
      type: String,
      enum: ['SIMULATED_ORDER_DELIVERED', 'MESS_MEAL_SELF_REPORTED', 'EXCUSED', 'PAUSED'],
      required: true,
    },
    serviceDate: { type: String, required: true, maxlength: 16 },
    timeZone: { type: String, required: true, maxlength: 64 },
    evidence: { type: String, enum: ['VERIFIED_SIMULATED_DELIVERY', 'SELF_REPORTED', 'EXCUSED', 'PAUSED'], required: true },
    eventKey: { type: String, required: true, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'mealEvents' },
);

eventSchema.index({ userId: 1, eventKey: 1 }, { unique: true });
eventSchema.index({ userId: 1, serviceDate: 1 });

export const MealEvent = mongoose.models.MealEvent || mongoose.model('MealEvent', eventSchema);
