import { formatDateTime } from '../../utils/formatDate.js';
import StatusBadge from './StatusBadge.jsx';

/** Vertical list of status changes, newest first. */
export default function StatusTimeline({ history }) {
  const entries = [...history].reverse();
  return (
    <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
      {entries.map((entry, index) => (
        <li key={`${entry.status}-${entry.changedAt}-${index}`} className="flex items-center gap-3">
          <StatusBadge status={entry.status} />
          <span className="text-sm text-slate-500">{formatDateTime(entry.changedAt)}</span>
        </li>
      ))}
    </ol>
  );
}
