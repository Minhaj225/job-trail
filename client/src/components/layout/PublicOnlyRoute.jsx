import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import Spinner from '../ui/Spinner.jsx';

/**
 * Guards /login and /register: logged-in users are sent on instead. Going back to the page
 * they originally asked for (`state.from`, set by ProtectedRoute) is what makes
 * "log in, then land where you were headed" work.
 */
export default function PublicOnlyRoute() {
  const { status } = useAuth();
  const { state } = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-indigo-600" />
      </div>
    );
  }
  if (status === 'authenticated') {
    const from = state?.from;
    return <Navigate to={from ? `${from.pathname}${from.search ?? ''}` : '/'} replace />;
  }
  return <Outlet />;
}
