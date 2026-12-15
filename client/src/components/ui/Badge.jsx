/** Small pill. Always carries text, so meaning never depends on colour alone. */
export default function Badge({ className = 'bg-slate-100 text-slate-700', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      {children}
    </span>
  );
}
