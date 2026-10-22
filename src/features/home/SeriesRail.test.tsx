import { fireEvent, render, screen } from '@testing-library/react-native';

import { HOME_COPY } from '@/constants/home';
import { genreHref } from '@/constants/routes';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { buildFixedRails } from '@/features/home/home-feed';
import { SeriesRail } from '@/features/home/SeriesRail';
import type { HomeRail } from '@/types/home';

const [continueWatching] = buildFixedRails(MOCK_HOME_FEED);

async function renderRail(rail: HomeRail, handlers = { onOpenSeries: jest.fn(), onSeeAll: jest.fn() }) {
  await render(<SeriesRail rail={rail} cardWidth={100} gutter={16} isWide={false} {...handlers} />);
  return handlers;
}

describe('SeriesRail', () => {
  it('renders a level-2 title, See all and one card per item', async () => {
    await renderRail(continueWatching);

    expect(screen.getByRole('heading', { name: continueWatching.title })).toHaveProp('aria-level', 2);
    expect(screen.getByRole('link', { name: HOME_COPY.seeAllLabel(continueWatching.title) })).toBeTruthy();
    // + 1 for See all.
    expect(screen.getAllByRole('link')).toHaveLength(continueWatching.cards.length + 1);
  });

  it('reports See all and card presses', async () => {
    const handlers = await renderRail(continueWatching);

    await fireEvent.press(screen.getByRole('link', { name: HOME_COPY.seeAllLabel(continueWatching.title) }));
    expect(handlers.onSeeAll).toHaveBeenCalledWith(continueWatching);

    await fireEvent.press(screen.getAllByRole('link')[1]);
    expect(handlers.onOpenSeries).toHaveBeenCalledWith(continueWatching.cards[0].series.id);
  });

  it('says so when a rail is empty, without See all', async () => {
    await renderRail({ id: 'comedy', title: 'Comedy', seeAllHref: genreHref('comedy'), cards: [] });

    expect(screen.getByText(HOME_COPY.emptyGenreRail('Comedy'))).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
