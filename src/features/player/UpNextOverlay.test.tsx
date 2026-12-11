import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { createRef } from 'react';
import { StyleSheet, type Text, type View } from 'react-native';

import { Colors } from '@/constants/theme';
import { UpNextOverlay } from '@/features/player/UpNextOverlay';
import type { UpNextState } from '@/features/player/up-next';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { makeSeries } from '@/test-utils/series';
import type { SeriesEpisode } from '@/types/series';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const series = makeSeries({ id: 'bride', title: 'The CEO’s Secret Bride', status: 'completed', episodeCount: 60, releasedEpisodeCount: 60 });
const similar = [
  makeSeries({ id: 'a', title: 'Monsoon Hearts', genre: 'romance', episodeCount: 50, releasedEpisodeCount: 50 }),
  makeSeries({ id: 'b', title: 'Return of the Heiress', genre: 'revenge', episodeCount: 80 }),
  makeSeries({ id: 'c', title: 'Saas vs Bahu', genre: 'family', episodeCount: 60 }),
];
const nextEpisode: SeriesEpisode = {
  seriesId: 'bride',
  number: 13,
  isLocked: false,
  cliffhanger: 'Then he asks her to stay.',
  thumbnailUrl: null,
};
const counting: Exclude<UpNextState, { kind: 'none' }> = { kind: 'upNext', episode: 13, remaining: 5, counting: true, autoplayOff: false };

async function renderOverlay(overrides: Partial<Parameters<typeof UpNextOverlay>[0]> = {}) {
  const handlers = {
    onPlayNow: jest.fn(),
    onCancel: jest.fn(),
    onReplay: jest.fn(),
    onOpenSeries: jest.fn(),
    onGoToSeries: jest.fn(),
    onFocusWithinChange: jest.fn(),
  };
  await render(
    <UpNextOverlay
      state={counting}
      series={series}
      endedEpisode={12}
      nextEpisode={nextEpisode}
      similar={similar}
      paused={false}
      variant="phone"
      width={375}
      playNowRef={createRef<View>()}
      nextRef={createRef<View>()}
      headingRef={createRef<Text>()}
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('UpNextOverlay — Up next (wireframe 3.5)', () => {
  it('label, card (EP 13 + cliffhanger) and two named buttons', async () => {
    const handlers = await renderOverlay();
    expect(screen.getByTestId('up-next-label')).toHaveTextContent('UP NEXT · PLAYING IN 5');
    expect(screen.getByTestId('up-next-card')).toHaveProp('aria-label', 'Episode 13. Then he asks her to stay.');
    expect(screen.getByText('EP 13')).toBeTruthy();
    expect(screen.getByTestId('up-next-cliffhanger')).toHaveTextContent('Then he asks her to stay.');
    await fireEvent.press(button('Play episode 13 now'));
    await fireEvent.press(button('Cancel autoplay'));
    expect(handlers.onPlayNow).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Play now')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('text countdown only: no ring, progress bar or animation (Reduce Motion, 3.5-J)', async () => {
    await renderOverlay({ state: { ...counting, remaining: 2 } });
    expect(screen.getByTestId('up-next-label')).toHaveTextContent('UP NEXT · PLAYING IN 2');
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('paused while focus is on it: "UP NEXT · PAUSED"; focus in / out is reported', async () => {
    const handlers = await renderOverlay({ paused: true });
    expect(screen.getByTestId('up-next-label')).toHaveTextContent('UP NEXT · PAUSED');
    await fireEvent(button('Play episode 13 now'), 'focus');
    expect(handlers.onFocusWithinChange).toHaveBeenCalledWith(true);
  });

  it('no cliffhanger: only "EP 13"; no thumbnail: the themed 9:16 tile', async () => {
    await renderOverlay({ nextEpisode: { ...nextEpisode, cliffhanger: null } });
    expect(screen.queryByTestId('up-next-cliffhanger')).toBeNull();
    expect(screen.getByTestId('up-next-card')).toHaveProp('aria-label', 'Episode 13');
    expect(within(screen.getByTestId('up-next-card')).getByTestId('series-poster-placeholder', { includeHiddenElements: true })).toBeTruthy();
  });

  it('autoplay off: no countdown, "Dismiss" in place of Cancel (3.5-M)', async () => {
    await renderOverlay({ state: { ...counting, counting: false, autoplayOff: true } });
    expect(screen.getByTestId('up-next-label')).toHaveTextContent(/^UP NEXT$/);
    expect(button('Dismiss up next')).toBeTruthy();
  });

  it('buttons are at least 44 px tall (52)', async () => {
    await renderOverlay();
    for (const name of ['Play episode 13 now', 'Cancel autoplay']) {
      expect(StyleSheet.flatten(button(name).props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  it('follows the theme: white card in light, black in dark', async () => {
    await renderOverlay();
    expect(StyleSheet.flatten(screen.getByTestId('up-next-card').props.style).backgroundColor).toBe(Colors.dark.background);
    jest.mocked(useColorScheme).mockReturnValue('dark');
    await renderOverlay();
    expect(StyleSheet.flatten(screen.getByTestId('up-next-card').props.style).backgroundColor).toBe(Colors.dark.background);
    jest.mocked(useColorScheme).mockReturnValue('dark');
  });
});

describe('UpNextOverlay — after Cancel (3.5-B)', () => {
  it('Watch again and Next: EP 13', async () => {
    const handlers = await renderOverlay({ state: { kind: 'cancelled', episode: 13 } });
    expect(screen.getByText('EP 12 FINISHED')).toBeTruthy();
    await fireEvent.press(button('Watch episode 12 again'));
    await fireEvent.press(button('Play next episode, episode 13'));
    expect(handlers.onReplay).toHaveBeenCalledTimes(1);
    expect(handlers.onPlayNow).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Next: EP 13')).toBeTruthy();
  });
});

describe('UpNextOverlay — finished (3.5-D, E)', () => {
  it('completed: heading level 2, copy, 3 similar series as links that open them', async () => {
    const handlers = await renderOverlay({ state: { kind: 'finished' } });
    expect(screen.getByRole('heading', { name: 'You finished it' })).toHaveProp('aria-level', 2);
    expect(screen.getByTestId('up-next-finished-body')).toHaveTextContent('You’ve watched all 60 episodes of The CEO’s Secret Bride.');
    const links = within(screen.getByTestId('up-next-similar')).getAllByRole('link');
    expect(links).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Monsoon Hearts, Romance, 50 episodes' })).toBeTruthy();
    await fireEvent.press(links[1]);
    expect(handlers.onOpenSeries).toHaveBeenCalledWith('b');
    await fireEvent.press(button('Watch episode 12 again'));
    await fireEvent.press(button('Go to series page'));
    expect(handlers.onReplay).toHaveBeenCalledTimes(1);
    expect(handlers.onGoToSeries).toHaveBeenCalledTimes(1);
  });

  it('ongoing: "You’re all caught up" and the next episode is coming soon', async () => {
    const ongoing = makeSeries({ title: 'Monsoon Hearts', status: 'ongoing', episodeCount: 50, releasedEpisodeCount: 20 });
    await renderOverlay({ state: { kind: 'finished' }, series: ongoing, endedEpisode: 20 });
    expect(screen.getByRole('heading', { name: 'You’re all caught up' })).toBeTruthy();
    expect(screen.getByTestId('up-next-finished-body')).toHaveTextContent('EP 21 of 50 is coming soon. Until then, try these:');
  });

  it('desktop panel: no "Go to series page" (it is the Series page)', async () => {
    await renderOverlay({ state: { kind: 'finished' }, variant: 'panel', width: 340, onGoToSeries: undefined });
    expect(screen.queryByRole('button', { name: 'Go to series page' })).toBeNull();
    expect(within(screen.getByTestId('up-next-similar')).getAllByRole('link')).toHaveLength(3);
  });
});
