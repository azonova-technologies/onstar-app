import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PLAYER_COPY, SERIES_COPY } from '@/constants/series';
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

  it('CC and Auto are drawn but only report "coming soon"', async () => {
    const onComingSoon = jest.fn();
    await render(<SeriesPlayer {...baseProps} onComingSoon={onComingSoon} />);
    await fireEvent.press(button(PLAYER_COPY.captionsLabel));
    await fireEvent.press(button(PLAYER_COPY.qualityLabel));
    expect(onComingSoon.mock.calls).toEqual([[SERIES_COPY.captionsSoon], [SERIES_COPY.qualitySoon]]);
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
