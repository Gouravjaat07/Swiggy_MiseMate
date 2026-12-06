import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    program: { type: String, default: '', trim: true, maxlength: 120 },
    campusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus', default: null },
    residenceType: { type: String, enum: ['HOSTEL', 'PG', 'DAY_SCHOLAR', 'OTHER', ''], default: '' },
    residenceLabel: { type: String, default: '', trim: true, maxlength: 120 },
    timeZone: { type: String, default: 'Asia/Kolkata', maxlength: 64 },
    localeId: { type: String, default: 'en', trim: true, maxlength: 32 },
    languagePackVersion: { type: Number, default: 1, min: 1 },
    proteinTargetG: { type: Number, default: 55, min: 0, max: 500 },
    profileVersion: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true, collection: 'studentProfiles' },
);

profileSchema.index({ userId: 1 }, { unique: true });
profileSchema.index({ campusId: 1 });

export const StudentProfile = mongoose.models.StudentProfile || mongoose.model('StudentProfile', profileSchema);
