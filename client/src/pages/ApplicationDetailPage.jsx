import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';
import { deleteApplication, getApplication, updateStatus } from '../api/applications.api.js';
import getErrorMessage from '../utils/getErrorMessage.js';
import { formatDate } from '../utils/formatDate.js';
import StatusBadge from '../components/applications/StatusBadge.jsx';
import StatusSelect from '../components/applications/StatusSelect.jsx';
import StatusTimeline from '../components/applications/StatusTimeline.jsx';
import DeleteConfirmModal from '../components/applications/DeleteConfirmModal.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';

const cardClass = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm';
const buttonLinkClass =
  'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600';

function Info({ label, children }) {
  return (
    <div>
      <dt className="text-xs uppercase text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

/** One application: details, status change, status history, edit and delete. */
export default function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reloads, setReloads] = useState(0);
  const requestKey = `${id}#${reloads}`;
  const [result, setResult] = useState({ key: null, application: null, error: null });
  const [changingStatus, setChangingStatus] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    getApplication(id)
      .then((application) => active && setResult({ key: requestKey, application, error: null }))
      .catch((err) => {
        if (active) setResult({ key: requestKey, application: null, error: err });
      });
    return () => {
      active = false;
    };
  }, [id, requestKey]);

  const refetch = () => setReloads((n) => n + 1);

  const handleStatusChange = async (status) => {
    setChangingStatus(true);
    try {
      await updateStatus(id, status);
      toast.success(`Status changed to ${status}`);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setChangingStatus(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteApplication(id);
      toast.success('Application deleted');
      navigate('/applications');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
      setConfirmOpen(false);
    }
  };

  // Keep showing the previous data while a refetch runs, so the page doesn't flash.
  const { application } = result;
  const stale = result.key !== requestKey;
  if (stale && application?._id !== id) return <Skeleton className="h-96" />;
  const error = stale ? null : result.error;

  if (error?.response?.status === 404) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-lg font-semibold">Application not found</p>
        <Link to="/applications" className="text-sm font-medium text-indigo-600 hover:underline">
          Back to applications
        </Link>
      </div>
    );
  }
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;
  if (!application) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="break-words text-2xl font-semibold">{application.company}</h1>
          <p className="mt-1 flex items-center gap-2 text-slate-600">
            {application.role} <StatusBadge status={application.status} />
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/applications/${id}/edit`} className={buttonLinkClass}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </Link>
          <button
            onClick={() => setConfirmOpen(true)}
            className={`${buttonLinkClass} text-rose-700`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className={`${cardClass} md:col-span-2`}>
          <dl className="grid grid-cols-2 gap-4">
            <Info label="Job type">{application.jobType}</Info>
            <Info label="Location">{application.location || '-'}</Info>
            <Info label="Applied">{formatDate(application.appliedDate)}</Info>
            <Info label="Link">
              {application.jobLink ? (
                <a
                  href={application.jobLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-indigo-600 hover:underline"
                >
                  Open posting
                </a>
              ) : (
                '-'
              )}
            </Info>
          </dl>
          <h2 className="mt-5 text-xs uppercase text-slate-500">Notes</h2>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
            {application.notes || 'No notes.'}
          </p>
        </div>

        <div className="space-y-4">
          <div className={cardClass}>
            <StatusSelect
              value={application.status}
              onChange={handleStatusChange}
              disabled={changingStatus}
            />
          </div>
          <div className={cardClass}>
            <h2 className="mb-3 text-base font-semibold">History</h2>
            <StatusTimeline history={application.statusHistory} />
          </div>
        </div>
      </div>

      <DeleteConfirmModal
        open={confirmOpen}
        company={application.company}
        deleting={deleting}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
