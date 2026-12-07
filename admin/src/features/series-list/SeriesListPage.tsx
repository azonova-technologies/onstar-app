import { useState } from 'react';
import { Link } from 'react-router-dom';

import { GRID, SeriesRow } from './SeriesRow';
import { headerCounts, visibleRows, type SeriesFilter } from './series-rules';
import { useSeriesOverview } from './use-series-overview';

const FILTERS: readonly { id: SeriesFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live' },
  { id: 'draft', label: 'Draft' },
  { id: 'attention', label: 'Needs attention' },
];

function NewSeriesButton() {
  return (
    <Link to="/series/new" className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
      + New series
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <h2 className="text-xl font-bold">No series yet</h2>
      <p className="text-neutral-600">Create a series, add a poster and drop in its episodes.</p>
      <NewSeriesButton />
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-24 text-center">
      <h2 className="text-xl font-bold">Couldn’t load series</h2>
      <p className="text-neutral-600">Check your connection.</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover"
      >
        Try again
      </button>
    </div>
  );
}

export function SeriesListPage() {
  const { data, isPending, isError, refetch } = useSeriesOverview();
  const [filter, setFilter] = useState<SeriesFilter>('all');
  const [query, setQuery] = useState('');

  // Loading is a brief blank state (skeletons were cut).
  if (isPending) return <div aria-busy="true" className="min-h-64" />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (data.length === 0) return <EmptyState />;

  const { total, live } = headerCounts(data);
  const rows = visibleRows(data, filter, query);
  const now = new Date();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Series</h1>
          <p className="text-sm text-neutral-600">
            {total} series · {live} live
          </p>
        </div>
        <NewSeriesButton />
      </header>

      <div className="flex items-center gap-4">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title or tag…"
          aria-label="Search by title or tag"
          className="w-96 rounded-lg border-2 border-line px-3 py-2 text-sm placeholder:text-neutral-500"
        />
        <div role="group" aria-label="Filter series" className="flex gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`rounded-full border-2 border-line px-4 py-1 text-sm font-semibold ${
                filter === item.id ? 'bg-accent text-white' : 'bg-surface text-ink hover:bg-neutral-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Series list" className="rounded-xl border-2 border-line">
        <div className={`${GRID} border-b-2 border-line px-4 py-3 text-xs font-semibold tracking-widest text-neutral-600`}>
          <span>SERIES</span>
          <span>STATUS</span>
          <span>EPISODES</span>
          <span>FREE</span>
          <span>FEATURED</span>
          <span>UPDATED</span>
          <span />
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-neutral-600">No series match</p>
        ) : (
          <ul>
            {rows.map((row) => (
              <SeriesRow key={row.id} row={row} now={now} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
