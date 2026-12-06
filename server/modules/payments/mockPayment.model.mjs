import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    mandateId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockMandate', default: null },
    provider: { type: String, enum: ['MOCK'], default: 'MOCK' },
    reference: { type: String, required: true, maxlength: 64 },
    status: {
      type: String,
      enum: ['INITIATED', 'PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      default: 'INITIATED',
    },
    amountPaise: { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: 'must be integer paise' } },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
    scenario: { type: String, enum: ['SUCCESS', 'FAILURE', 'PENDING'], default: 'PENDING' },
    requestedAt: { type: Date, default: () => new Date() },
    settledAt: { type: Date, default: null },
    failureCode: { type: String, default: '', maxlength: 64 },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'mockPayments', optimisticConcurrency: true },
);

paymentSchema.index({ reference: 1 }, { unique: true });
paymentSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ orderId: 1, status: 1 });

export const MockPayment = mongoose.models.MockPayment || mongoose.model('MockPayment', paymentSchema);
