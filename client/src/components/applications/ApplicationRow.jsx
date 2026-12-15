import { Link } from 'react-router';
import { formatDate, formatDateTime } from '../../utils/formatDate.js';
import StatusBadge from './StatusBadge.jsx';

/** One application as a table row (shown from `md` up). */
export default function ApplicationRow({ application }) {
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-3">
        <Link
          to={`/applications/${application._id}`}
          className="font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          {application.company}
        </Link>
      </td>
      <td className="px-4 py-3 text-slate-700">{application.role}</td>
      <td className="px-4 py-3">
        <StatusBadge status={application.status} />
      </td>
      <td className="px-4 py-3 text-slate-600">{application.jobType}</td>
      <td className="px-4 py-3 text-slate-600">{formatDate(application.appliedDate)}</td>
      <td className="px-4 py-3 text-slate-600">{formatDateTime(application.updatedAt)}</td>
    </tr>
  );
}
