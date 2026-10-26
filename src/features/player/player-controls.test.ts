import { clampSeek, formatTime, fractionAt, nextSpeed, playerKeyAction } from '@/features/player/player-controls';
import type { PlayerFocus } from '@/types/series';

describe('nextSpeed (3.1-H)', () => {
  it('cycles 1 → 1.25 → 1.5 → 2 → 0.75 → 1', () => {
    const seen = [1];
    for (let step = 0; step < 5; step += 1) seen.push(nextSpeed(seen[seen.length - 1]));
    expect(seen).toEqual([1, 1.25, 1.5, 2, 0.75, 1]);
  });

  it('goes back to 1× from an unknown speed', () => {
    expect(nextSpeed(3)).toBe(1);
  });
});

describe('formatTime', () => {
  it('formats m:ss and h:mm:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(42.9)).toBe('0:42');
    expect(formatTime(118)).toBe('1:58');
    expect(formatTime(3725)).toBe('1:02:05');
  });

  it('treats unknown values as 0', () => {
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('clampSeek and fractionAt', () => {
  it('keeps seeks inside the video', () => {
    expect(clampSeek(10, 5, 60)).toBe(15);
    expect(clampSeek(2, -5, 60)).toBe(0);
    expect(clampSeek(58, 5, 60)).toBe(60);
    expect(clampSeek(3, 5, 0)).toBe(8);
  });

  it('turns a tap position into 0–1', () => {
    expect(fractionAt(50, 200)).toBe(0.25);
    expect(fractionAt(-10, 200)).toBe(0);
    expect(fractionAt(500, 200)).toBe(1);
    expect(fractionAt(10, 0)).toBe(0);
  });
});

describe('playerKeyAction (3.1-I)', () => {
  const keys = (focus: PlayerFocus) =>
    [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((key) => playerKeyAction({ key }, focus));

  it('maps the keys on the body and inside the player', () => {
    const expected = ['togglePlay', 'seekBack', 'seekForward', 'previousEpisode', 'nextEpisode'];
    expect(keys('body')).toEqual(expected);
    expect(keys('player')).toEqual(expected);
  });

  it('does nothing while a chip, link or button elsewhere has focus', () => {
    expect(keys('outside')).toEqual([null, null, null, null, null]);
  });

  it('leaves Space to a focused player button but keeps the arrows', () => {
    expect(keys('playerButton')).toEqual([null, 'seekBack', 'seekForward', 'previousEpisode', 'nextEpisode']);
  });

  it('ignores other keys and modifier combinations', () => {
    expect(playerKeyAction({ key: 'k' }, 'body')).toBeNull();
    expect(playerKeyAction({ key: 'ArrowDown', ctrlKey: true }, 'body')).toBeNull();
    expect(playerKeyAction({ key: 'ArrowLeft', metaKey: true }, 'body')).toBeNull();
    expect(playerKeyAction({ key: ' ', altKey: true }, 'body')).toBeNull();
  });
});
