import { act, fireEvent, isHiddenFromAccessibility, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { HISTORY_COPY, HISTORY_LAYOUT, HISTORY_TIMING } from '@/constants/history';
import { HistoryRow } from '@/features/history/HistoryRow';
import { historyItemFrom } from '@/features/history/history';
import { createPanDriver } from '@/test-support/pan-gesture';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem } from '@/types/home';

const HIDDEN = { includeHiddenElements: true } as const;
const NOW = new Date('2026-10-09T12:00:00.000Z');
const WIDTH = 375;

const watching: ContinueWatchingItem = {
  series: makeSeries({ id: 'a', title: 'Monsoon Hearts', episodeCount: 60, releasedEpisodeCount: 60, status: 'completed' }),
  lastWatched: { seriesId: 'a', number: 12 },
  positionSeconds: 10,
  durationSeconds: 60,
  updatedAt: '2026-10-09T10:00:00.000Z',
  furthestEpisodeNumber: 12,
};
const finished: ContinueWatchingItem = {
  series: makeSeries({ id: 'b', title: 'Ghar Wapsi', episodeCount: 45, releasedEpisodeCount: 45, status: 'completed' }),
  lastWatched: { seriesId: 'b', number: 45 },
  positionSeconds: 59,
  durationSeconds: 60,
  updatedAt: '2026-10-01T10:00:00.000Z',
  furthestEpisodeNumber: 45,
};

type Props = Partial<React.ComponentProps<typeof HistoryRow>>;
const handlers = () => ({
  onOpenChange: jest.fn(),
  onSwipeStart: jest.fn(),
  onOpen: jest.fn(),
  onRemove: jest.fn(),
  rowRef: jest.fn(),
});

async function renderRow(source: ContinueWatchingItem = watching, props: Props = {}) {
  const spies = handlers();
  const item = historyItemFrom(source);
  const view = await render(
    <HistoryRow
      item={item}
      now={NOW}
      width={WIDTH}
      padding={16}
      thumbWidth={60}
      thumbHeight={100}
      rowHeight={120}
      isOpen={false}
      reducedMotion
      {...spies}
      {...props}
    />,
  );
  return { ...spies, item, ...view };
}

const slide = (id = 'a') => screen.getByTestId(`history-row-slide-${id}`);
const offsetOf = (id = 'a') => {
  const style = StyleSheet.flatten(slide(id).props.style) as { transform: [{ translateX: number }] };
  return style.transform[0].translateX;
};
const swipe = async (dx: number, { ms = 400, id = 'a' } = {}) => {
  const driver = createPanDriver(slide(id).props);
  await driver.down();
  // The row restarts counting from where it takes the gesture (like RN's PanResponder), so a
  // nudge past the slop first: `dx` is then the travel the row sees.
  const took = await driver.drag(dx, 0, ms, HISTORY_LAYOUT.dragSlop + 1);
  if (took) await driver.release();
  return took;
};

describe('HistoryRow', () => {
  describe('accessibility', () => {
    it('is one link named with title, episode and when, with a "Remove from history" custom action', async () => {
      await renderRow();
      const row = screen.getByRole('link', { name: 'Monsoon Hearts, episode 12, watched 2 hours ago. Resume.' });
      expect(row).toBe(screen.getByTestId('history-row-open-a'));
      expect(row.props.accessibilityActions).toEqual([{ name: 'remove', label: HISTORY_COPY.removeAction }]);
    });

    it('a finished series reads "finished. Open series."', async () => {
      await renderRow(finished);
      expect(screen.getByRole('link', { name: 'Ghar Wapsi, episode 45, finished. Open series.' })).toBe(
        screen.getByTestId('history-row-open-b'),
      );
    });

    it('the visible text is hidden from screen readers (the row carries the name)', async () => {
      await renderRow();
      expect(isHiddenFromAccessibility(screen.getByText('EP 12 · 2 h ago', { includeHiddenElements: true }))).toBe(true);
      expect(isHiddenFromAccessibility(screen.getByTestId('history-play-a', HIDDEN))).toBe(true);
    });

    it('the custom action removes; other actions do nothing', async () => {
      const { onRemove } = await renderRow();
      const row = screen.getByTestId('history-row-open-a');
      await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
      expect(onRemove).not.toHaveBeenCalled();
      await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
      expect(onRemove).toHaveBeenCalledWith('a');
    });

    it('the swipe-revealed Remove is hidden from screen readers and the keyboard while the row is closed', async () => {
      await renderRow();
      const button = screen.getByTestId('history-swipe-remove-a', HIDDEN);
      expect(isHiddenFromAccessibility(button)).toBe(true);
      expect(button).toHaveProp('focusable', false);
      expect(button).toHaveProp('tabIndex', -1);
    });

    it('the swipe-revealed Remove is a button named for the series, and reachable, while the row is open', async () => {
      await renderRow(watching, { isOpen: true });
      const button = screen.getByRole('button', { name: 'Remove Monsoon Hearts from history' });
      expect(button).toBe(screen.getByTestId('history-swipe-remove-a', HIDDEN));
      expect(button).toHaveProp('focusable', true);
      expect(button).toHaveProp('tabIndex', 0);
    });

    it('has no web Remove button on native', async () => {
      await renderRow();
      expect(screen.queryByTestId('history-remove-a')).toBeNull();
    });
  });

  describe('content', () => {
    it('shows the title, the meta line and a bar of furthest / total', async () => {
      await renderRow();
      expect(screen.getByText('Monsoon Hearts', HIDDEN)).toBeTruthy();
      expect(screen.getByText('EP 12 · 2 h ago', HIDDEN)).toBeTruthy();
      expect(StyleSheet.flatten(screen.getByTestId('history-row-progress', HIDDEN).props.style).width).toBe('20%');
    });

    it('a finished series shows "Finished" and a full bar', async () => {
      await renderRow(finished);
      expect(screen.getByText('EP 45 · Finished', HIDDEN)).toBeTruthy();
      expect(StyleSheet.flatten(screen.getByTestId('history-row-progress', HIDDEN).props.style).width).toBe('100%');
    });

    it('registers its focus node under the series id', async () => {
      const { rowRef } = await renderRow();
      expect(rowRef).toHaveBeenCalledWith('a', expect.anything());
    });
  });

  describe('taps', () => {
    it('the row and ▶ both open the item', async () => {
      const { onOpen, item } = await renderRow();
      await fireEvent.press(screen.getByTestId('history-row-open-a'));
      await fireEvent.press(screen.getByTestId('history-play-a', HIDDEN));
      expect(onOpen).toHaveBeenCalledTimes(2);
      expect(onOpen).toHaveBeenCalledWith(item);
    });

    it('the revealed Remove button removes', async () => {
      const { onRemove } = await renderRow(watching, { isOpen: true });
      await fireEvent.press(screen.getByTestId('history-swipe-remove-a', HIDDEN));
      expect(onRemove).toHaveBeenCalledWith('a');
    });
  });

  describe('swipe (5.2-E)', () => {
    it('ignores a mostly vertical drag, a tiny drag, and a right drag on a closed row', async () => {
      const { onSwipeStart } = await renderRow();
      const vertical = createPanDriver(slide().props);
      await vertical.down();
      expect(await vertical.move(-30, 60)).toBe(false);
      const tiny = createPanDriver(slide().props);
      await tiny.down();
      expect(await tiny.move(-HISTORY_LAYOUT.dragSlop)).toBe(false);
      const right = createPanDriver(slide().props);
      await right.down();
      expect(await right.move(40)).toBe(false);
      expect(onSwipeStart).not.toHaveBeenCalled();
      expect(offsetOf()).toBe(0);
    });

    it('a short left drag closes again; past the action width it opens on Remove', async () => {
      const { onOpenChange, onSwipeStart, onRemove } = await renderRow();
      expect(await swipe(-40)).toBe(true);
      expect(onSwipeStart).toHaveBeenCalledWith('a');
      expect(onOpenChange).toHaveBeenLastCalledWith('a', false);
      expect(offsetOf()).toBe(0);

      expect(await swipe(-HISTORY_LAYOUT.actionWidth - 10)).toBe(true);
      expect(onOpenChange).toHaveBeenLastCalledWith('a', true);
      expect(offsetOf()).toBe(-HISTORY_LAYOUT.actionWidth);
      expect(onRemove).not.toHaveBeenCalled();
    });

    it('a fast short flick opens the action', async () => {
      const { onOpenChange } = await renderRow();
      expect(await swipe(-40, { ms: 20 })).toBe(true);
      expect(onOpenChange).toHaveBeenLastCalledWith('a', true);
      expect(offsetOf()).toBe(-HISTORY_LAYOUT.actionWidth);
    });

    it('a swipe past half the row removes it, sliding the row off', async () => {
      const { onRemove, onOpenChange } = await renderRow();
      expect(await swipe(-(WIDTH / 2) - 5)).toBe(true);
      expect(offsetOf()).toBe(-WIDTH);
      expect(onRemove).toHaveBeenCalledTimes(1);
      expect(onRemove).toHaveBeenCalledWith('a');
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('a row being removed takes no further gesture', async () => {
      await renderRow();
      await swipe(-(WIDTH / 2) - 5);
      expect(await swipe(-30)).toBe(false);
    });

    it('never drags right of its place or past its own width', async () => {
      await renderRow();
      const driver = createPanDriver(slide().props);
      await driver.down();
      await driver.drag(-600, 0, 50, HISTORY_LAYOUT.dragSlop + 1);
      expect(offsetOf()).toBe(-WIDTH);
      await driver.terminate();
    });

    it('the open row can be dragged right to close', async () => {
      const { onOpenChange } = await renderRow(watching, { isOpen: true });
      // The hook opens it; the row follows to −88 first.
      expect(offsetOf()).toBe(-HISTORY_LAYOUT.actionWidth);
      expect(await swipe(60)).toBe(true);
      expect(onOpenChange).toHaveBeenLastCalledWith('a', false);
      expect(offsetOf()).toBe(0);
    });

    it('does not let the list take the gesture mid-drag', async () => {
      await renderRow();
      const driver = createPanDriver(slide().props);
      await driver.down();
      await driver.drag(-30, 0, 50, HISTORY_LAYOUT.dragSlop + 1);
      expect(driver.canBeTerminated()).toBe(false);
      await driver.terminate();
    });

    it('a cancelled gesture settles where the row rested', async () => {
      const { onOpenChange, onRemove } = await renderRow();
      const driver = createPanDriver(slide().props);
      await driver.down();
      await driver.drag(-50, 0, 50, HISTORY_LAYOUT.dragSlop + 1);
      await driver.terminate();
      expect(offsetOf()).toBe(0);
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(onRemove).not.toHaveBeenCalled();
    });

    it('a press right after a swipe is ignored, then works again', async () => {
      jest.useFakeTimers({ now: new Date('2026-10-09T12:00:00.000Z') });
      try {
        const { onOpen, onRemove } = await renderRow(watching, { isOpen: true });
        await swipe(-HISTORY_LAYOUT.actionWidth - 10);
        await fireEvent.press(screen.getByTestId('history-row-open-a'));
        await fireEvent.press(screen.getByTestId('history-swipe-remove-a', HIDDEN));
        expect(onOpen).not.toHaveBeenCalled();
        expect(onRemove).not.toHaveBeenCalled();

        await act(async () => {
          jest.advanceTimersByTime(HISTORY_TIMING.swipeClickGuardMs + 1);
        });
        await fireEvent.press(screen.getByTestId('history-row-open-a'));
        expect(onOpen).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it('follows the hook: opened → reveals Remove, closed again → returns', async () => {
      const { rerender, item, ...spies } = await renderRow();
      const props = {
        item,
        now: NOW,
        width: WIDTH,
        padding: 16,
        thumbWidth: 60,
        thumbHeight: 100,
        rowHeight: 120,
        reducedMotion: true,
        ...spies,
      };
      await rerender(<HistoryRow {...props} isOpen />);
      expect(offsetOf()).toBe(-HISTORY_LAYOUT.actionWidth);
      await rerender(<HistoryRow {...props} isOpen={false} />);
      expect(offsetOf()).toBe(0);
    });
  });
});
