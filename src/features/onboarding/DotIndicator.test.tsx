import { fireEvent, render, screen } from '@testing-library/react-native';

import { ONBOARDING_COPY, ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { DotIndicator } from '@/features/onboarding/DotIndicator';

describe('DotIndicator', () => {
  it('renders one tab per slide with only the active one selected', async () => {
    await render(<DotIndicator count={3} activeIndex={1} onSelect={jest.fn()} />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(2, 3) })).toBeSelected();
    expect(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(1, 3) })).not.toBeSelected();
  });

  it('draws the active dot as a wider pill', async () => {
    await render(<DotIndicator count={3} activeIndex={1} onSelect={jest.fn()} />);

    expect(screen.getByTestId('onboarding-dot-1')).toHaveStyle({ width: ONBOARDING_LAYOUT.activeDotWidth });
    expect(screen.getByTestId('onboarding-dot-0')).toHaveStyle({ width: ONBOARDING_LAYOUT.dotSize });
  });

  it('reports the pressed dot index', async () => {
    const onSelect = jest.fn();
    await render(<DotIndicator count={3} activeIndex={0} onSelect={onSelect} />);

    await fireEvent.press(screen.getByRole('tab', { name: ONBOARDING_COPY.goToSlideLabel(3, 3) }));

    expect(onSelect).toHaveBeenCalledWith(2);
  });
});
