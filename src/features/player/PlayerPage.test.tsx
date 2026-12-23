import { fireEvent, isHiddenFromAccessibility, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { Text, View } from 'react-native';

import { PHONE_PLAYER_COPY } from '@/constants/player';
import { PLAYER_COPY, SERIES_COPY } from '@/constants/series';
import { PlayerPage, type PlayerPageProps } from '@/features/player/PlayerPage';
import { makeSeries } from '@/test-utils/series';

/** The page decides what to give the player and the rail; their own behaviour is tested elsewhere. */
const mockPlayerProps = jest.fn();
jest.mock('@/features/player/SeriesPlayer', () => {
  const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SeriesPlayer: (props: Record<string, unknown>) => {
      mockPlayerProps(props);
      return (
        <MockView testID={(props.testID as string | undefined) ?? 'series-player'}>{props.overlay as never}</MockView>
      );
    },
  };
});
jest.mock('@/features/for-you/ActionRail', () => {
  const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ActionRail: (props: { onEpisodes: () => void; onShare: () => void }) => (
      <MockView testID="action-rail" {...({ onEpisodes: props.onEpisodes, onShare: props.onShare } as object)} />
    ),
  };
});

const series = makeSeries({ id: 's', title: 'Monsoon Hearts' });

const makeProps = (overrides: Partial<PlayerPageProps> = {}): PlayerPageProps => ({
  series,
  episode: 3,
  isLocked: false,
  width: 375,
  height: 700,
  isActive: true,
  hasPlayer: true,
  suspended: false,
  source: 'https://cdn.test/s/3.m3u8',
  startAt: 42,
  speed: 1,
  keyboardEnabled: true,
  onSpeedChange: jest.fn(),
  onProgress: jest.fn(),
  onPlayingChange: jest.fn(),
  onSeeked: jest.fn(),
  onEnded: jest.fn(() => true),
  onComingSoon: jest.fn(),
  onLike: jest.fn(),
  onEpisodes: jest.fn(),
  episodesButtonRef: createRef<View>(),
  onShare: jest.fn(),
  onNext: jest.fn(),
  onPrevious: jest.fn(),
  onUnlock: jest.fn(),
  ...overrides,
});

const lastPlayerProps = () => mockPlayerProps.mock.calls.at(-1)?.[0] as Record<string, any>;

describe('PlayerPage', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('an open episode', () => {
    it('plays: source, start second, episode label, preload key and the viewer’s speed', async () => {
      await render(<PlayerPage {...makeProps({ speed: 1.5 })} />);
      const player = lastPlayerProps();
      expect(player).toMatchObject({
        variant: 'stage',
        source: 'https://cdn.test/s/3.m3u8',
        startAt: 42,
        speed: 1.5,
        mediaKey: 's:3',
        label: PLAYER_COPY.region('Monsoon Hearts', 3),
        autoPlay: true,
        isActive: true,
        suspended: false,
      });
    });

    it('the active page is the one tests and keyboard reach: testID, progress and play-state reports', async () => {
      const props = makeProps();
      await render(<PlayerPage {...props} />);
      expect(screen.getByTestId('player-video')).toBeTruthy();
      const player = lastPlayerProps();
      expect(player.onProgress).toBe(props.onProgress);
      expect(player.onPlayingChange).toBe(props.onPlayingChange);
    });

    it('a preloaded neighbour is paused-ready but silent: no progress or play-state reports, no rail', async () => {
      await render(<PlayerPage {...makeProps({ isActive: false })} />);
      const player = lastPlayerProps();
      expect(player.isActive).toBe(false);
      expect(player.onProgress).toBeUndefined();
      expect(player.onPlayingChange).toBeUndefined();
      expect(screen.queryByTestId('player-video', { includeHiddenElements: true })).toBeNull();
      expect(screen.queryByTestId('action-rail', { includeHiddenElements: true })).toBeNull();
    });

    it('the active page has the action rail over the video', async () => {
      await render(<PlayerPage {...makeProps()} />);
      expect(screen.getByTestId('action-rail')).toBeTruthy();
    });

    it('wires next / previous to both the stage actions and the keyboard', async () => {
      const props = makeProps();
      await render(<PlayerPage {...props} />);
      const player = lastPlayerProps();
      expect(player.episodeActions).toEqual({ onNext: props.onNext, onPrevious: props.onPrevious });
      expect(player.keyboard).toEqual({ enabled: true, onNextEpisode: props.onNext, onPreviousEpisode: props.onPrevious });
    });

    it('keyboard shortcuts follow the screen (off while a sheet is up)', async () => {
      await render(<PlayerPage {...makeProps({ keyboardEnabled: false })} />);
      expect(lastPlayerProps().keyboard.enabled).toBe(false);
    });

    it('a double tap likes; a suspended screen suspends the player', async () => {
      const props = makeProps({ suspended: true });
      await render(<PlayerPage {...props} />);
      expect(lastPlayerProps().onDoubleTap).toBe(props.onLike);
      expect(lastPlayerProps().suspended).toBe(true);
    });

    it('passes the Up next cover, replay and the play request through', async () => {
      const onReplay = jest.fn();
      const playRequest = { id: 2, fromStart: true };
      await render(<PlayerPage {...makeProps({ onReplay, playRequest, cover: <Text>Up next</Text> })} />);
      const player = lastPlayerProps();
      expect(player.onReplay).toBe(onReplay);
      expect(player.playRequest).toBe(playRequest);
      expect(player.cover).toBeTruthy();
    });
  });

  describe('off-screen pages', () => {
    it('are hidden from screen readers; the active one is not', async () => {
      await render(<PlayerPage {...makeProps({ isActive: false, episode: 4 })} />);
      expect(isHiddenFromAccessibility(screen.getByTestId('player-page-4', { includeHiddenElements: true }))).toBe(true);
    });

    it('the active page is readable', async () => {
      await render(<PlayerPage {...makeProps()} />);
      expect(isHiddenFromAccessibility(screen.getByTestId('player-page-3'))).toBe(false);
    });

    it('a page outside the player window is a dark tile with no player', async () => {
      await render(<PlayerPage {...makeProps({ hasPlayer: false, isActive: false })} />);
      expect(mockPlayerProps).not.toHaveBeenCalled();
      expect(screen.queryByTestId('locked-page-3', { includeHiddenElements: true })).toBeNull();
    });

    it('fills the pager page', async () => {
      await render(<PlayerPage {...makeProps({ width: 320, height: 640 })} />);
      expect(screen.getByTestId('player-page-3')).toHaveStyle({ width: 320, height: 640 });
    });
  });

  describe('a locked episode (3.2 §1.1)', () => {
    it('never plays, even with a player slot', async () => {
      await render(<PlayerPage {...makeProps({ isLocked: true })} />);
      expect(mockPlayerProps).not.toHaveBeenCalled();
      expect(screen.getByTestId('locked-page-3')).toBeTruthy();
    });

    it('the active one is a heading "EP 3 is locked" with the explanation and an Unlock button for that episode', async () => {
      const props = makeProps({ isLocked: true });
      await render(<PlayerPage {...props} />);
      expect(screen.getByRole('heading', { name: SERIES_COPY.lockedTitle(3) })).toHaveProp('aria-level', 2);
      expect(screen.getByText(PHONE_PLAYER_COPY.lockedTileBody)).toBeTruthy();
      const unlock = screen.getByRole('button', { name: PHONE_PLAYER_COPY.unlockButtonLabel(3) });
      expect(unlock).toBe(screen.getByTestId('locked-page-unlock'));
      await fireEvent.press(unlock);
      expect(props.onUnlock).toHaveBeenCalledTimes(1);
    });

    it('a locked neighbour has no heading role and no button to reach', async () => {
      await render(<PlayerPage {...makeProps({ isLocked: true, isActive: false })} />);
      expect(screen.queryByTestId('locked-page-unlock', { includeHiddenElements: true })).toBeNull();
      expect(screen.queryByRole('heading', { includeHiddenElements: true })).toBeNull();
      expect(isHiddenFromAccessibility(screen.getByTestId('player-page-3', { includeHiddenElements: true }))).toBe(true);
    });
  });
});
