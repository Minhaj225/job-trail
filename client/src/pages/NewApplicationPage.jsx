import { useNavigate } from 'react-router';
import toast from 'react-hot-toast';
import { createApplication } from '../api/applications.api.js';
import ApplicationForm from '../components/applications/ApplicationForm.jsx';

/** Page for adding an application. */
export default function NewApplicationPage() {
  const navigate = useNavigate();

  const handleSubmit = async (payload) => {
    const application = await createApplication(payload);
    toast.success('Application added');
    navigate(`/applications/${application._id}`);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Add application</h1>
      <ApplicationForm
        onSubmit={handleSubmit}
        submitLabel="Add application"
        cancelTo="/applications"
      />
    </div>
  );
}
