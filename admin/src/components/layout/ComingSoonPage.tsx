import { Link, useParams } from 'react-router-dom';

import { findSoonSection } from './soon-sections';

export function ComingSoonPage() {
  const { section } = useParams();
  const info = findSoonSection(section);

  return (
    <div className="flex max-w-xl flex-col gap-3 pt-16">
      <p className="text-xs font-semibold tracking-widest text-neutral-500">{info?.eyebrow ?? 'ADMIN'}</p>
      <h1 className="text-3xl font-extrabold">Coming soon</h1>
      <p className="text-neutral-700">{info?.blurb ?? 'This section isn’t part of this demo build.'}</p>
      <div className="pt-3">
        <Link to="/" className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
          Back to Series
        </Link>
      </div>
    </div>
  );
}
