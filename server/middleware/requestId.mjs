import { randomUUID } from 'node:crypto';

export function requestId(req, res, next) {
  const id = req.headers['x-request-id'] && typeof req.headers['x-request-id'] === 'string'
    ? req.headers['x-request-id'].slice(0, 64)
    : randomUUID();
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
