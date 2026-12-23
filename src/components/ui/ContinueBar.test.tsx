import { fireEvent, render, screen } from '@testing-library/react-native';

import { ContinueBar } from '@/components/ui/ContinueBar';
import { HOME_COPY } from '@/constants/home';

const base = { seriesTitle: 'Moonrise', episode: 3, progress: 0.4 };

describe('ContinueBar', () => {
  it('renders no × without onDismiss', async () => {
    await render(<ContinueBar {...base} onPress={jest.fn()} />);
    expect(screen.queryByRole('button', { name: HOME_COPY.dismissContinue })).toBeNull();
  });

  it('dismisses with the × without triggering resume', async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    await render(<ContinueBar {...base} onPress={onPress} onDismiss={onDismiss} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss continue watching' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('still resumes from the bar itself', async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    await render(<ContinueBar {...base} onPress={onPress} onDismiss={onDismiss} />);
    await fireEvent.press(screen.getByRole('button', { name: /^Continue watching Moonrise/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
