import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { HistoryList } from '@/features/history/HistoryList';
import { historyItemFrom } from '@/features/history/history';
import type { HistoryState } from '@/features/history/use-history';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem } from '@/types/home';

const watched = (id: string, title: string): ContinueWatchingItem => ({
  series: makeSeries({ id, title }),
  lastWatched: { seriesId: id, number: 2 },
  positionSeconds: 5,
  durationSeconds: 60,
  updatedAt: '2026-10-09T10:00:00.000Z',
});

function makeHistory(overrides: Partial<HistoryState> = {}): HistoryState {
  return {
    isPending: false,
    isError: false,
    refetch: jest.fn(),
    items: [historyItemFrom(watched('a', 'Alpha')), historyItemFrom(watched('b', 'Beta'))],
    now: new Date('2026-10-09T12:00:00.000Z'),
    openId: null,
    setRowOpen: jest.fn(),
    swipeStarted: jest.fn(),
    closeSwipe: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
    reset: jest.fn(),
    undo: null,
    open: jest.fn(),
    goHome: jest.fn(),
    toast: { message: '', id: 0, show: jest.fn(), announce: jest.fn() },
    registerRow: jest.fn(),
    emptyHeadingRef: { current: null },
    ...overrides,
  } as unknown as HistoryState;
}

const POSTER = 120;
const renderList = (history: HistoryState, props: Partial<React.ComponentProps<typeof HistoryList>> = {}) =>
  render(<HistoryList history={history} contentWidth={375} gutter={16} wide={false} posterWidth={POSTER} {...props} />);

describe('HistoryList', () => {
  it('while loading: a labelled spinner and no list', async () => {
    await renderList(makeHistory({ isPending: true, items: [] }));
    expect(screen.getByLabelText(HISTORY_COPY.loading)).toBeTruthy();
    expect(screen.queryByTestId('history-list')).toBeNull();
  });

  it('on error: an alert with a Try again button that refetches', async () => {
    const history = makeHistory({ isError: true, items: [] });
    await renderList(history);
    expect(screen.getByRole('alert')).toHaveTextContent(HOME_COPY.errorBody);
    expect(screen.queryByTestId('history-list')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: HOME_COPY.retry }));
    expect(history.refetch).toHaveBeenCalledTimes(1);
  });

  it('lists a row per series, in order, under a "Watch history" list label', async () => {
    await renderList(makeHistory());
    expect(screen.getByTestId('history-list')).toBeTruthy();
    expect(screen.getByLabelText(HISTORY_COPY.listLabel)).toBe(screen.getByTestId('history-list'));
    expect(screen.getByTestId('history-row-open-a')).toBeTruthy();
    expect(screen.getByTestId('history-row-open-b')).toBeTruthy();
    const names = screen.getAllByRole('link').map((node) => String(node.props.accessibilityLabel));
    expect(names[0]).toMatch(/^Alpha, episode 2/);
    expect(names[1]).toMatch(/^Beta, episode 2/);
  });

  it('wires every row to the hook: open, remove, swipe callbacks, focus registration', async () => {
    const history = makeHistory();
    await renderList(history);
    await fireEvent.press(screen.getByTestId('history-row-open-b'));
    expect(history.open).toHaveBeenCalledWith(history.items[1]);
    await fireEvent(screen.getByTestId('history-row-open-a'), 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
    expect(history.remove).toHaveBeenCalledWith('a');
    expect(history.registerRow).toHaveBeenCalledWith('a', expect.anything());
  });

  it('only the open row (history.openId) shows its Remove action', async () => {
    await renderList(makeHistory({ openId: 'b' }));
    expect(screen.getByTestId('history-swipe-remove-b')).toHaveProp('tabIndex', 0);
    expect(screen.getByTestId('history-swipe-remove-a', { includeHiddenElements: true })).toHaveProp('tabIndex', -1);
  });

  it('scrolling closes an open row', async () => {
    const history = makeHistory({ openId: 'a' });
    await renderList(history);
    await fireEvent(screen.getByTestId('history-list'), 'scrollBeginDrag');
    expect(history.closeSwipe).toHaveBeenCalledTimes(1);
  });

  it('with nothing to show: the empty state, and Go to Home goes home', async () => {
    const history = makeHistory({ items: [] });
    await renderList(history);
    expect(screen.getByTestId('history-empty')).toBeTruthy();
    expect(screen.getByRole('heading', { name: HISTORY_COPY.emptyTitle })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: HISTORY_COPY.goHome }));
    expect(history.goHome).toHaveBeenCalledTimes(1);
  });

  describe('row geometry', () => {
    const thumbHeight = Math.round(POSTER / HOME_LAYOUT.posterAspectRatio);
    const rowStyle = () => StyleSheet.flatten(screen.getByTestId('history-row-a').props.style) as { width: number; height: number };

    it('phones: rows are thumb height + the legacy slack', async () => {
      await renderList(makeHistory());
      expect(rowStyle().height).toBe(thumbHeight + (HISTORY_LAYOUT.rowHeight - HISTORY_LAYOUT.thumbHeight));
    });

    it('desktop: its own slack, and rows capped at 720 px inside the gutter', async () => {
      await renderList(makeHistory(), { wide: true, contentWidth: 960, gutter: 24 });
      expect(rowStyle().height).toBe(thumbHeight + (HISTORY_LAYOUT.wideRowHeight - HISTORY_LAYOUT.wideThumbHeight));
      expect(rowStyle().width).toBe(HISTORY_LAYOUT.wideMaxWidth);
    });

    it('desktop in a narrow column: the row shrinks to fit inside the gutters', async () => {
      await renderList(makeHistory(), { wide: true, contentWidth: 500, gutter: 24 });
      expect(rowStyle().width).toBe(452);
    });

    it('phones: rows run the full width', async () => {
      await renderList(makeHistory(), { contentWidth: 360 });
      expect(rowStyle().width).toBe(360);
    });
  });
});
