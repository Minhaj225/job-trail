import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import Spinner from '../ui/Spinner.jsx';

/** Guards /login and /register: logged-in users are sent to the dashboard instead. */
export default function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-indigo-600" />
      </div>
    );
  }
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}
