import { fireEvent, render, screen } from '@testing-library/react-native';

import { SeriesCard } from '@/components/SeriesCard';
import { HOME_LAYOUT } from '@/constants/home';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import type { SeriesCardModel } from '@/types/home';

const series = MOCK_HOME_FEED.catalogue[0];
// Poster, rank and progress are decorative (aria-hidden): the link's name carries them.
const HIDDEN = { includeHiddenElements: true };

describe('SeriesCard', () => {
  it('is a link named by title and subtitle, with a placeholder poster', async () => {
    const card: SeriesCardModel = { series, subtitle: 'Romance · 60 eps' };
    await render(<SeriesCard card={card} width={100} onPress={jest.fn()} />);

    expect(screen.getByRole('link', { name: `${series.title}, Romance · 60 eps` })).toBeTruthy();
    // Posters are the app's 3:4 film/book-cover ratio everywhere (HOME_LAYOUT.posterAspectRatio).
    expect(screen.getByTestId('series-poster-placeholder', HIDDEN)).toHaveStyle({ width: 100, height: 100 / HOME_LAYOUT.posterAspectRatio });
    expect(screen.queryByTestId('series-card-progress', HIDDEN)).toBeNull();
  });

  it('speaks the long subtitle when one is given, and draws the short one', async () => {
    const card: SeriesCardModel = { series, subtitle: '60 eps', accessibleSubtitle: '60 episodes' };
    await render(<SeriesCard card={card} width={100} onPress={jest.fn()} />);

    expect(screen.getByRole('link', { name: `${series.title}, 60 episodes` })).toBeTruthy();
    expect(screen.getByText('60 eps', HIDDEN)).toBeTruthy();
  });

  it('announces and draws the trending rank', async () => {
    const card: SeriesCardModel = { series, subtitle: 'Romance · 60 eps', rank: 2 };
    await render(<SeriesCard card={card} width={100} onPress={jest.fn()} />);

    expect(screen.getByRole('link', { name: `${series.title}, Number 2, Romance · 60 eps` })).toBeTruthy();
    expect(screen.getByText('2', HIDDEN)).toBeTruthy();
  });

  it('draws watch progress as a bar', async () => {
    const card: SeriesCardModel = { series, subtitle: 'EP 12 / 60', progress: 0.2 };
    await render(<SeriesCard card={card} width={100} onPress={jest.fn()} />);

    expect(screen.getByTestId('series-card-progress', HIDDEN)).toHaveStyle({ width: '20%' });
  });

  it('reports the series id on press', async () => {
    const onPress = jest.fn();
    await render(<SeriesCard card={{ series, subtitle: 'x' }} width={100} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('link'));

    expect(onPress).toHaveBeenCalledWith(series.id);
  });
});
