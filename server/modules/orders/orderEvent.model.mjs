import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fromState: { type: String, default: '', maxlength: 32 },
    toState: { type: String, required: true, maxlength: 32 },
    actorType: { type: String, enum: ['STUDENT', 'WORKER', 'ADMIN', 'SYSTEM'], required: true },
    actorId: { type: String, default: '', maxlength: 128 },
    eventType: { type: String, required: true, maxlength: 64 },
    eventKey: { type: String, required: true, maxlength: 200 },
    message: { type: String, default: '', maxlength: 500 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    requestId: { type: String, default: '', maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'orderEvents' },
);

eventSchema.index({ orderId: 1, eventKey: 1 }, { unique: true });
eventSchema.index({ orderId: 1, createdAt: 1 });

export const OrderEvent = mongoose.models.OrderEvent || mongoose.model('OrderEvent', eventSchema);
