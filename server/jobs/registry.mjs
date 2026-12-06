// Allowlisted handler registries. Workers execute ONLY registered handlers —
// never arbitrary function names from database payloads.
const jobHandlers = new Map();
const outboxHandlers = new Map();

export function registerJobHandler(jobType, fn) {
  if (jobHandlers.has(jobType)) throw new Error(`duplicate job handler: ${jobType}`);
  jobHandlers.set(jobType, fn);
}

export function getJobHandler(jobType) {
  return jobHandlers.get(jobType) || null;
}

export function listJobHandlers() {
  return [...jobHandlers.keys()];
}

export function registerOutboxHandler(eventType, fn) {
  if (!outboxHandlers.has(eventType)) outboxHandlers.set(eventType, []);
  outboxHandlers.get(eventType).push(fn);
}

export function getOutboxHandlers(eventType) {
  return outboxHandlers.get(eventType) || [];
}

export function listOutboxHandlers() {
  return [...outboxHandlers.keys()];
}
