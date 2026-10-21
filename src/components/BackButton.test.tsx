import { fireEvent, render, screen } from '@testing-library/react-native';

import { BackButton } from '@/components/BackButton';

describe('BackButton', () => {
  it('is a labelled button with a decorative chevron', async () => {
    await render(<BackButton label="Go back" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Go back' })).toBeTruthy();
  });

  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<BackButton label="Go back" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
