import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlatList, View } from 'react-native';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { ForYouFeedList } from '@/features/for-you/ForYouFeedList';

const H = 800;

function list(activeIndex: number, onActiveIndexChange = jest.fn()) {
  return (
    <ForYouFeedList
      estimatedSize={{ width: 375, height: H }}
      pageCount={10}
      activeIndex={activeIndex}
      reducedMotion={false}
      keyForPage={(index) => `p${index}`}
      renderPage={(index) => <View testID={`page-${index}`} />}
      onActiveIndexChange={onActiveIndexChange}
    />
  );
}

describe('ForYouFeedList (shared with the 3.2 Player)', () => {
  let scrollTo: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset');
  });
  afterEach(() => {
    scrollTo.mockRestore();
    jest.useRealTimers();
  });

  it('opens on any page (initialScrollIndex) — the Player starts on the saved episode', async () => {
    await render(list(7));
    expect(screen.getByTestId('page-7')).toBeTruthy();
    expect(screen.queryByTestId('page-0')).toBeNull();
  });

  it('finishes a smooth move that never ran, without animation, after the safety timeout', async () => {
    const view = await render(list(0));
    await view.rerender(list(1));
    expect(scrollTo).toHaveBeenLastCalledWith({ offset: H, animated: true });
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.programmaticScrollMs));
    expect(scrollTo).toHaveBeenLastCalledWith({ offset: H, animated: false });
  });

  it('…but not when the list moved meanwhile (the smooth scroll ran, or the viewer swiped)', async () => {
    const onChange = jest.fn();
    const view = await render(list(0, onChange));
    await view.rerender(list(1, onChange));
    scrollTo.mockClear();
    await fireEvent.scroll(screen.getByTestId('for-you-feed-scroller'), {
      nativeEvent: { contentOffset: { x: 0, y: 3 * H }, contentSize: { width: 375, height: H * 10 }, layoutMeasurement: { width: 375, height: H } },
    });
    await act(async () => jest.advanceTimersByTime(FOR_YOU_TIMING.programmaticScrollMs));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
