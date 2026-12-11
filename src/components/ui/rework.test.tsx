import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView } from 'react-native';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { HeroBanner, type HeroSlide } from '@/components/ui/HeroBanner';
import { stripStartFor } from '@/components/ui/HeroWide';
import { PosterCard } from '@/components/ui/PosterCard';
import { CONTINUE_PREVIEW_EPISODES, HERO_AUTOSCROLL_MS, UP_NEXT_COUNTDOWN_S } from '@/constants/config';
import { Colors } from '@/constants/theme';

const slides = (onPlay = jest.fn(), onOpen = jest.fn()): HeroSlide[] =>
  ['a', 'b', 'c'].map((id) => ({ id, title: `Series ${id}`, tags: ['Drama'], onPlay, onOpen }));

// expo-image's native view hides `source`; this stand-in exposes it for the hero banner test.
jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: ({ source }: { source?: { uri?: string } }) => <View testID={`image:${source?.uri}`} /> };
});

describe('behaviour constants', () => {
  it('are the agreed numbers', () => {
    expect(HERO_AUTOSCROLL_MS).toBe(1500);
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

  it('holds still while Home is hidden (another tab, app in background)', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    await render(<HeroBanner slides={slides()} width={300} height={400} still />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    scrollTo.mockClear();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_MS * 3);
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('HeroBanner, desktop strip', () => {
  const many = (n: number): HeroSlide[] =>
    Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `Series ${i}`, tags: ['Drama'], onPlay: jest.fn(), onOpen: jest.fn() }));
  const thumbs = () => screen.getAllByRole('tab').map((tab) => tab.props.testID as string);

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('keeps the strip window on the active slide', () => {
    expect(stripStartFor(0, 0, 5, 8)).toBe(0);
    expect(stripStartFor(5, 0, 5, 8)).toBe(1);
    expect(stripStartFor(7, 1, 5, 8)).toBe(3);
    expect(stripStartFor(0, 3, 5, 8)).toBe(0);
  });

  it('paints the background from the wide banner and keeps posters in the strip', async () => {
    const two: HeroSlide[] = many(2).map((slide) => ({ ...slide, imageUrl: `poster-${slide.id}`, bannerUrl: `banner-${slide.id}` }));
    two[1] = { ...two[1], bannerUrl: null };
    await render(<HeroBanner wide slides={two} width={1440} height={600} />);
    const uris = screen.queryAllByTestId(/^image:/, { includeHiddenElements: true }).map((node) => String(node.props.testID).slice('image:'.length));
    expect(uris).toEqual(expect.arrayContaining([`banner-${two[0].id}`, `poster-${two[1].id}`]));
    expect(uris).toEqual(expect.arrayContaining([`poster-${two[0].id}`]));
    expect(uris).not.toContain(`banner-${two[1].id}`);
  });

  it('shows no arrows with 5 or fewer featured series', async () => {
    await render(<HeroBanner wide slides={many(5)} width={1440} height={600} />);
    expect(thumbs()).toHaveLength(5);
    expect(screen.queryByTestId('hero-strip-prev')).toBeNull();
    expect(screen.queryByTestId('hero-strip-next')).toBeNull();
  });

  it('shows at most 5 thumbnails and pages with the arrows, hiding each at its end', async () => {
    await render(<HeroBanner wide slides={many(8)} width={1440} height={600} />);
    expect(thumbs()).toEqual(['hero-thumb-0', 'hero-thumb-1', 'hero-thumb-2', 'hero-thumb-3', 'hero-thumb-4']);
    expect(screen.queryByTestId('hero-strip-prev')).toBeNull();
    await fireEvent.press(screen.getByTestId('hero-strip-next'));
    expect(thumbs()).toEqual(['hero-thumb-3', 'hero-thumb-4', 'hero-thumb-5', 'hero-thumb-6', 'hero-thumb-7']);
    expect(screen.queryByTestId('hero-strip-next')).toBeNull();
    await fireEvent.press(screen.getByTestId('hero-strip-prev'));
    expect(thumbs()[0]).toBe('hero-thumb-0');
  });

  it('auto-advances every HERO_AUTOSCROLL_MS and pulls the active thumbnail into view', async () => {
    await render(<HeroBanner wide slides={many(8)} width={1440} height={600} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    for (let i = 0; i < 6; i += 1) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_MS);
      });
    }
    expect(screen.getByRole('tab', { selected: true })).toHaveProp('testID', 'hero-thumb-6');
    expect(thumbs()).toContain('hero-thumb-6');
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
