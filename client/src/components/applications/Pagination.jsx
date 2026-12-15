import Button from '../ui/Button.jsx';

/** Prev / Next buttons with "Page X of Y". */
export default function Pagination({ meta, onPageChange }) {
  const { page, totalPages, total } = meta;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-600">
        Page {page} of {totalPages} <span className="text-slate-400">({total} total)</span>
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Prev
        </Button>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
