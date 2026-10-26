import { PLAYBACK_SPEEDS } from '@/constants/series';
import type { PlaybackSpeed, PlayerFocus, PlayerKeyAction } from '@/types/series';

/** 1.0× → 1.25× → 1.5× → 2× → 0.75× → 1.0× (3.1-H). An unknown speed starts the cycle over. */
export function nextSpeed(current: number): PlaybackSpeed {
  const index = PLAYBACK_SPEEDS.indexOf(current as PlaybackSpeed);
  return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length];
}

/** 42 → "0:42", 118 → "1:58", 3725 → "1:02:05". Unknown / negative → "0:00". */
export function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`;
}

/** Where a seek of `delta` seconds lands, kept inside the video. */
export function clampSeek(current: number, delta: number, duration: number): number {
  const target = current + delta;
  if (!Number.isFinite(duration) || duration <= 0) return Math.max(0, target);
  return Math.min(Math.max(0, target), duration);
}

/** A tap / drag at `x` across a bar `width` wide → a 0–1 position. */
export function fractionAt(x: number, width: number): number {
  if (width <= 0) return 0;
  return Math.min(1, Math.max(0, x / width));
}

type KeyInput = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
};

const KEY_ACTIONS: Record<string, PlayerKeyAction> = {
  ' ': 'togglePlay',
  ArrowLeft: 'seekBack',
  ArrowRight: 'seekForward',
  ArrowUp: 'previousEpisode',
  ArrowDown: 'nextEpisode',
};

/**
 * 3.1-I: the desktop shortcuts, only while focus is on the page body or inside the player.
 * A focused chip, link or button elsewhere keeps its own keys. Space on a focused player button
 * presses that button, so the shortcut stays out of its way.
 */
export function playerKeyAction(event: KeyInput, focus: PlayerFocus): PlayerKeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (focus === 'outside') return null;
  const action = KEY_ACTIONS[event.key] ?? null;
  if (action === 'togglePlay' && focus === 'playerButton') return null;
  return action;
}
