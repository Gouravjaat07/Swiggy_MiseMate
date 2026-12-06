import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.mjs';
import { requireAuth } from '../../middleware/authenticate.mjs';
import { csrf, originCheck } from '../../middleware/csrf.mjs';
import { objectIdString } from '../auth/auth.schema.mjs';
import { SupportTicket, TICKET_TRANSITIONS } from './supportTicket.model.mjs';
import { asyncHandler, parsePagination } from '../../shared/utils/utils.mjs';
import { sendOk } from '../../shared/http/respond.mjs';
import { requireDb } from '../../shared/db/transact.mjs';
import { requireIdempotencyKey } from '../../shared/idempotency/service.mjs';
import { AppError, notFound } from '../../shared/errors/AppError.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';

export const supportRouter = Router();
// Per-route auth only: unknown paths must fall through to JSON 404.

const createSchema = z.object({
  category: z.enum(['ORDER', 'PAYMENT', 'SLOT', 'STREAK', 'REWARD', 'ACCOUNT', 'OTHER']),
  subject: z.string().trim().min(4).max(160),
  message: z.string().trim().min(4).max(2000),
}).strict();

const replySchema = z.object({
  message: z.string().trim().min(1).max(2000),
}).strict();

supportRouter.post('/', requireAuth, originCheck, csrf, validate({ body: createSchema }), asyncHandler(async (req, res) => {
  requireDb();
  const key = requireIdempotencyKey(req);
  const userId = req.auth.user._id;
  const dupe = await SupportTicket.findOne({ userId, idempotencyKey: key }).exec();
  if (dupe) return sendOk(res, { item: dupe, replayed: true }, {}, 201);
  const ticket = await SupportTicket.create({
    userId, category: req.body.category, subject: req.body.subject, status: 'OPEN',
    messages: [{ authorType: 'STUDENT', authorId: userId, body: req.body.message }],
    idempotencyKey: key,
  });
  await emitOutbox([{
    aggregateType: 'SupportTicket', aggregateId: ticket._id, eventType: 'SUPPORT_TICKET_UPDATED',
    eventKey: `ticket:${ticket._id}:opened`, userId, payload: { ticketId: String(ticket._id), status: 'OPEN' },
  }]);
  sendOk(res, { item: ticket }, {}, 201);
}));

supportRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  requireDb();
  const { limit, skip, page } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    SupportTicket.find({ userId: req.auth.user._id }).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean().exec(),
    SupportTicket.countDocuments({ userId: req.auth.user._id }).exec(),
  ]);
  sendOk(res, { items, total, page });
}));

supportRouter.get('/:ticketId', requireAuth, validate({ params: z.object({ ticketId: objectIdString }).strict() }), asyncHandler(async (req, res) => {
  requireDb();
  const ticket = await SupportTicket.findOne({ _id: req.params.ticketId, userId: req.auth.user._id }).lean().exec();
  if (!ticket) throw new AppError('SUPPORT_TICKET_NOT_FOUND', 'Support ticket was not found.', { retryable: false });
  sendOk(res, { item: ticket });
}));

supportRouter.post('/:ticketId/replies', requireAuth, originCheck, csrf,
  validate({ params: z.object({ ticketId: objectIdString }).strict(), body: replySchema }), asyncHandler(async (req, res) => {
    requireDb();
    const ticket = await SupportTicket.findOne({ _id: req.params.ticketId, userId: req.auth.user._id }).exec();
    if (!ticket) throw new AppError('SUPPORT_TICKET_NOT_FOUND', 'Support ticket was not found.', { retryable: false });
    if (['RESOLVED', 'CLOSED'].includes(ticket.status)) {
      throw new AppError('STATE_CONFLICT', 'This ticket is closed to new replies.', { retryable: false });
    }
    ticket.messages.push({ authorType: 'STUDENT', authorId: req.auth.user._id, body: req.body.message });
    if (ticket.status === 'WAITING_FOR_USER') ticket.status = 'IN_PROGRESS';
    await ticket.save();
    sendOk(res, { item: ticket });
  }));

export function assertTicketTransition(from, to) {
  if (!(TICKET_TRANSITIONS[from] || []).includes(to)) {
    throw new AppError('STATE_CONFLICT', `Illegal ticket transition from ${from} to ${to}.`, { retryable: false });
  }
}
