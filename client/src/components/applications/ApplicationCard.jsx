import { Link } from 'react-router';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from './StatusBadge.jsx';

/** One application as a card (shown below `md`). */
export default function ApplicationCard({ application }) {
  return (
    <Link
      to={`/applications/${application._id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{application.company}</p>
          <p className="truncate text-sm text-slate-600">{application.role}</p>
        </div>
        <StatusBadge status={application.status} />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {application.jobType} · Applied {formatDate(application.appliedDate)}
      </p>
    </Link>
  );
}
