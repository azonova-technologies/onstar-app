import { Link, useParams } from 'react-router-dom';

/** Stands in for both `/series/:id` and `/series/new` until the series editor is built. */
export function SeriesPlaceholder() {
  const { id } = useParams();
  const isNew = id === undefined;

  return (
    <div className="flex max-w-xl flex-col gap-3 pt-16">
      <p className="text-xs font-semibold tracking-widest text-neutral-500">{isNew ? 'NEW SERIES' : `SERIES · ${id}`}</p>
      <h1 className="text-3xl font-extrabold">Built in the next feature</h1>
      <p className="text-neutral-700">The series editor isn’t part of this feature yet.</p>
      <div className="pt-3">
        <Link to="/" className="inline-block rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800">
          ← Back to Series
        </Link>
      </div>
    </div>
  );
}
