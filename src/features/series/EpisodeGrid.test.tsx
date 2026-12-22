import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { SERIES_COPY } from '@/constants/series';
import { EpisodeGrid } from '@/features/series/EpisodeGrid';
import type { SeriesEpisode } from '@/types/series';

const mockTapHaptic = jest.fn();
jest.mock('@/lib/haptics', () => ({ tapHaptic: () => mockTapHaptic() }));
const mockReduced = jest.fn<boolean | null, []>(() => true);
jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: () => mockReduced() }));

const episodesOf = (count: number, free = 4): SeriesEpisode[] =>
  Array.from({ length: count }, (_, index) => ({ seriesId: 's', number: index + 1, isLocked: index + 1 > free }));

type Props = Partial<React.ComponentProps<typeof EpisodeGrid>>;
const renderGrid = async (props: Props = {}) => {
  const onSelect = jest.fn();
  const view = await render(
    <EpisodeGrid
      episodes={episodesOf(65)}
      freeEpisodes={4}
      currentEpisode={1}
      highlightCurrent
      columns={6}
      width={330}
      gap={6}
      onSelect={onSelect}
      {...props}
    />,
  );
  return { onSelect, view };
};

const keys = () => within(screen.getByTestId('episode-keys')).getAllByRole('button');
const keyNumbers = () => keys().map((node) => Number(String(node.props.accessibilityLabel).match(/\d+/)?.[0]));
const chip = (label: string) => screen.getByRole('radio', { name: label });

describe('EpisodeGrid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReduced.mockReturnValue(true);
  });

  describe('header', () => {
    it('is a level-2 "Episodes" heading with "EP 1–4 free" and a spoken label', async () => {
      await renderGrid();
      expect(screen.getByRole('heading', { name: SERIES_COPY.episodes })).toHaveProp('aria-level', 2);
      expect(screen.getByLabelText('Episodes 1 to 4 are free')).toHaveTextContent('EP 1–4 free');
    });

    it('one free episode reads "EP 1 free"', async () => {
      await renderGrid({ freeEpisodes: 1 });
      expect(screen.getByLabelText('Episode 1 is free')).toHaveTextContent('EP 1 free');
    });

    it('no free episodes: no free label', async () => {
      await renderGrid({ freeEpisodes: 0 });
      expect(screen.queryByText(/free/)).toBeNull();
    });

    it('showHeader=false leaves out the heading and the free label (the Episodes sheet draws its own)', async () => {
      await renderGrid({ showHeader: false });
      expect(screen.queryByRole('heading')).toBeNull();
      expect(screen.queryByText(/free/)).toBeNull();
    });
  });

  describe('ranges of 30', () => {
    it('are radios in a labelled group, the range with the current episode selected', async () => {
      await renderGrid({ currentEpisode: 31 });
      const group = screen.getByTestId('episode-ranges');
      expect(group).toHaveProp('role', 'radiogroup');
      expect(group).toHaveProp('aria-label', SERIES_COPY.rangeGroupLabel);
      expect(screen.getAllByRole('radio').map((node) => node.props.accessibilityLabel)).toEqual(['1–30', '31–60', '61–65']);
      expect(chip('31–60')).toBeChecked();
      expect(chip('1–30')).not.toBeChecked();
      expect(keyNumbers()[0]).toBe(31);
      expect(keyNumbers()).toHaveLength(30);
    });

    it('the last range holds what is left', async () => {
      await renderGrid({ currentEpisode: 65 });
      expect(chip('61–65')).toBeChecked();
      expect(keyNumbers()).toEqual([61, 62, 63, 64, 65]);
    });

    it('picking a chip shows its keys, and sticks while the page stays on the same episode', async () => {
      const { view } = await renderGrid({ currentEpisode: 1 });
      await fireEvent.press(chip('31–60'));
      expect(chip('31–60')).toBeChecked();
      expect(keyNumbers()[0]).toBe(31);
      await view.rerender(
        <EpisodeGrid episodes={episodesOf(65)} freeEpisodes={4} currentEpisode={1} highlightCurrent columns={6} width={330} gap={6} onSelect={jest.fn()} />,
      );
      expect(chip('31–60')).toBeChecked();
    });

    it('moving to another episode returns to that episode’s range', async () => {
      const { view } = await renderGrid({ currentEpisode: 1 });
      await fireEvent.press(chip('31–60'));
      await view.rerender(
        <EpisodeGrid episodes={episodesOf(65)} freeEpisodes={4} currentEpisode={2} highlightCurrent columns={6} width={330} gap={6} onSelect={jest.fn()} />,
      );
      expect(chip('1–30')).toBeChecked();
      expect(keyNumbers()[0]).toBe(1);
    });

    it('a short series has one range: no picker, every key shown', async () => {
      await renderGrid({ episodes: episodesOf(12) });
      expect(screen.queryByTestId('episode-ranges')).toBeNull();
      expect(keyNumbers()).toHaveLength(12);
    });

    it('no episodes: no keys and no crash', async () => {
      await renderGrid({ episodes: [] });
      expect(screen.queryAllByRole('button')).toHaveLength(0);
      expect(screen.queryByTestId('episode-ranges')).toBeNull();
    });
  });

  describe('keys', () => {
    it('name each episode, say when it is locked or playing', async () => {
      await renderGrid({ currentEpisode: 2 });
      const labels = keys().map((node) => node.props.accessibilityLabel as string);
      expect(labels[0]).toBe('Episode 1');
      expect(labels[1]).toBe('Episode 2, now playing');
      expect(labels[3]).toBe('Episode 4');
      expect(labels[4]).toBe('Episode 5, locked');
    });

    it('without highlightCurrent nothing is "now playing" (the phone Series page)', async () => {
      await renderGrid({ currentEpisode: 2, highlightCurrent: false });
      expect(screen.queryByLabelText(/now playing/)).toBeNull();
    });

    it('the playing key is marked selected for assistive tech', async () => {
      await renderGrid({ currentEpisode: 2 });
      expect(screen.getByRole('button', { name: 'Episode 2, now playing' })).toHaveProp('accessibilityState', { selected: true });
      expect(screen.getByRole('button', { name: 'Episode 1' }).props.accessibilityState?.selected).toBeFalsy();
    });

    it('locked keys carry a lock; open ones do not', async () => {
      await renderGrid();
      expect(within(screen.getByRole('button', { name: 'Episode 5, locked' })).getByTestId('episode-key-lock')).toBeTruthy();
      expect(within(screen.getByRole('button', { name: 'Episode 3' })).queryByTestId('episode-key-lock')).toBeNull();
    });

    it('an open key selects without a haptic', async () => {
      const { onSelect } = await renderGrid();
      await fireEvent.press(screen.getByRole('button', { name: 'Episode 3' }));
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ number: 3, isLocked: false }));
      expect(mockTapHaptic).not.toHaveBeenCalled();
    });

    it('a locked key stays pressable: it taps a haptic and still selects (the caller decides what to show)', async () => {
      const { onSelect } = await renderGrid();
      await fireEvent.press(screen.getByRole('button', { name: 'Episode 5, locked' }));
      expect(mockTapHaptic).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ number: 5, isLocked: true }));
    });

    it('keys are at least 44 px and share the width', async () => {
      await renderGrid({ columns: 6, width: 330, gap: 6 });
      const style = keys()[0]!.props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(2).filter(Boolean)) : style;
      expect(flat.width).toBe(Math.floor((330 - 6 * 5) / 6));
      expect(flat.minHeight).toBeGreaterThanOrEqual(44);
      expect(flat.minWidth).toBeGreaterThanOrEqual(44);
    });
  });

  describe('panel (desktop episode panel)', () => {
    it('marks the playing key with a play mark', async () => {
      await renderGrid({ panel: true, currentEpisode: 2 });
      expect(within(screen.getByRole('button', { name: 'Episode 2, now playing' })).getByTestId('episode-key-playing')).toBeTruthy();
    });

    it('other callers get no play mark and no All episodes switch', async () => {
      await renderGrid({ currentEpisode: 2 });
      expect(screen.queryByTestId('episode-key-playing')).toBeNull();
      expect(screen.queryByTestId('all-episodes')).toBeNull();
    });

    it('"All episodes" shows every episode and hides the ranges; pressing again goes back', async () => {
      await renderGrid({ panel: true });
      const toggle = screen.getByRole('button', { name: SERIES_COPY.allEpisodesLabel(false) });
      expect(toggle).toHaveProp('aria-pressed', false);
      await fireEvent.press(toggle);
      expect(keyNumbers()).toHaveLength(65);
      expect(screen.queryByTestId('episode-ranges')).toBeNull();
      const back = screen.getByRole('button', { name: SERIES_COPY.allEpisodesLabel(true) });
      expect(back).toHaveProp('aria-pressed', true);
      await fireEvent.press(back);
      expect(keyNumbers()).toHaveLength(30);
      expect(screen.getByTestId('episode-ranges')).toBeTruthy();
    });

    it('no All episodes switch when one range holds everything', async () => {
      await renderGrid({ panel: true, episodes: episodesOf(20) });
      expect(screen.queryByTestId('all-episodes')).toBeNull();
    });

    it('panel keys are square', async () => {
      await renderGrid({ panel: true });
      const style = keys()[0]!.props.style;
      const flat = Object.assign({}, ...(style as object[]).flat(2).filter(Boolean));
      expect(flat.height).toBe(flat.width);
    });
  });
});
