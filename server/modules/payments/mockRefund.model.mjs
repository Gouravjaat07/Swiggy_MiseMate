import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockPayment', required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    refundReference: { type: String, required: true, maxlength: 64 },
    amountPaise: { type: Number, required: true, min: 1, validate: { validator: Number.isSafeInteger, message: 'must be integer paise' } },
    reasonCode: { type: String, required: true, maxlength: 64 },
    status: { type: String, enum: ['SUCCEEDED', 'FAILED'], default: 'SUCCEEDED' },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
    requestedAt: { type: Date, default: () => new Date() },
    settledAt: { type: Date, default: () => new Date() },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'mockRefunds' },
);

refundSchema.index({ refundReference: 1 }, { unique: true });
refundSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
refundSchema.index({ paymentId: 1, createdAt: -1 });

export const MockRefund = mongoose.models.MockRefund || mongoose.model('MockRefund', refundSchema);
