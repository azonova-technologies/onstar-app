import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { createRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { EPISODES_SHEET_COPY, SHEET_COPY } from '@/constants/player';
import { EpisodesSheet, type EpisodesSheetProps } from '@/features/player/EpisodesSheet';
import { Colors } from '@/constants/theme';
import { makeSeries } from '@/test-utils/series';
import type { SeriesEpisode } from '@/types/series';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const SERIES = makeSeries({ id: 'bride', title: 'Bride', episodeCount: 60, releasedEpisodeCount: 60 });
/** Sample viewer at EP 12: 1–12 open, 13+ locked. */
const EPISODES: SeriesEpisode[] = Array.from({ length: 60 }, (_, index) => ({
  seriesId: 'bride',
  number: index + 1,
  isLocked: index + 1 > 12,
}));

const props = (overrides: Partial<EpisodesSheetProps> = {}): EpisodesSheetProps => ({
  open: true,
  series: SERIES,
  episodes: EPISODES,
  currentEpisode: 12,
  reducedMotion: true,
  toast: { message: '', id: 0 },
  returnFocusRef: createRef<View>(),
  onClose: jest.fn(),
  onSelect: jest.fn(),
  onAutoUnlock: jest.fn(),
  ...overrides,
});

const key = (name: string) => screen.getByRole('button', { name });
const keyNumbers = () =>
  within(screen.getByTestId('episode-keys'))
    .getAllByRole('button')
    .map((node) => Number(within(node).getByText(/^\d+$/).props.children));

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('EpisodesSheet (wireframe 3.3)', () => {
  it('is a modal dialog named by its "Episodes" heading, with ×, the subtitle and the Auto-unlock row', async () => {
    await render(<EpisodesSheet {...props()} />);
    const sheet = screen.getByTestId('episodes-sheet');
    expect(sheet).toHaveProp('role', 'dialog');
    expect(sheet).toHaveProp('aria-label', EPISODES_SHEET_COPY.heading);
    expect(screen.getByTestId('episodes-root')).toHaveProp('accessibilityViewIsModal', true);
    const title = within(sheet).getByRole('heading', { name: 'Episodes' });
    expect(title).toHaveProp('aria-level', 2);
    expect(within(sheet).getByRole('button', { name: SHEET_COPY.close })).toBeTruthy();
    expect(screen.getByTestId('episodes-subtitle')).toHaveTextContent('Bride · 60 episodes · Completed');
    // The sheet has its own header: no second "Episodes" heading or free label from the grid (3.3-H).
    expect(within(sheet).getAllByRole('heading')).toHaveLength(1);
    expect(within(sheet).queryByText('EP 1–4 free')).toBeNull();
    expect(screen.getByRole('checkbox', { name: EPISODES_SHEET_COPY.autoUnlock })).not.toBeChecked();
  });

  it('range chips: radios; the default holds the current episode; a chip switches the 30 keys', async () => {
    await render(<EpisodesSheet {...props({ currentEpisode: 35 })} />);
    expect(screen.getByTestId('episode-ranges')).toHaveProp('role', 'radiogroup');
    expect(screen.getByTestId('episode-ranges')).toHaveProp('aria-label', 'Episode range');
    expect(screen.getByRole('radio', { name: '31–60' })).toBeChecked();
    expect(keyNumbers()).toEqual(Array.from({ length: 30 }, (_, index) => index + 31));
    await fireEvent.press(screen.getByRole('radio', { name: '1–30' }));
    expect(screen.getByRole('radio', { name: '1–30' })).toBeChecked();
    expect(keyNumbers()).toEqual(Array.from({ length: 30 }, (_, index) => index + 1));
  });

  it('keys: current filled and selected, locked greyed with a lock, open outlined; names say which', async () => {
    await render(<EpisodesSheet {...props()} />);
    const current = key('Episode 12, now playing');
    expect(current).toBeSelected();
    expect(StyleSheet.flatten(current.props.style).backgroundColor).toBe(Colors.dark.accent);
    expect(within(current).queryByTestId('episode-key-lock')).toBeNull();

    const locked = key('Episode 13, locked');
    expect(within(locked).getByTestId('episode-key-lock')).toBeTruthy();
    // EpisodeGrid's hierarchy: playing = accent, free = raised charcoal, locked = deeper charcoal.
    expect(StyleSheet.flatten(locked.props.style).backgroundColor).toBe(Colors.dark.background);
    expect(locked).not.toBeSelected();

    const open = key('Episode 7');
    expect(within(open).queryByTestId('episode-key-lock')).toBeNull();
    // Free keys are the raised charcoal of the same EpisodeGrid hierarchy.
    expect(StyleSheet.flatten(open.props.style).backgroundColor).toBe(Colors.dark.backgroundSelected);
    // Released episodes only, 30 per chip.
    expect(keyNumbers()).toHaveLength(30);
  });

  it('6 keys of ≥ 44 × 44 fit across a 375 px phone', async () => {
    await render(<EpisodesSheet {...props()} />);
    await fireEvent(screen.getByTestId('episodes-scroll'), 'layout', {
      nativeEvent: { layout: { x: 16, y: 0, width: 375 - 32, height: 400 } },
    });
    const width = StyleSheet.flatten(key('Episode 1').props.style).width as number;
    // (375 − 2 × 16 − 5 × 8) / 6 = 50.5 → 50 px.
    expect(width).toBe(50);
    expect(width * 6 + 8 * 5).toBeLessThanOrEqual(375 - 32);
    expect(StyleSheet.flatten(key('Episode 1').props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('a key reports the episode; the sheet decides nothing itself', async () => {
    const onSelect = jest.fn();
    await render(<EpisodesSheet {...props({ onSelect })} />);
    await fireEvent.press(key('Episode 13, locked'));
    await fireEvent.press(key('Episode 7'));
    expect(onSelect.mock.calls.map(([episode]) => episode.number)).toEqual([13, 7]);
  });

  it('Auto-unlock: a tap only reports (toast); the box stays unchecked', async () => {
    const onAutoUnlock = jest.fn();
    const onClose = jest.fn();
    await render(<EpisodesSheet {...props({ onAutoUnlock, onClose })} />);
    const box = screen.getByRole('checkbox', { name: EPISODES_SHEET_COPY.autoUnlock });
    await fireEvent.press(box);
    expect(onAutoUnlock).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: EPISODES_SHEET_COPY.autoUnlock })).not.toBeChecked();
  });

  it('closes from ×, the backdrop and Android back / Escape (onRequestClose)', async () => {
    const onClose = jest.fn();
    await render(<EpisodesSheet {...props({ onClose })} />);
    await fireEvent.press(screen.getByRole('button', { name: SHEET_COPY.close }));
    await fireEvent.press(screen.getByTestId('episodes-backdrop', { includeHiddenElements: true }));
    await fireEvent(screen.getByTestId('episodes-modal'), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('focus: the heading on open, the rail button on close (waiting for it to be drawn)', async () => {
    const target = createRef<View>();
    const Harness = ({ open, showTarget }: { open: boolean; showTarget: boolean }) => (
      <>
        {showTarget ? <View ref={target} testID="target" /> : null}
        <EpisodesSheet {...props({ open, returnFocusRef: target })} />
      </>
    );
    const view = await render(<Harness open showTarget={false} />);
    await act(async () => jest.runOnlyPendingTimers());
    // One focus move, into the sheet (its heading).
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledTimes(1);
    expect(jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mock.calls[0][0]).not.toBe(target.current);
    jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockClear();

    // Closed while the target isn't drawn yet (the Player is paging to another episode).
    await view.rerender(<Harness open={false} showTarget={false} />);
    await act(async () => jest.advanceTimersByTime(60));
    expect(AccessibilityInfo.sendAccessibilityEvent).not.toHaveBeenCalled();
    await view.rerender(<Harness open={false} showTarget />);
    await act(async () => jest.advanceTimersByTime(100));
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenLastCalledWith(target.current, 'focus');
  });

  it('Reduce Motion: no slide; motion allowed: slides (web never animates, 3.2-N)', async () => {
    const view = await render(<EpisodesSheet {...props({ reducedMotion: true })} />);
    expect(screen.getByTestId('episodes-modal')).toHaveProp('animationType', 'none');
    await view.rerender(<EpisodesSheet {...props({ reducedMotion: null })} />);
    expect(screen.getByTestId('episodes-modal')).toHaveProp('animationType', 'none');
    await view.rerender(<EpisodesSheet {...props({ reducedMotion: false })} />);
    expect(screen.getByTestId('episodes-modal')).toHaveProp('animationType', 'slide');
  });

  it('draws the toast inside the modal; closed renders nothing', async () => {
    const view = await render(<EpisodesSheet {...props({ toast: { message: 'Subscription feature is coming soon', id: 1 } })} />);
    expect(screen.getByTestId('toast', { includeHiddenElements: true })).toHaveTextContent('Subscription feature is coming soon');
    await view.rerender(<EpisodesSheet {...props({ open: false })} />);
    expect(screen.queryByTestId('episodes-sheet')).toBeNull();
  });
});
