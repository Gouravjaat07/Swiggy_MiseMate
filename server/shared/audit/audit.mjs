import mongoose from 'mongoose';
import { validationError } from '../errors/AppError.mjs';

const auditSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Safe identity label for non-user actors (worker/service/system jobs).
    // actorId stays exclusively for genuine user ObjectIds.
    actorRef: { type: String, default: '', maxlength: 128 },
    actorRole: { type: String, default: 'SYSTEM', maxlength: 32 },
    action: { type: String, required: true, maxlength: 128 },
    targetType: { type: String, default: '', maxlength: 64 },
    targetId: { type: String, default: '', maxlength: 128 },
    requestId: { type: String, default: '', maxlength: 64 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'auditLogs' },
);

auditSchema.index({ action: 1, createdAt: -1 });
auditSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditSchema.index({ actorId: 1, createdAt: -1 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditSchema);

// Explicit actor contract: actorId accepts ONLY null/empty or a genuine user
// ObjectId (instance or 24-hex string). Service identities MUST use actorRef.
// Anything else fails loudly here instead of corrupting attribution or
// crashing on a Mongoose cast error deep inside a transaction.
export function normalizeAuditActor(actorId, actorRef = '') {
  let id = null;
  if (actorId !== null && actorId !== undefined && actorId !== '') {
    if (actorId instanceof mongoose.Types.ObjectId) {
      id = actorId;
    } else if (typeof actorId === 'string' && /^[0-9a-fA-F]{24}$/.test(actorId)) {
      id = new mongoose.Types.ObjectId(actorId);
    } else {
      throw validationError('Audit actorId must be a user ObjectId; pass service identities via actorRef.');
    }
  }
  const ref = actorRef === null || actorRef === undefined ? '' : String(actorRef);
  if (ref.length > 128) {
    throw validationError('Audit actorRef must be at most 128 characters.');
  }
  return { actorId: id, actorRef: ref };
}

export async function audit(action, { actorId = null, actorRef = '', actorRole = 'SYSTEM', targetType = '', targetId = '', requestId = '', metadata = {}, session = null } = {}) {
  const actor = normalizeAuditActor(actorId, actorRef);
  const docs = await AuditLog.create([{
    actorId: actor.actorId, actorRef: actor.actorRef, actorRole, action, targetType, targetId: String(targetId || ''), requestId, metadata,
  }], session ? { session } : {});
  return docs[0];
}
