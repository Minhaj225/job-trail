import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

/**
 * Turns any thrown error into the standard error envelope.
 * Security: unknown errors return a generic 500; the stack is logged server-side
 * only and never sent to the client.
 */
// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by their 4 arguments.
export default function errorHandler(err, req, res, next) {
  const send = (status, code, message, details) => {
    const error = { code, message };
    if (details) error.details = details;
    return res.status(status).json({ error });
  };

  if (err instanceof AppError) return send(err.status, err.code, err.message, err.details);

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return send(400, 'VALIDATION_ERROR', 'Invalid input', details);
  }
  if (err instanceof mongoose.Error.CastError) return send(400, 'INVALID_ID', 'Invalid id');

  if (err.code === 11000 && err.keyPattern?.email) {
    return send(409, 'EMAIL_TAKEN', 'Email is already registered');
  }
  if (err.type === 'entity.parse.failed') return send(400, 'INVALID_JSON', 'Malformed JSON body');
  if (err.type === 'entity.too.large') {
    return send(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  }

  console.error(err.stack || err);
  return send(500, 'INTERNAL_ERROR', 'Something went wrong');
}
