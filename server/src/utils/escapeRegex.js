/**
 * Escapes regex metacharacters so user search text is matched literally.
 * Security: stops patterns like ".*(" from crashing or slowing the query (ReDoS).
 */
export default function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
