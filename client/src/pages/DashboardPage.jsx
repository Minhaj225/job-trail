import { Link } from 'react-router';
import { ClipboardCheck, Inbox, Plus, Send, Star, Trophy, Users, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import useStats from '../hooks/useStats.js';
import { STATUSES, STATUS_STYLES } from '../utils/constants.js';
import { formatDateTime } from '../utils/formatDate.js';
import Skeleton from '../components/ui/Skeleton.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import StatusBadge from '../components/applications/StatusBadge.jsx';

const STATUS_ICONS = {
  Wishlist: Star,
  Applied: Send,
  OA: ClipboardCheck,
  Interview: Users,
  Offer: Trophy,
  Rejected: XCircle,
};

const cardClass = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm';
const addButtonClass =
  'inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2';

function AddButton() {
  return (
    <Link to="/applications/new" className={addButtonClass}>
      <Plus className="h-4 w-4" aria-hidden="true" /> Add application
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {STATUSES.map((s) => (
          <Skeleton key={s} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-56" />
    </div>
  );
}

/** Greeting, counts per status, response rate and the five most recently updated applications. */
export default function DashboardPage() {
  const { user } = useAuth();
  const { stats, loading, error, refetch } = useStats();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Hi, {user?.name}</h1>
        <AddButton />
      </div>

      {loading && <DashboardSkeleton />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {stats && stats.total === 0 && (
        <EmptyState
          icon={Inbox}
          title="No applications yet"
          description="Add your first application to start tracking your placement season."
          action={<AddButton />}
        />
      )}
      {stats && stats.total > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className={cardClass}>
              <p className="text-sm text-slate-500">Total</p>
              <p className="mt-1 text-3xl font-semibold">{stats.total}</p>
            </div>
            <div className={cardClass}>
              <p className="text-sm text-slate-500">Response rate</p>
              <p className="mt-1 text-3xl font-semibold">{stats.responseRate}%</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {STATUSES.map((status) => {
              const Icon = STATUS_ICONS[status];
              return (
                <Link
                  key={status}
                  to={`/applications?status=${status}`}
                  className={`${cardClass} hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600`}
                >
                  <span
                    className={`inline-flex rounded-lg p-2 ${STATUS_STYLES[status]}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <p className="mt-2 text-2xl font-semibold">{stats.byStatus[status]}</p>
                  <p className="text-sm text-slate-500">{status}</p>
                </Link>
              );
            })}
          </div>

          <section className={cardClass} aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="mb-2 text-base font-semibold">
              Recently updated
            </h2>
            <ul className="divide-y divide-slate-100">
              {stats.recent.map((app) => (
                <li key={app._id}>
                  <Link
                    to={`/applications/${app._id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{app.company}</span>
                      <span className="block truncate text-sm text-slate-500">{app.role}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="hidden text-xs text-slate-500 sm:inline">
                        {formatDateTime(app.updatedAt)}
                      </span>
                      <StatusBadge status={app.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
