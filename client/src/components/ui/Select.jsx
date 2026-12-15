import { useId } from 'react';

/**
 * Labelled native select. Pass `<option>` elements as children.
 * Set `hideLabel` for compact use (e.g. filters) where the label is announced but not shown.
 */
export default function Select({
  label,
  error,
  hideLabel = false,
  className = '',
  children,
  ...props
}) {
  const id = useId();
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={hideLabel ? 'sr-only' : 'mb-1 block text-sm font-medium text-slate-700'}
      >
        {label}
      </label>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
          error ? 'border-rose-400' : 'border-slate-300'
        }`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
