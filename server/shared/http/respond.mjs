// Consistent success/error envelopes with request-id metadata.
export function sendOk(res, data, meta = {}, status = 200) {
  return res.status(status).json({ data, meta: { requestId: res.locals.requestId, ...meta } });
}

export function sendError(res, err) {
  const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
  const code = typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR';
  const message =
    status >= 500 && code === 'INTERNAL_ERROR'
      ? 'Something went wrong. Please try again.'
      : (err?.message || 'Something went wrong. Please try again.');
  return res.status(status).json({
    error: {
      code,
      message,
      retryable: err?.retryable ?? status >= 500,
      details: Array.isArray(err?.details) ? err.details.slice(0, 20) : [],
    },
    meta: { requestId: res.locals?.requestId },
  });
}
