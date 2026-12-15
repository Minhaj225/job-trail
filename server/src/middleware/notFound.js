import AppError from '../utils/AppError.js';

/**
 * Catches any request that matched no route and forwards a 404 to the error handler.
 * Mounted with no path pattern (Express 5 path syntax) after all routes.
 */
export default function notFound(req, res, next) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', 'Route not found'));
}
