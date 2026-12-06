import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    emailNormalized: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['STUDENT', 'ADMIN'], default: 'STUDENT', required: true },
    status: { type: String, enum: ['ACTIVE', 'DISABLED', 'DELETED'], default: 'ACTIVE', required: true },
    emailVerifiedAt: { type: Date, default: null },
    adultAttestedAt: { type: Date, default: null },
    termsNoticeVersion: { type: String, default: null, maxlength: 64 },
    privacyNoticeVersion: { type: String, default: null, maxlength: 64 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users' },
);

userSchema.index({ emailNormalized: 1 }, { unique: true });
userSchema.index({ status: 1 });
userSchema.index({ role: 1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
