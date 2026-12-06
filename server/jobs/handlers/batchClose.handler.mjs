import { registerJobHandler } from '../registry.mjs';
import { DeliverySlot } from '../../modules/delivery/deliverySlot.model.mjs';
import { CampusBatch } from '../../modules/delivery/campusBatch.model.mjs';
import { transitionBatch, cutoffAt } from '../../modules/delivery/delivery.service.mjs';
import { emitOutbox } from '../../shared/outbox/emit.mjs';
import { AppError } from '../../shared/errors/AppError.mjs';

// BATCH_CLOSE: lock OPEN batches once the slot cutoff passes.
registerJobHandler('BATCH_CLOSE', async (job) => {
  const { slotId } = job.payload || {};
  if (!slotId) throw new AppError('AUTO_ORDER_JOB_BLOCKED', 'Batch-close job is missing slotId.', { retryable: false });
  const slot = await DeliverySlot.findById(slotId).exec();
  if (!slot || slot.status !== 'ACTIVE') return { skipped: true };
  if (new Date() < cutoffAt(slot)) {
    // Defensive: dueAt already equals the cutoff; park this run until then.
    const { ScheduledJob } = await import('../scheduledJob.model.mjs');
    await ScheduledJob.updateOne(
      { _id: job._id },
      { $set: { state: 'SCHEDULED', dueAt: cutoffAt(slot), nextAttemptAt: cutoffAt(slot), leaseOwner: null, leaseToken: null, leaseUntil: null } },
    ).exec();
    return { parked: true };
  }
  const batches = await CampusBatch.find({ slotId: slot._id, state: { $in: ['OPEN', 'CLOSING'] } }).exec();
  const locked = [];
  for (const b of batches) {
    const belowMin = b.memberCount < (slot.minBatch || 1);
    // eslint-disable-next-line no-await-in-loop
    if (b.state === 'OPEN') await transitionBatch(b._id, 'CLOSING', { actorType: 'WORKER', actorRef: `worker:${job.leaseOwner}` });
    // eslint-disable-next-line no-await-in-loop
    await transitionBatch(b._id, belowMin ? 'CANCELLED' : 'LOCKED', { actorType: 'WORKER', actorRef: `worker:${job.leaseOwner}` });
    // eslint-disable-next-line no-await-in-loop
    await emitOutbox([{
      aggregateType: 'CampusBatch', aggregateId: b._id, eventType: 'BATCH_LOCKED',
      eventKey: `batch:${b._id}:locked`, payload: { batchId: String(b._id), slotId: String(slot._id), cancelled: belowMin },
    }]);
    locked.push(String(b._id));
  }
  await DeliverySlot.updateOne({ _id: slot._id }, { $set: { status: 'CLOSED' } }).exec();
  return { locked };
});
