/**
 * An error we throw on purpose. The central error handler turns it into the
 * standard `{ error: { code, message, details } }` response.
 */
export default class AppError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} code Machine-readable code, e.g. "NOT_FOUND"
   * @param {string} message Human-readable message, safe to show to users
   * @param {Array<{field: string, message: string}>} [details] Validation details
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
