import mongoose from 'mongoose';

export const JOB_TYPES = Object.freeze([
  'AUTO_ORDER_DUE',
  'ORDER_LIFECYCLE',
  'MOCK_PAYMENT_RESOLVE',
  'ORDER_RECONCILE',
  'BATCH_CLOSE',
]);

export const JOB_STATES = Object.freeze([
  'SCHEDULED', 'LEASED', 'SUCCEEDED', 'FAILED_RETRYABLE', 'BLOCKED', 'CANCELLED', 'DEAD',
]);

const jobSchema = new mongoose.Schema(
  {
    jobType: { type: String, enum: JOB_TYPES, required: true },
    aggregateType: { type: String, required: true, maxlength: 64 },
    aggregateId: { type: String, required: true, maxlength: 128 },
    revision: { type: String, required: true, maxlength: 128 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    dueAt: { type: Date, required: true },
    businessTimeZone: { type: String, default: 'Asia/Kolkata', maxlength: 64 },
    serviceDate: { type: String, default: '', maxlength: 16 },
    state: { type: String, enum: JOB_STATES, default: 'SCHEDULED' },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    leaseOwner: { type: String, default: null, maxlength: 64 },
    leaseToken: { type: String, default: null, maxlength: 64 },
    leaseUntil: { type: Date, default: null },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 8, min: 1, max: 25 },
    nextAttemptAt: { type: Date, default: () => new Date() },
    lastErrorCode: { type: String, default: null, maxlength: 64 },
    lastErrorMessage: { type: String, default: '', maxlength: 500 },
    completedAt: { type: Date, default: null },
    deadLetteredAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'scheduledJobs' },
);

jobSchema.index({ jobType: 1, aggregateId: 1, revision: 1 }, { unique: true });
jobSchema.index({ state: 1, nextAttemptAt: 1 });
jobSchema.index({ state: 1, dueAt: 1 });
jobSchema.index({ leaseUntil: 1 });
jobSchema.index({ userId: 1, state: 1, dueAt: -1 });

export const ScheduledJob = mongoose.models.ScheduledJob || mongoose.model('ScheduledJob', jobSchema);
