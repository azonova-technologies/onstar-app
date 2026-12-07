import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PLAYER_COPY } from '@/constants/series';
import { SeriesPlayer, type SeriesPlayerProps } from '@/features/player/SeriesPlayer';
import { mockEnterFullscreen, mockPlayers, resetMockPlayers } from '@/test-support/expo-video-mock';

const baseProps: SeriesPlayerProps = {
  source: 'http://pc:8090/a.mp4',
  variant: 'full',
  autoPlay: false,
  label: 'Title, episode 1 player',
};

const latest = () => mockPlayers[mockPlayers.length - 1];
const button = (name: string) => screen.getByRole('button', { name });

describe('SeriesPlayer (3.1-G, H)', () => {
  beforeEach(() => {
    resetMockPlayers();
    mockEnterFullscreen.mockClear();
  });

  it('plays and pauses from the button, and names the region', async () => {
    await render(<SeriesPlayer {...baseProps} />);
    expect(screen.getByLabelText(baseProps.label)).toHaveProp('role', 'group');
    const player = latest();
    expect(player.source).toBe(baseProps.source);
    expect(player.play).not.toHaveBeenCalled();

    await fireEvent.press(button(PLAYER_COPY.play));
    expect(player.play).toHaveBeenCalled();
    await fireEvent.press(button(PLAYER_COPY.pause));
    expect(player.pause).toHaveBeenCalled();
  });

  it('autoplays when asked and holds while suspended', async () => {
    const view = await render(<SeriesPlayer {...baseProps} autoPlay suspended />);
    const player = latest();
    expect(player.play).not.toHaveBeenCalled();
    await view.rerender(<SeriesPlayer {...baseProps} autoPlay suspended={false} />);
    expect(player.play).toHaveBeenCalled();
  });

  it('cycles the speed 1.0× → 1.25× → 1.5× → 2× → 0.75×', async () => {
    await render(<SeriesPlayer {...baseProps} />);
    const player = latest();
    const seen: number[] = [];
    for (let step = 0; step < 5; step += 1) {
      await fireEvent.press(screen.getByTestId('player-speed'));
      seen.push(player.playbackRate);
    }
    expect(seen).toEqual([1.25, 1.5, 2, 0.75, 1]);
    expect(screen.getByTestId('player-speed')).toHaveTextContent('1.0×');
  });

  it('keeps the speed on the next episode', async () => {
    const view = await render(<SeriesPlayer {...baseProps} />);
    await fireEvent.press(screen.getByTestId('player-speed'));
    await view.rerender(<SeriesPlayer {...baseProps} source="http://pc:8090/b.mp4" />);
    expect(latest().source).toBe('http://pc:8090/b.mp4');
    expect(latest().playbackRate).toBe(1.25);
  });

  it('shows elapsed / total time and seeks from the scrubber', async () => {
    await render(<SeriesPlayer {...baseProps} />);
    const player = latest();
    player.duration = 120;
    await act(async () => player.emit('timeUpdate', { currentTime: 42 }));
    expect(screen.getByTestId('player-time')).toHaveTextContent('0:42 / 2:00');

    const scrubber = screen.getByTestId('player-scrubber');
    expect(scrubber).toHaveProp('aria-valuenow', 42);
    await fireEvent(scrubber, 'layout', { nativeEvent: { layout: { width: 200, height: 24, x: 0, y: 0 } } });
    await fireEvent(scrubber, 'responderGrant', { nativeEvent: { locationX: 50 } });
    expect(player.currentTime).toBe(30);
    await fireEvent(scrubber, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(player.currentTime).toBe(35);
  });

  it('goes full screen', async () => {
    await render(<SeriesPlayer {...baseProps} />);
    await fireEvent.press(button(PLAYER_COPY.fullscreen));
    expect(mockEnterFullscreen).toHaveBeenCalled();
  });

  it('has no captions or quality buttons (R19)', async () => {
    await render(<SeriesPlayer {...baseProps} />);
    expect(screen.queryByRole('button', { name: PLAYER_COPY.captionsLabel })).toBeNull();
    expect(screen.queryByTestId('player-quality')).toBeNull();
  });

  it('keeps playing when the caller moves on after the end, stops otherwise', async () => {
    const onEnded = jest.fn(() => false);
    await render(<SeriesPlayer {...baseProps} autoPlay onEnded={onEnded} />);
    await act(async () => latest().emit('playToEnd'));
    expect(onEnded).toHaveBeenCalled();
    expect(button(PLAYER_COPY.play)).toBeTruthy();

    resetMockPlayers();
    const keepGoing = jest.fn(() => true);
    await render(<SeriesPlayer {...baseProps} autoPlay onEnded={keepGoing} />);
    await act(async () => latest().emit('playToEnd'));
    expect(screen.getAllByRole('button', { name: PLAYER_COPY.pause }).length).toBeGreaterThan(0);
  });

  it('shows "Couldn’t play this episode" and retries with a fresh player', async () => {
    const onError = jest.fn();
    await render(<SeriesPlayer {...baseProps} onError={onError} />);
    await act(async () => latest().emit('statusChange', { status: 'error' }));
    expect(screen.getByRole('alert')).toHaveTextContent(PLAYER_COPY.cantPlay);
    expect(onError).toHaveBeenCalled();
    // Development builds say how to start the temporary local video server.
    expect(screen.getByText(/npm run videos/)).toBeTruthy();

    const before = mockPlayers.length;
    await fireEvent.press(button(PLAYER_COPY.retry));
    expect(mockPlayers.length).toBe(before + 1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(latest().play).toHaveBeenCalled();
  });

  it('minimal variant: play / pause and progress only', async () => {
    await render(<SeriesPlayer {...baseProps} variant="minimal" />);
    expect(button(PLAYER_COPY.play)).toBeTruthy();
    expect(screen.getByTestId('player-scrubber')).toBeTruthy();
    expect(screen.queryByTestId('player-speed')).toBeNull();
    expect(screen.queryByTestId('player-fullscreen')).toBeNull();
  });

  it('background variant: muted loop, no controls, hidden from screen readers', async () => {
    await render(<SeriesPlayer {...baseProps} variant="background" autoPlay testID="cover" />);
    const player = latest();
    expect(player.muted).toBe(true);
    expect(player.loop).toBe(true);
    expect(player.play).toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('cover', { includeHiddenElements: true })).toHaveProp('aria-hidden', true);
  });

  it('reports a missing source as an error', async () => {
    const onError = jest.fn();
    await render(<SeriesPlayer {...baseProps} source={null} onError={onError} />);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(PLAYER_COPY.cantPlay);
  });
});

describe('SeriesPlayer — stage variant and progress hooks (3.2)', () => {
  const stage: SeriesPlayerProps = { ...baseProps, variant: 'stage', autoPlay: true };

  beforeEach(() => resetMockPlayers());

  it('shows the centre ▶ only while paused, and only the scrubber at the bottom (R17, R18)', async () => {
    await render(<SeriesPlayer {...stage} />);
    expect(screen.queryByTestId('player-centre-play')).toBeNull();
    await fireEvent.press(screen.getByTestId('player-tap-surface'));
    await fireEvent.press(screen.getByTestId('player-centre-play'));
    expect(screen.queryByTestId('player-centre-play')).toBeNull();
    await fireEvent.press(screen.getByTestId('player-tap-surface'));
    expect(screen.getByTestId('player-centre-play')).toBeTruthy();
    expect(screen.getByTestId('player-scrubber')).toBeTruthy();
    expect(screen.queryByTestId('player-play-pause')).toBeNull();
    expect(screen.queryByTestId('player-speed')).toBeNull();
    expect(screen.queryByTestId('player-fullscreen')).toBeNull();
  });

  it('a preloaded (inactive) player stays paused with no controls, then plays from its start when active', async () => {
    const onPlayingChange = jest.fn();
    const view = await render(<SeriesPlayer {...stage} isActive={false} onPlayingChange={onPlayingChange} />);
    const player = latest();
    expect(player.play).not.toHaveBeenCalled();
    expect(screen.queryByTestId('player-scrubber')).toBeNull();
    player.currentTime = 7;

    await view.rerender(<SeriesPlayer {...stage} isActive onPlayingChange={onPlayingChange} />);
    expect(player.play).toHaveBeenCalled();
    expect(player.currentTime).toBe(0);
    expect(onPlayingChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByTestId('player-scrubber')).toBeTruthy();
  });

  it('resumes at startAt once ready, clamped by the real length; no progress reported before that', async () => {
    const onProgress = jest.fn();
    await render(<SeriesPlayer {...stage} startAt={42} onProgress={onProgress} />);
    const player = latest();
    expect(player.seeks).toEqual([42]);
    await act(async () => player.emit('timeUpdate', { currentTime: 0 }));
    expect(onProgress).not.toHaveBeenCalled();

    player.duration = 13.5;
    await act(async () => player.emit('statusChange', { status: 'readyToPlay' }));
    // 0:42 is past the end of a 13.5 s clip: start over (3.2-E).
    expect(player.seeks.at(-1)).toBe(0);
    await act(async () => player.emit('timeUpdate', { currentTime: 1 }));
    expect(onProgress).toHaveBeenLastCalledWith(1, 13.5);
  });

  it('a new mediaKey gets a fresh player even when the clip is the same', async () => {
    const view = await render(<SeriesPlayer {...stage} mediaKey="s:1" />);
    await view.rerender(<SeriesPlayer {...stage} mediaKey="s:3" />);
    expect(mockPlayers).toHaveLength(2);
  });

  it('reports a finished seek (scrubber release, ← / → steps) and the end', async () => {
    const onSeeked = jest.fn();
    const onProgress = jest.fn();
    await render(<SeriesPlayer {...stage} onSeeked={onSeeked} onProgress={onProgress} />);
    const scrubber = screen.getByTestId('player-scrubber');
    await fireEvent(scrubber, 'responderRelease');
    await fireEvent(scrubber, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onSeeked).toHaveBeenCalledTimes(2);
    // The scrubber keeps a drag: the pager can't turn it into a swipe.
    expect(scrubber.props.onResponderTerminationRequest()).toBe(false);

    const player = latest();
    player.duration = 60;
    await act(async () => player.emit('playToEnd'));
    expect(onProgress).toHaveBeenLastCalledWith(60, 60);
  });

  it('a controlled speed carries across players', async () => {
    const onSpeedChange = jest.fn();
    await render(<SeriesPlayer {...baseProps} speed={1.5} onSpeedChange={onSpeedChange} />);
    expect(latest().playbackRate).toBe(1.5);
    await fireEvent.press(screen.getByTestId('player-speed'));
    expect(onSpeedChange).toHaveBeenCalledWith(2);
  });
});

describe('SeriesPlayer — Up next cover (3.5)', () => {
  beforeEach(() => resetMockPlayers());

  it('a cover replaces the controls and the centre ▶; the region stays', async () => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    await render(<SeriesPlayer {...baseProps} variant="stage" cover={<Text>Up next</Text>} />);
    expect(screen.getByTestId('player-cover')).toHaveTextContent('Up next');
    expect(screen.queryByTestId('player-scrubber')).toBeNull();
    expect(screen.queryByTestId('player-play-pause')).toBeNull();
    expect(screen.queryByTestId('player-centre-play')).toBeNull();
    // The region, and on iOS / Android the stage element with its Next / Previous actions, stay.
    expect(screen.getAllByLabelText(baseProps.label).length).toBeGreaterThan(0);
  });

  it('playRequest with fromStart: seeks the same player back to 0 and plays (Watch again)', async () => {
    const view = await render(<SeriesPlayer {...baseProps} />);
    const player = latest();
    await act(() => void player.emit('playToEnd'));
    await view.rerender(<SeriesPlayer {...baseProps} playRequest={{ id: 1, fromStart: true }} />);
    expect(latest()).toBe(player);
    expect(player.seeks.at(-1)).toBe(0);
    expect(player.play).toHaveBeenCalled();
  });

  it('playRequest on a new episode: plays it from its own start (desktop after Up next)', async () => {
    const view = await render(<SeriesPlayer {...baseProps} />);
    await view.rerender(
      <SeriesPlayer {...baseProps} source="http://pc:8090/b.mp4" mediaKey="s:2" playRequest={{ id: 1, fromStart: false }} />,
    );
    const next = latest();
    expect(next.source).toBe('http://pc:8090/b.mp4');
    expect(next.play).toHaveBeenCalled();
    expect(next.seeks).not.toContain(0);
  });
});
