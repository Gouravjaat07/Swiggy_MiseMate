import mongoose from 'mongoose';

const paise = { type: Number, min: 0, max: 100_000_000, validate: { validator: (v) => v === null || Number.isSafeInteger(v), message: 'must be integer paise' } };

const settingsSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    enabled: { type: Boolean, default: false },
    mandateId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockMandate', default: null },
    consentVersion: { type: String, default: '', maxlength: 64 },
    consentedAt: { type: Date, default: null },
    perOrderCapPaise: { ...paise, default: null },
    dailyCapPaise: { ...paise, default: null },
    weeklyCapPaise: { ...paise, default: null },
    monthlyCapPaise: { ...paise, default: null },
    paymentScenario: { type: String, enum: ['SUCCESS', 'FAILURE', 'PENDING'], default: 'PENDING' },
    leadMinutesBeforeMeal: { type: Number, default: 45, min: 5, max: 4320 },
    disabledAt: { type: Date, default: null },
    disableReason: { type: String, default: '', maxlength: 64 },
  },
  { timestamps: true, collection: 'autoOrderSettings' },
);

settingsSchema.index({ userId: 1 }, { unique: true });
settingsSchema.index({ enabled: 1 });

export const AutoOrderSettings = mongoose.models.AutoOrderSettings || mongoose.model('AutoOrderSettings', settingsSchema);
