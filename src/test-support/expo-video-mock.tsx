import { useImperativeHandle, useState, type Ref } from 'react';
import { View } from 'react-native';

type Listener = (payload: unknown) => void;

/** Stand-in for expo-video's native player: records calls and lets tests emit events. */
export class MockVideoPlayer {
  source: unknown;
  loop = false;
  muted = false;
  duration = 10;
  /** Every value written to `currentTime` (seeks, resume points), in order (3.2). */
  seeks: number[] = [];
  private time = 0;
  timeUpdateEventInterval = 0;
  playbackRate = 1;
  play = jest.fn();
  pause = jest.fn();
  release = jest.fn();
  private listeners = new Map<string, Set<Listener>>();

  constructor(source: unknown) {
    this.source = source;
  }

  get currentTime() {
    return this.time;
  }

  /** Writing seeks, as expo-video does. */
  set currentTime(value: number) {
    this.time = value;
    this.seeks.push(value);
  }

  addListener(eventName: string, listener: Listener) {
    const set = this.listeners.get(eventName) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(eventName, set);
    return { remove: () => set.delete(listener) };
  }

  emit(eventName: string, payload?: unknown) {
    this.listeners.get(eventName)?.forEach((listener) => listener(payload));
  }
}

/** Every player created since the last `resetMockPlayers()`, in creation order. */
export const mockPlayers: MockVideoPlayer[] = [];

export function resetMockPlayers() {
  mockPlayers.length = 0;
}

export function useVideoPlayer(source: unknown, setup?: (player: MockVideoPlayer) => void) {
  const [player] = useState(() => {
    const created = new MockVideoPlayer(source);
    setup?.(created);
    mockPlayers.push(created);
    return created;
  });
  return player;
}

type VideoViewProps = {
  player: MockVideoPlayer;
  onFirstFrameRender?: () => void;
  ref?: Ref<{ enterFullscreen: () => Promise<void> }>;
};

/** Every `enterFullscreen()` call on a mounted `VideoView` (3.1 full-screen button). */
export const mockEnterFullscreen = jest.fn(() => Promise.resolve());

/** Renders a plain View that carries its player, so tests can find the player of a given card. */
export function VideoView({ player, ref }: VideoViewProps) {
  useImperativeHandle(ref, () => ({ enterFullscreen: mockEnterFullscreen }), []);
  return <View testID="mock-video-view" {...({ player } as object)} />;
}

/** The player behind a rendered `VideoView` (from `getByTestId('mock-video-view')`). */
export function playerOf(view: { props: Record<string, unknown> }): MockVideoPlayer {
  return view.props.player as MockVideoPlayer;
}
