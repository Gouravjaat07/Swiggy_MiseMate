import mongoose from 'mongoose';

const paise = { type: Number, required: true, min: 0, max: 100_000_000, validate: { validator: Number.isSafeInteger, message: 'must be integer paise' } };

const mandateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    paymentMethodId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentMethod', required: true },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'REVOKED', 'EXPIRED'], default: 'ACTIVE' },
    dailyCapPaise: { ...paise },
    weeklyCapPaise: { ...paise },
    monthlyCapPaise: { ...paise },
    perOrderCapPaise: { ...paise },
    consentVersion: { type: String, required: true, maxlength: 64 },
    consentedAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: '', maxlength: 64 },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'mockMandates' },
);

// Single authoritative constraint (contract B): at most ONE current mandate per
// user across ACTIVE and SUSPENDED (suspended counts as held). Historical
// REVOKED/EXPIRED records are retained outside the partial filter.
// NOTE: unique on {userId} alone — a compound {userId,status} unique index
// would wrongly allow ACTIVE+SUSPENDED to coexist for one user.
mandateSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['ACTIVE', 'SUSPENDED'] } } });

export const MockMandate = mongoose.models.MockMandate || mongoose.model('MockMandate', mandateSchema);
