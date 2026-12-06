import mongoose from 'mongoose';

const methodSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    methodType: { type: String, enum: ['DEMO_WALLET', 'DEMO_UPI'], required: true },
    nickname: { type: String, required: true, trim: true, maxlength: 60 },
    maskedSuffix: { type: String, default: '', maxlength: 8 },
    status: { type: String, enum: ['ACTIVE', 'DISABLED'], default: 'ACTIVE' },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'paymentMethods' },
);

methodSchema.index({ userId: 1, status: 1 });

export const PaymentMethod = mongoose.models.PaymentMethod || mongoose.model('PaymentMethod', methodSchema);
