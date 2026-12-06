import mongoose from 'mongoose';

const pauseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    serviceDate: { type: String, required: true, maxlength: 16 },
    reason: { type: String, enum: ['EXAM', 'TRAVEL', 'HEALTH', 'FESTIVAL', 'OTHER'], required: true },
    status: { type: String, enum: ['ACTIVE', 'CANCELLED'], default: 'ACTIVE' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'streakPauses' },
);

pauseSchema.index({ userId: 1, serviceDate: 1 }, { unique: true });

export const StreakPause = mongoose.models.StreakPause || mongoose.model('StreakPause', pauseSchema);
