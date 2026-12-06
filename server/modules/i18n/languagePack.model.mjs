import mongoose from 'mongoose';

// Shared cache of validated custom translation packs (model + catalogue pinned).
const packSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, maxlength: 200 },
    languageName: { type: String, required: true, maxlength: 80 },
    languageId: { type: String, required: true, maxlength: 80 },
    nativeName: { type: String, required: true, maxlength: 80 },
    locale: { type: String, required: true, maxlength: 32 },
    dir: { type: String, enum: ['ltr', 'rtl'], default: 'ltr' },
    model: { type: String, required: true, maxlength: 64 },
    catalogVersion: { type: Number, required: true },
    translations: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true, collection: 'languagePacks' },
);

packSchema.index({ key: 1 }, { unique: true });

export const LanguagePack = mongoose.models.LanguagePack || mongoose.model('LanguagePack', packSchema);
