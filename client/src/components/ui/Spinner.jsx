import { Loader2 } from 'lucide-react';

/** Small rotating loader. `className` controls size and colour. */
export default function Spinner({ className = 'h-5 w-5 text-indigo-600' }) {
  return <Loader2 role="status" aria-label="Loading" className={`animate-spin ${className}`} />;
}
