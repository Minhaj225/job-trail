import { useId } from 'react';

/** Labelled textarea with optional helper text and error message. */
export default function Textarea({ label, error, helper, className = '', ...props }) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helper ? messageId : undefined}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
          error ? 'border-rose-400' : 'border-slate-300'
        }`}
        {...props}
      />
      {(error || helper) && (
        <p id={messageId} className={`mt-1 text-xs ${error ? 'text-rose-600' : 'text-slate-500'}`}>
          {error || helper}
        </p>
      )}
    </div>
  );
}
