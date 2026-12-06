import mongoose from 'mongoose';

// Transactional outbox: written atomically with business state, processed by the worker.
const outboxSchema = new mongoose.Schema(
  {
    aggregateType: { type: String, required: true, maxlength: 64 },
    aggregateId: { type: String, required: true, maxlength: 128 },
    eventType: { type: String, required: true, maxlength: 64 },
    eventKey: { type: String, required: true, maxlength: 200 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    state: { type: String, enum: ['PENDING', 'PROCESSING', 'PROCESSED', 'DEAD'], default: 'PENDING' },
    attempts: { type: Number, default: 0, min: 0 },
    nextAttemptAt: { type: Date, default: () => new Date() },
    leaseOwner: { type: String, default: null, maxlength: 64 },
    leaseUntil: { type: Date, default: null },
    lastErrorCode: { type: String, default: null, maxlength: 64 },
    processedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true }, collection: 'outboxEvents' },
);

outboxSchema.index({ aggregateType: 1, eventKey: 1 }, { unique: true });
outboxSchema.index({ state: 1, nextAttemptAt: 1 });
outboxSchema.index({ leaseUntil: 1 });

export const OutboxEvent = mongoose.models.OutboxEvent || mongoose.model('OutboxEvent', outboxSchema);
