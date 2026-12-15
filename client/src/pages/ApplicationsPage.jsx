import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus, SearchX } from 'lucide-react';
import useApplications from '../hooks/useApplications.js';
import useDebounce from '../hooks/useDebounce.js';
import { DEFAULT_SORT, JOB_TYPES, SORT_OPTIONS, STATUSES } from '../utils/constants.js';
import FilterBar from '../components/applications/FilterBar.jsx';
import ApplicationRow from '../components/applications/ApplicationRow.jsx';
import ApplicationCard from '../components/applications/ApplicationCard.jsx';
import Pagination from '../components/applications/Pagination.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const PAGE_SIZE = 10;
const TABLE_HEADINGS = ['Company', 'Role', 'Status', 'Job type', 'Applied', 'Updated'];

/** Reads filters from the URL, ignoring values the server would reject. */
function readFilters(searchParams) {
  const status = searchParams.get('status');
  const jobType = searchParams.get('jobType');
  const sort = searchParams.get('sort');
  return {
    search: searchParams.get('search') ?? '',
    status: STATUSES.includes(status) ? status : '',
    jobType: JOB_TYPES.includes(jobType) ? jobType : '',
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? sort : DEFAULT_SORT,
    page: Math.max(1, parseInt(searchParams.get('page'), 10) || 1),
  };
}

/**
 * Lists applications. The URL query string is the single source of truth for filters, so
 * they survive a refresh and can be shared. Search is debounced; any filter change resets
 * to page 1.
 */
export default function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);

  // The input keeps its own text so typing is instant; the URL follows after the debounce.
  const [searchText, setSearchText] = useState(filters.search);
  const [seenUrlSearch, setSeenUrlSearch] = useState(filters.search);
  const debouncedSearch = useDebounce(searchText, 300);

  // Pull the input in line when the URL changes underneath it (Clear filters, Back button).
  if (filters.search !== seenUrlSearch) {
    setSeenUrlSearch(filters.search);
    setSearchText(filters.search);
  }

  /** Applies changes to the URL. Empty values and defaults are removed to keep URLs short. */
  const updateParams = (changes, { resetPage = true, replace = false } = {}) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (
            value &&
            !(key === 'sort' && value === DEFAULT_SORT) &&
            !(key === 'page' && value === 1)
          ) {
            next.set(key, String(value));
          } else {
            next.delete(key);
          }
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace },
    );
  };

  // Runs only when the debounced text changes. Reading other values here would re-run it
  // after "Clear filters" and put the old search back.
  useEffect(() => {
    setSearchParams(
      (prev) => {
        if ((prev.get('search') ?? '') === debouncedSearch) return prev;
        const next = new URLSearchParams(prev);
        if (debouncedSearch) next.set('search', debouncedSearch);
        else next.delete('search');
        next.delete('page');
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const query = {
    search: filters.search || undefined,
    status: filters.status || undefined,
    jobType: filters.jobType || undefined,
    sort: filters.sort,
    page: filters.page,
    limit: PAGE_SIZE,
  };
  const { items, meta, loading, error, refetch } = useApplications(query);

  const hasFilters = Boolean(
    filters.search || filters.status || filters.jobType || filters.sort !== DEFAULT_SORT,
  );
  const clearFilters = () => {
    setSearchParams({});
    setSearchText('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Applications</h1>
        <Link
          to="/applications/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add application
        </Link>
      </div>

      <FilterBar
        searchText={searchText}
        onSearchChange={setSearchText}
        filters={filters}
        onFilterChange={(key, value) => updateParams({ [key]: value })}
        hasFilters={hasFilters}
        onClear={clearFilters}
      />

      {loading && (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-14" />
          ))}
        </div>
      )}

      {error && <ErrorState message={error} onRetry={refetch} />}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          icon={hasFilters ? SearchX : undefined}
          title={hasFilters ? 'No results for these filters' : 'No applications yet'}
          description={
            hasFilters
              ? 'Try a different search or clear the filters.'
              : 'Add your first application to start tracking.'
          }
          action={
            hasFilters ? (
              <button
                onClick={clearFilters}
                className="text-sm font-medium text-indigo-600 hover:underline"
              >
                Clear filters
              </button>
            ) : (
              <Link
                to="/applications/new"
                className="text-sm font-medium text-indigo-600 hover:underline"
              >
                Add application
              </Link>
            )
          }
        />
      )}

      {!loading && !error && items.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {TABLE_HEADINGS.map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <ApplicationRow key={a._id} application={a} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {items.map((a) => (
              <ApplicationCard key={a._id} application={a} />
            ))}
          </div>
          <Pagination
            meta={meta}
            onPageChange={(page) => updateParams({ page }, { resetPage: false })}
          />
        </>
      )}
    </div>
  );
}
