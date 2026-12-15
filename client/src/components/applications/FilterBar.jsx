import { Search } from 'lucide-react';
import { JOB_TYPES, SORT_OPTIONS, STATUSES } from '../../utils/constants.js';
import Select from '../ui/Select.jsx';
import Button from '../ui/Button.jsx';

/**
 * Search box and filter selects. Controlled: the page keeps the values in the URL and passes
 * them in, so this component holds no state of its own.
 */
export default function FilterBar({
  searchText,
  onSearchChange,
  filters,
  onFilterChange,
  hasFilters,
  onClear,
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto_auto_auto]">
      <div className="relative col-span-2 md:col-span-1">
        <label htmlFor="application-search" className="sr-only">
          Search company or role
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          id="application-search"
          type="search"
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
          maxLength={100}
          placeholder="Search company or role"
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        />
      </div>
      <Select
        label="Status"
        hideLabel
        value={filters.status}
        onChange={(e) => onFilterChange('status', e.target.value)}
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </Select>
      <Select
        label="Job type"
        hideLabel
        value={filters.jobType}
        onChange={(e) => onFilterChange('jobType', e.target.value)}
      >
        <option value="">All job types</option>
        {JOB_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </Select>
      <Select
        label="Sort by"
        hideLabel
        value={filters.sort}
        onChange={(e) => onFilterChange('sort', e.target.value)}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <Button variant="ghost" onClick={onClear} disabled={!hasFilters}>
        Clear filters
      </Button>
    </div>
  );
}
