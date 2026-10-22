import { fireEvent, render, screen } from '@testing-library/react-native';

import { PillButton } from '@/components/PillButton';

describe('PillButton', () => {
  it('exposes radio state', async () => {
    await render(<PillButton role="radio" label="All" selected onPress={jest.fn()} />);

    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('is unchecked by default', async () => {
    await render(<PillButton role="radio" label="Romance" onPress={jest.fn()} />);

    expect(screen.getByRole('radio', { name: 'Romance' })).not.toBeChecked();
  });

  it('renders as a link and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<PillButton role="link" label="Crime" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('link', { name: 'Crime' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
