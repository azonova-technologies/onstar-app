import { Link } from 'react-router-dom';

import {
  episodeWarnings,
  episodesMainLine,
  formatUpdated,
  freeLabel,
  heroLabel,
  seriesSubLine,
  type SeriesStatus,
} from '../../lib/format';
import type { OverviewRow } from './series-rules';

const STATUS_LABEL: Record<SeriesStatus, string> = { live: 'Live', draft: 'Draft', unpublished: 'Unpublished' };

const STATUS_STYLE: Record<SeriesStatus, string> = {
  live: 'bg-black text-white border-black',
  draft: 'bg-white text-black border-black border-dashed',
  unpublished: 'bg-neutral-200 text-neutral-700 border-neutral-400',
};

export const GRID = 'grid grid-cols-[2.2fr_1fr_2fr_0.8fr_0.8fr_1fr_0.8fr] items-center gap-4';

export function SeriesRow({ row, now }: { row: OverviewRow; now: Date }) {
  const hero = heroLabel(row.hero_position);
  const warnings = episodeWarnings(row);

  return (
    <li className={`${GRID} border-b border-neutral-300 px-4 py-4`}>
      <div className="min-w-0">
        <p className="truncate font-bold">{row.title}</p>
        <p className="truncate text-sm text-neutral-600">{seriesSubLine(row.genre, row.language, row.run_status)}</p>
      </div>
      <div>
        <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${STATUS_STYLE[row.status]}`}>
          {STATUS_LABEL[row.status]}
        </span>
      </div>
      <div>
        <p className="text-sm font-medium">{episodesMainLine(row)}</p>
        {warnings.map((warning) => (
          <p
            key={warning.text}
            className={`text-xs font-semibold ${warning.tone === 'red' ? 'text-red-700' : 'text-amber-700'}`}
          >
            {warning.text}
          </p>
        ))}
      </div>
      <div className="text-sm">{freeLabel(row.free_episode_count)}</div>
      <div
        className={`text-sm ${hero.filled ? 'font-semibold' : 'text-neutral-500'}`}
        aria-label={hero.filled ? `Featured position ${row.hero_position}` : 'Not featured'}
      >
        {hero.text}
      </div>
      <div className="text-sm text-neutral-700">{formatUpdated(row.updated_at, now)}</div>
      <div className="text-right">
        <Link
          to={`/series/${row.id}`}
          aria-label={`Open ${row.title}`}
          className="inline-block rounded-lg border-2 border-black px-3 py-1 text-sm font-semibold hover:bg-neutral-100"
        >
          Open
        </Link>
      </div>
    </li>
  );
}
