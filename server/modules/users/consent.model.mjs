import mongoose from 'mongoose';

// Append-only consent events; the latest event per (userId, purpose) is the current status.
const consentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: ['TERMS_PRIVACY', 'MEAL_PERSONALIZATION', 'CUSTOM_LANGUAGE'], required: true },
    noticeVersion: { type: String, required: true, maxlength: 64 },
    granted: { type: Boolean, required: true },
    source: { type: String, default: 'web', maxlength: 32 },
    locale: { type: String, default: 'en', maxlength: 32 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'consents' },
);

consentSchema.index({ userId: 1, purpose: 1, createdAt: -1 });
consentSchema.index({ userId: 1, createdAt: -1 });

export const Consent = mongoose.models.Consent || mongoose.model('Consent', consentSchema);
