import { sendError } from '../shared/http/respond.mjs';
import { logger } from '../shared/logger/logger.mjs';
import { AppError } from '../shared/errors/AppError.mjs';

export function notFound(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return sendError(res, new AppError('NOT_FOUND', `No API route matches ${req.method} ${req.path}.`, { retryable: false }));
  }
  next();
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let mapped = err;
  if (err?.type === 'entity.too.large') {
    mapped = new AppError('VALIDATION_ERROR', 'The request body is too large.', { retryable: false });
    mapped.status = 413;
  } else if (err instanceof SyntaxError && 'body' in err) {
    mapped = new AppError('VALIDATION_ERROR', 'The request body is not valid JSON.', { retryable: false });
  } else if (err?.name === 'CastError') {
    mapped = new AppError('VALIDATION_ERROR', 'One of the supplied IDs is malformed.', { retryable: false });
  } else if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    mapped = new AppError('CONFLICT', `A record with this ${field} already exists.`, { retryable: false });
  } else if (!(mapped instanceof AppError)) {
    mapped = new AppError('INTERNAL_ERROR', 'Something went wrong. Please try again.', { retryable: true });
  }
  if (mapped.status >= 500) {
    logger.error({ err: err?.message, code: mapped.code, requestId: res.locals?.requestId, path: req.path }, 'api error');
  }
  sendError(res, mapped);
}
