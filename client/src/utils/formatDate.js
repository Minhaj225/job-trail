const OPTIONS = { day: 'numeric', month: 'short', year: 'numeric' };

/**
 * Formats a date-only value such as an applied date. Shown in UTC because date-only input
 * is stored as UTC midnight; local time would show the previous day in western timezones.
 */
export function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-US', { ...OPTIONS, timeZone: 'UTC' });
}

/** Formats a real moment in time (e.g. a status change) in the user's local timezone. */
export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-US', OPTIONS);
}
