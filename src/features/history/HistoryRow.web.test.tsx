import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';

import { HISTORY_COPY } from '@/constants/history';
import { historyItemFrom } from '@/features/history/history';
import { makeSeries } from '@/test-utils/series';

/**
 * HistoryRow reads `Platform.OS` once, when it loads. Load it as "web" here, then put the platform back.
 */
let HistoryRow: typeof import('@/features/history/HistoryRow').HistoryRow;
beforeAll(() => {
  const restore = jest.replaceProperty(Platform, 'OS', 'web');
  // First load of this file's module registry, so `isWeb` is read as true.
  HistoryRow = (require('@/features/history/HistoryRow') as typeof import('@/features/history/HistoryRow')).HistoryRow;
  restore.restore();
});

const item = historyItemFrom({
  series: makeSeries({ id: 'a', title: 'Monsoon Hearts' }),
  lastWatched: { seriesId: 'a', number: 12 },
  positionSeconds: 10,
  durationSeconds: 60,
  updatedAt: '2026-10-09T10:00:00.000Z',
});

async function renderRow() {
  const onRemove = jest.fn();
  const onOpen = jest.fn();
  await render(
    <HistoryRow
      item={item}
      now={new Date('2026-10-09T12:00:00.000Z')}
      width={720}
      padding={12}
      thumbWidth={60}
      thumbHeight={100}
      rowHeight={120}
      isOpen={false}
      onOpenChange={jest.fn()}
      onSwipeStart={jest.fn()}
      onOpen={onOpen}
      onRemove={onRemove}
      reducedMotion
      rowRef={jest.fn()}
    />,
  );
  return { onRemove, onOpen };
}

const removeButton = () => screen.getByRole('button', { name: HISTORY_COPY.removeButtonLabel('Monsoon Hearts') });
const opacityOf = (node: { props: { style?: unknown } }) => {
  const style = node.props.style;
  return (StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false, hovered: false }) : (style as never)) as { opacity: number }).opacity;
};

describe('HistoryRow on web (5.2-F)', () => {
  it('has a Remove button named for the series that removes the series', async () => {
    const { onRemove } = await renderRow();
    await fireEvent.press(removeButton());
    expect(onRemove).toHaveBeenCalledWith('a');
  });

  it('shows the Remove button only while the pointer is on the row or focus is in it', async () => {
    await renderRow();
    const button = screen.getByTestId('history-remove-a');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(0);

    await fireEvent(screen.getByTestId('history-row-open-a'), 'hoverIn');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(1);
    await fireEvent(screen.getByTestId('history-row-open-a'), 'hoverOut');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(0);

    await fireEvent(screen.getByTestId('history-row-open-a'), 'focus');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(1);
    await fireEvent(screen.getByTestId('history-row-open-a'), 'blur');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(0);

    // The button itself keeps it visible (keyboard Tab to it).
    await fireEvent(button, 'focus');
    expect(opacityOf(screen.getByTestId('history-remove-a'))).toBe(1);
  });

  it('Delete and Backspace on the focused row remove it; other keys do not', async () => {
    const { onRemove } = await renderRow();
    const row = screen.getByTestId('history-row-open-a');
    const preventDefault = jest.fn();
    await fireEvent(row, 'keyDown', { key: 'Enter', preventDefault });
    await fireEvent(row, 'keyDown', { key: 'Escape', preventDefault });
    expect(onRemove).not.toHaveBeenCalled();

    await fireEvent(row, 'keyDown', { key: 'Delete', preventDefault });
    await fireEvent(row, 'keyDown', { key: 'Backspace', preventDefault });
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(onRemove).toHaveBeenCalledWith('a');
    expect(preventDefault).toHaveBeenCalledTimes(2);
  });

  it('the row still opens on press', async () => {
    const { onOpen } = await renderRow();
    await fireEvent.press(screen.getByTestId('history-row-open-a'));
    expect(onOpen).toHaveBeenCalledWith(item);
  });
});
