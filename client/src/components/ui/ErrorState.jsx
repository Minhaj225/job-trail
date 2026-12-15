import { AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';

/** Error message with a Retry button, so a failed request never leaves a blank screen. */
export default function ErrorState({ message = 'Something went wrong', onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-rose-200 bg-rose-50 px-6 py-10 text-center"
    >
      <AlertTriangle className="h-10 w-10 text-rose-500" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-rose-800">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
