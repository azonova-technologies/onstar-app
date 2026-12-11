import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { PagedTrack } from '@/components/PagedTrack';

const pages = (index: number) => (
  <PagedTrack index={index} width={300} height={500} enabled onStep={jest.fn()} renderPage={(page, active) => <Text>{`page ${page}${active ? ' (active)' : ''}`}</Text>} />
);

describe('PagedTrack', () => {
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true));
  afterEach(() => jest.restoreAllMocks());

  it('draws only the current page, and moves to the next when the index changes', async () => {
    const view = await render(pages(0));
    await act(async () => {});
    expect(screen.getByText('page 0 (active)')).toBeTruthy();
    expect(screen.queryByText(/page 1/, { includeHiddenElements: true })).toBeNull();

    await view.rerender(pages(1));
    await act(async () => {});
    expect(screen.getByText('page 1 (active)')).toBeTruthy();
    expect(screen.queryByText(/page 0/, { includeHiddenElements: true })).toBeNull();
  });
});
