import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { getApplication, updateApplication } from '../api/applications.api.js';
import getErrorMessage from '../utils/getErrorMessage.js';
import ApplicationForm from '../components/applications/ApplicationForm.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';

/** Page for editing an application's details (status is changed on the detail page). */
export default function EditApplicationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reloads, setReloads] = useState(0);
  const requestKey = `${id}#${reloads}`;
  const [result, setResult] = useState({ key: null, application: null, error: null });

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

  const handleSubmit = async (payload) => {
    await updateApplication(id, payload);
    toast.success('Application updated');
    navigate(`/applications/${id}`);
  };

  if (result.key !== requestKey) return <Skeleton className="mx-auto h-96 max-w-2xl" />;

  if (result.error?.response?.status === 404) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-lg font-semibold">Application not found</p>
        <Link to="/applications" className="text-sm font-medium text-indigo-600 hover:underline">
          Back to applications
        </Link>
      </div>
    );
  }
  if (result.error) {
    return (
      <ErrorState
        message={getErrorMessage(result.error)}
        onRetry={() => setReloads((n) => n + 1)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Edit application</h1>
      <ApplicationForm
        initial={result.application}
        onSubmit={handleSubmit}
        submitLabel="Save changes"
        cancelTo={`/applications/${id}`}
      />
    </div>
  );
}
