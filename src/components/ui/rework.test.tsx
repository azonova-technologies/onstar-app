import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView } from 'react-native';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { HeroBanner, type HeroSlide } from '@/components/ui/HeroBanner';
import { PosterCard } from '@/components/ui/PosterCard';
import { CONTINUE_PREVIEW_EPISODES, HERO_AUTOSCROLL_MS, UP_NEXT_COUNTDOWN_S } from '@/constants/config';
import { Colors } from '@/constants/theme';

const slides = (onPlay = jest.fn(), onOpen = jest.fn()): HeroSlide[] =>
  ['a', 'b', 'c'].map((id) => ({ id, title: `Series ${id}`, tags: ['Drama'], onPlay, onOpen }));

describe('behaviour constants', () => {
  it('are the agreed numbers', () => {
    expect(HERO_AUTOSCROLL_MS).toBe(1000);
    expect(UP_NEXT_COUNTDOWN_S).toBe(3);
    expect(CONTINUE_PREVIEW_EPISODES).toBeGreaterThan(0);
  });
});

describe('HeroBanner', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('tapping the banner opens the series; Play keeps its own handler', async () => {
    const onPlay = jest.fn();
    const onOpen = jest.fn();
    await render(<HeroBanner slides={slides(onPlay, onOpen)} width={300} height={400} />);
    await fireEvent.press(screen.getAllByRole('link', { name: 'Open Series a' })[0]);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onPlay).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Play' })[0]);
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('advances one slide per interval and keeps going past the last', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    await render(<HeroBanner slides={slides()} width={300} height={400} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    scrollTo.mockClear();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_MS * 3);
    });
    expect(scrollTo).toHaveBeenCalledTimes(3);
    // The strip is [copy of last, a, b, c, copy of first]: offsets never go back to 0 on their own.
    expect(scrollTo.mock.calls.every(([arg]) => (arg as { animated: boolean }).animated)).toBe(true);
  });

  it('stops its timer on unmount', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    const { unmount } = await render(<HeroBanner slides={slides()} width={300} height={400} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    await unmount();
    scrollTo.mockClear();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_MS * 3);
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('RankBadge via PosterCard', () => {
  it('draws the rank on the thumbnail and names it for screen readers', async () => {
    await render(<PosterCard id="x" title="Sunset" rank={3} width={100} onPress={() => {}} />);
    expect(screen.getByTestId('rank-badge', { includeHiddenElements: true })).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: /Number 3/ })).toBeTruthy();
  });
});

describe('SaveIcon', () => {
  it('outline when not saved, solid accent when saved', async () => {
    const { rerender, toJSON } = await render(<SaveIcon saved={false} />);
    expect(JSON.stringify(toJSON())).not.toContain(Colors.dark.accentText);
    await rerender(<SaveIcon saved />);
    expect(JSON.stringify(toJSON())).toContain(Colors.dark.accentText);
  });
});

describe('PosterCard Save (Home)', () => {
  it('has its own bookmark button that saves without opening the series', async () => {
    const onPress = jest.fn();
    await render(<PosterCard showSave id="zz-new" title="Sunset" width={100} onPress={onPress} />);
    const save = screen.getByRole('button', { name: 'Save Sunset to My List' });
    await fireEvent.press(save);
    expect(onPress).not.toHaveBeenCalled();
    // Same label, state in aria-pressed.
    expect(screen.getByRole('button', { name: 'Save Sunset to My List' }).props['aria-pressed']).toBe(true);
  });

  it('has no Save button unless asked', async () => {
    await render(<PosterCard id="x" title="Sunset" width={100} onPress={() => {}} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
