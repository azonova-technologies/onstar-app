import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView } from 'react-native';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { HeroBanner, heroCardLayout, type HeroSlide } from '@/components/ui/HeroBanner';
import { PosterCard } from '@/components/ui/PosterCard';
import { CONTINUE_PREVIEW_EPISODES, HERO_AUTOSCROLL_MS, HERO_AUTOSCROLL_PHONE_MS, UP_NEXT_COUNTDOWN_S } from '@/constants/config';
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
    // The phone hero paces at the agreed 1.75 s; desktop web's theater hero keeps its slower 3.2 s.
    expect(HERO_AUTOSCROLL_PHONE_MS).toBe(1750);
    expect(HERO_AUTOSCROLL_MS).toBe(3200);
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
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_PHONE_MS * 3);
    });
    expect(scrollTo).toHaveBeenCalledTimes(3);
    // The strip is [copies of b and c, a, b, c, copies of a and b]: offsets never go back to 0 on their own.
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
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_PHONE_MS * 3);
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
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_PHONE_MS * 3);
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('HeroBanner, Android / iOS cards', () => {
  const { step } = heroCardLayout(400);
  const scrollEvent = (slot: number) => ({ nativeEvent: { contentOffset: { x: slot * step, y: 0 } } });

  async function renderCards(list: HeroSlide[] = slides()) {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    await render(<HeroBanner slides={list} width={400} height={0} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    return scrollTo;
  }
  const strip = () => screen.getByLabelText('Featured series').children[0] as ReturnType<typeof screen.getByTestId>;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('takes its proportions from the screen width, capped on tablets', () => {
    expect(heroCardLayout(400)).toMatchObject({ cardWidth: 260, cardHeight: 347, gap: 30, side: 70 });
    expect(heroCardLayout(900).cardWidth).toBe(360);
  });

  it('jumps from a copy to the real slide once the scroll rests', async () => {
    const scrollTo = await renderCards();
    scrollTo.mockClear();
    // Slot 5 is the copy of a after the last slide; its real slot is 2.
    await fireEvent.scroll(strip(), scrollEvent(5));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
    expect(scrollTo).toHaveBeenCalledWith({ x: 2 * step, y: 0, animated: false });
    // Slot 1 is the copy of c before the first slide; its real slot is 4.
    await fireEvent.scroll(strip(), scrollEvent(1));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
    expect(scrollTo).toHaveBeenCalledWith({ x: 4 * step, y: 0, animated: false });
  });

  it('a peeking card scrolls to the centre instead of opening', async () => {
    const onOpen = jest.fn();
    const scrollTo = await renderCards(slides(jest.fn(), onOpen));
    scrollTo.mockClear();
    await fireEvent.press(screen.getByRole('link', { name: 'Show Series b' }));
    expect(scrollTo).toHaveBeenCalledWith({ x: 3 * step, y: 0, animated: true });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('keeps one dot per slide', async () => {
    await renderCards();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });

  it('a single slide neither copies nor advances', async () => {
    const scrollTo = await renderCards(slides().slice(0, 1));
    scrollTo.mockClear();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_PHONE_MS * 3);
    });
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});

describe('HeroBanner, desktop strip', () => {
  const many = (n: number): HeroSlide[] =>
    Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `Series ${i}`, tags: ['Drama'], onPlay: jest.fn(), onOpen: jest.fn() }));

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('paints the background from the wide banner, or the poster when there is none', async () => {
    const two: HeroSlide[] = many(2).map((slide) => ({ ...slide, imageUrl: `poster-${slide.id}`, bannerUrl: `banner-${slide.id}` }));
    two[1] = { ...two[1], bannerUrl: null };
    await render(<HeroBanner wide slides={two} width={1440} height={600} />);
    const uris = screen.queryAllByTestId(/^image:/, { includeHiddenElements: true }).map((node) => String(node.props.testID).slice('image:'.length));
    expect(uris).toEqual(expect.arrayContaining([`banner-${two[0].id}`, `poster-${two[1].id}`]));
    expect(uris).not.toContain(`banner-${two[1].id}`);
  });

  it('has no thumbnail strip: the slides advance on their own', async () => {
    await render(<HeroBanner wide slides={many(8)} width={1440} height={600} />);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryByLabelText('Choose featured series')).toBeNull();
  });

  it('auto-advances every HERO_AUTOSCROLL_MS', async () => {
    await render(<HeroBanner wide slides={many(8)} width={1440} height={600} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    for (let i = 0; i < 6; i += 1) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(HERO_AUTOSCROLL_MS);
      });
    }
    // Only the active slide is exposed; the rest are hidden.
    expect(screen.getByRole('link', { name: `Open ${many(8)[6].title}` })).toBeTruthy();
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
