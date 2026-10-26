import { act, render } from '@testing-library/react-native';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { FeedVideo } from '@/features/for-you/FeedVideo';
import { mockPlayers, resetMockPlayers } from '@/test-support/expo-video-mock';
import type { FeedVideoProps } from '@/types/for-you';

const baseProps = (overrides: Partial<FeedVideoProps> = {}): FeedVideoProps => ({
  source: { hlsUrl: 'https://video.example/master.m3u8', mp4Url: 'https://video.example/ep1.mp4' },
  isActive: true,
  shouldPlay: true,
  muted: false,
  onFirstFrame: jest.fn(),
  onProgress: jest.fn(),
  onPlayingChange: jest.fn(),
  onAutoplayBlocked: jest.fn(),
  onError: jest.fn(),
  ...overrides,
});

describe('FeedVideo (iOS / Android)', () => {
  beforeEach(() => resetMockPlayers());

  it('plays the HLS stream, looping, with sound, and reports progress every quarter second', async () => {
    await render(<FeedVideo {...baseProps()} />);
    const [player] = mockPlayers;

    expect(player.source).toEqual({ uri: 'https://video.example/master.m3u8', contentType: 'hls' });
    expect(player.loop).toBe(true);
    expect(player.muted).toBe(false);
    expect(player.timeUpdateEventInterval).toBe(FOR_YOU_TIMING.progressIntervalSeconds);
    expect(player.play).toHaveBeenCalled();
  });

  it('plays a bundled MP4 when there is no HLS', async () => {
    await render(<FeedVideo {...baseProps({ source: { hlsUrl: null, mp4Url: 7 } })} />);
    expect(mockPlayers[0].source).toBe(7);
  });

  it('pauses, mutes and restarts when the props change', async () => {
    const props = baseProps({ isActive: false, shouldPlay: false });
    const view = await render(<FeedVideo {...props} />);
    const [player] = mockPlayers;
    expect(player.pause).toHaveBeenCalled();
    expect(player.play).not.toHaveBeenCalled();

    player.currentTime = 4;
    await view.rerender(<FeedVideo {...props} isActive shouldPlay muted />);
    expect(player.currentTime).toBe(0);
    expect(player.muted).toBe(true);
    expect(player.play).toHaveBeenCalledTimes(1);
  });

  it('passes player events up', async () => {
    const props = baseProps();
    await render(<FeedVideo {...props} />);
    const [player] = mockPlayers;

    await act(async () => player.emit('timeUpdate', { currentTime: 2.5 }));
    expect(props.onProgress).toHaveBeenCalledWith(0.25);
    await act(async () => player.emit('playingChange', { isPlaying: true }));
    expect(props.onPlayingChange).toHaveBeenCalledWith(true);
    await act(async () => player.emit('statusChange', { status: 'error' }));
    expect(props.onError).toHaveBeenCalled();
  });

  it('reports an error when there is nothing to play', async () => {
    const props = baseProps({ source: { hlsUrl: null, mp4Url: null } });
    await render(<FeedVideo {...props} />);
    expect(mockPlayers[0].source).toBeNull();
    expect(props.onError).toHaveBeenCalled();
  });
});
