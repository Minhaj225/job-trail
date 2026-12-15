import { Outlet } from 'react-router';
import Navbar from './Navbar.jsx';

/** Shell for signed-in pages: navbar on top, content in a centred container. */
export default function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
