import AppError from '../utils/AppError.js';

/**
 * Builds a middleware that validates req.body / req.params / req.query with Zod.
 * Why req.validated: in Express 5 `req.query` is a read-only getter, so parsed
 * (coerced, defaulted) values are stored on `req.validated` and controllers read from there.
 * @param {{ body?: import('zod').ZodType, params?: import('zod').ZodType, query?: import('zod').ZodType }} schemas
 */
export default function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    for (const part of ['body', 'params', 'query']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part]);
      if (!result.success) {
        // A bad :id param is its own error code (the only thing params carries).
        if (part === 'params') return next(new AppError(400, 'INVALID_ID', 'Invalid id'));
        const details = result.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        }));
        return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid input', details));
      }
      validated[part] = result.data;
    }
    req.validated = validated;
    next();
  };
}
