import { fireEvent, render, screen } from '@testing-library/react-native';

import { SERIES_COPY } from '@/constants/series';
import { RelatedSeries, relatedCard } from '@/features/series/RelatedSeries';
import { makeSeries } from '@/test-utils/series';

const romance = makeSeries({ id: 'r', title: 'Roses', genre: 'romance', releasedEpisodeCount: 24 });
const single = makeSeries({ id: 's', title: 'Solo', genre: 'thriller', releasedEpisodeCount: 1 });

describe('relatedCard', () => {
  it('subtitle and spoken subtitle: genre and released episodes, singular for one', () => {
    expect(relatedCard(romance)).toMatchObject({ series: romance, subtitle: 'Romance · 24 eps', accessibleSubtitle: 'Romance, 24 episodes' });
    expect(relatedCard(single)).toMatchObject({ subtitle: 'Thriller · 1 ep', accessibleSubtitle: 'Thriller, 1 episode' });
  });
});

describe('RelatedSeries', () => {
  const renderRelated = async (props: Partial<React.ComponentProps<typeof RelatedSeries>> = {}) => {
    const onOpenSeries = jest.fn();
    const view = await render(
      <RelatedSeries series={[romance, single]} isWide={false} cardWidth={110} gutter={16} onOpenSeries={onOpenSeries} {...props} />,
    );
    return { onOpenSeries, view };
  };

  it('renders nothing for an empty list (no empty heading)', async () => {
    await renderRelated({ series: [] });
    expect(screen.queryByTestId('related-series')).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('phone: a "You may also like" level-2 heading over a rail of links, with the page gutter', async () => {
    await renderRelated();
    const heading = screen.getByRole('heading', { name: SERIES_COPY.relatedPhone });
    expect(heading).toHaveProp('aria-level', 2);
    expect(screen.getAllByRole('link').map((link) => link.props.accessibilityLabel)).toEqual([
      'Roses, Romance, 24 episodes',
      'Solo, Thriller, 1 episode',
    ]);
  });

  it('desktop: "More like this"', async () => {
    await renderRelated({ isWide: true });
    expect(screen.getByRole('heading', { name: SERIES_COPY.relatedDesktop })).toBeTruthy();
    expect(screen.queryByText(SERIES_COPY.relatedPhone)).toBeNull();
  });

  it('opening a poster asks to open that series', async () => {
    const { onOpenSeries } = await renderRelated();
    await fireEvent.press(screen.getByRole('link', { name: 'Solo, Thriller, 1 episode' }));
    expect(onOpenSeries).toHaveBeenCalledTimes(1);
    expect(onOpenSeries).toHaveBeenCalledWith('s');
  });
});
