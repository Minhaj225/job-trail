/**
 * Returns the server's error message, or a network hint when there was no response at all.
 * @param {unknown} err An axios error
 */
export default function getErrorMessage(err) {
  if (!err?.response) return 'Network error. Is the server running?';
  return err.response.data?.error?.message ?? 'Something went wrong';
}
