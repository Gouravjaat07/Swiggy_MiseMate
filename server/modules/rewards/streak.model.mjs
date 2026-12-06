import mongoose from 'mongoose';

const streakSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    current: { type: Number, default: 0, min: 0 },
    best: { type: Number, default: 0, min: 0 },
    lastServiceDate: { type: String, default: '', maxlength: 16 },
    version: { type: Number, default: 1, min: 1 },
    computedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true, collection: 'streaks' },
);

streakSchema.index({ userId: 1 }, { unique: true });

export const Streak = mongoose.models.Streak || mongoose.model('Streak', streakSchema);
