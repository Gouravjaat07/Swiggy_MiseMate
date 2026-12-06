import { OutboxEvent } from './outbox.model.mjs';

// events: [{ aggregateType, aggregateId, eventType, eventKey, userId?, payload? }]
// Call inside the business transaction so state + events commit atomically.
export async function emitOutbox(events, tx = null) {
  if (!events || events.length === 0) return [];
  const docs = events.map((e) => ({
    aggregateType: e.aggregateType,
    aggregateId: String(e.aggregateId),
    eventType: e.eventType,
    eventKey: e.eventKey,
    userId: e.userId || null,
    payload: e.payload || {},
    state: 'PENDING',
    nextAttemptAt: new Date(),
  }));
  if (tx) {
    // Inside a transaction a caught write error aborts everything, so
    // duplicates are filtered BEFORE writing instead of caught after.
    const pairs = docs.map((d) => ({ aggregateType: d.aggregateType, eventKey: d.eventKey }));
    const existing = await OutboxEvent.find({ $or: pairs }).session(tx).select('aggregateType eventKey').lean().exec();
    const have = new Set(existing.map((e) => `${e.aggregateType}\n${e.eventKey}`));
    const missing = docs.filter((d) => !have.has(`${d.aggregateType}\n${d.eventKey}`));
    if (missing.length === 0) return [];
    // No catch: a residual race aborts cleanly and surfaces as 409.
    return OutboxEvent.insertMany(missing, { session: tx });
  }
  try {
    return await OutboxEvent.insertMany(docs, { ordered: false });
  } catch (err) {
    // Outside transactions, duplicate event keys are benign (idempotent emit).
    if (err?.code === 11000 || (err?.writeErrors || []).every((w) => w?.code === 11000)) {
      return [];
    }
    throw err;
  }
}
