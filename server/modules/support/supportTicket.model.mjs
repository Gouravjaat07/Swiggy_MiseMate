import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    authorType: { type: String, enum: ['STUDENT', 'ADMIN'], required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, maxlength: 2000 },
    at: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const ticketSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, enum: ['ORDER', 'PAYMENT', 'SLOT', 'STREAK', 'REWARD', 'ACCOUNT', 'OTHER'], required: true },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'], default: 'OPEN' },
    messages: { type: [messageSchema], default: [] },
    assignedAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: '', maxlength: 128 },
  },
  { timestamps: true, collection: 'supportTickets' },
);

ticketSchema.index({ userId: 1, createdAt: -1 });
ticketSchema.index({ status: 1, updatedAt: -1 });
ticketSchema.index({ assignedAdminId: 1, status: 1 });
ticketSchema.index({ userId: 1, idempotencyKey: 1 });

export const TICKET_TRANSITIONS = Object.freeze({
  OPEN: ['IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['WAITING_FOR_USER', 'RESOLVED', 'CLOSED'],
  WAITING_FOR_USER: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'OPEN'],
  CLOSED: [],
});

export const SupportTicket = mongoose.models.SupportTicket || mongoose.model('SupportTicket', ticketSchema);
