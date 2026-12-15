// Keep STATUSES and JOB_TYPES in sync with server/src/utils/constants.js.
export const STATUSES = ['Wishlist', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

export const JOB_TYPES = ['Full-time', 'Internship', 'Contract'];

// Full literal class strings: Tailwind can't see classes built by concatenation.
export const STATUS_STYLES = {
  Wishlist: 'bg-slate-100 text-slate-700',
  Applied: 'bg-blue-100 text-blue-700',
  OA: 'bg-amber-100 text-amber-800',
  Interview: 'bg-violet-100 text-violet-700',
  Offer: 'bg-green-100 text-green-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

// Values match the server's SORT_MAP keys.
export const SORT_OPTIONS = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'applied_desc', label: 'Applied: newest first' },
  { value: 'applied_asc', label: 'Applied: oldest first' },
  { value: 'company_asc', label: 'Company A-Z' },
];

export const DEFAULT_SORT = 'updated_desc';
