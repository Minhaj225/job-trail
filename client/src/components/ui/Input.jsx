import { useId } from 'react';

/**
 * Labelled text input with optional helper text, error message and a `trailing` element
 * (e.g. the show/hide password button) placed inside the field on the right.
 */
export default function Input({ label, error, helper, trailing, className = '', ...props }) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || helper ? messageId : undefined}
          className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
            error ? 'border-rose-400' : 'border-slate-300'
          } ${trailing ? 'pr-10' : ''}`}
          {...props}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-2">{trailing}</div>
        )}
      </div>
      {(error || helper) && (
        <p id={messageId} className={`mt-1 text-xs ${error ? 'text-rose-600' : 'text-slate-500'}`}>
          {error || helper}
        </p>
      )}
    </div>
  );
}
