import mongoose from 'mongoose';

const ORDER_STATUSES = [
  'CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CONFIRMED',
  'PREPARING', 'READY', 'PICKED_UP', 'DELIVERED', 'CANCEL_REQUESTED', 'CANCELLED',
  'VALIDATION_FAILED', 'PAYMENT_FAILED', 'RESTAURANT_UNAVAILABLE', 'ITEM_UNAVAILABLE',
];

const orderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reference: { type: String, required: true, maxlength: 64 },
    orderKind: { type: String, enum: ['PLAN', 'DIRECT'], default: 'PLAN' },
    planId: {
      type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', default: null,
      required: function () { return this.orderKind !== 'DIRECT'; },
    },
    mealSlotId: { type: String, required: true, maxlength: 120 },
    approvedPlanVersion: { type: Number, required: true, min: 0 },
    lines: { type: [mongoose.Schema.Types.Mixed], default: [] },
    contactSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    addressSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    serviceDate: { type: String, required: true, maxlength: 16 },
    mealType: { type: String, required: true, maxlength: 16 },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', default: null },
    deliverySlotId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliverySlot', default: null },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusBatch', default: null },
    itemSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    unitPricePaise: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1, max: 10 },
    feePaise: { type: Number, default: 0, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    couponCode: { type: String, default: '', maxlength: 32 },
    deliveryMode: { type: String, enum: ['CAMPUS_SLOT', 'STANDARD'], required: true },
    orderSource: { type: String, enum: ['MANUAL', 'AUTO_ORDER'], default: 'MANUAL' },
    status: { type: String, enum: ORDER_STATUSES, default: 'CREATED' },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockPayment', default: null },
    mandateId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockMandate', default: null },
    provider: { type: String, enum: ['MOCK'], default: 'MOCK' },
    simulated: { type: Boolean, default: true },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
    orderGroupId: { type: String, default: null, maxlength: 64 },
    version: { type: Number, default: 1, min: 1 },
    statusHistory: { type: [{ status: String, at: Date, reason: String }], default: [] },
  },
  { timestamps: true, collection: 'orders', optimisticConcurrency: true },
);

orderSchema.index({ reference: 1 }, { unique: true });
orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ userId: 1, planId: 1, mealSlotId: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, updatedAt: -1 });
orderSchema.index({ batchId: 1, status: 1 });
orderSchema.index({ userId: 1, orderGroupId: 1 });

export const ORDER_STATUSES_LIST = ORDER_STATUSES;
export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
