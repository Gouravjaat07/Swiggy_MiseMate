import { AppError } from '../shared/errors/AppError.mjs';

// schemas: { body?, query?, params? } as Zod schemas. Unknown fields rejected
// when the schema uses .strict(); sensitive schemas must do so.
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      for (const key of ['body', 'query', 'params']) {
        const schema = schemas[key];
        if (!schema) continue;
        const parsed = schema.safeParse(req[key]);
        if (!parsed.success) {
          const details = parsed.error.issues.slice(0, 20).map((i) => ({
            path: `${key}.${i.path.join('.') || '(root)'}`,
            message: i.message,
            code: i.code,
          }));
          throw new AppError('VALIDATION_ERROR', 'The request failed validation.', { details, retryable: false });
        }
        req[key] = parsed.data;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
