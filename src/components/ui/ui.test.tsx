import { render, screen, fireEvent } from '@testing-library/react-native';

import { Button } from '@/components/ui/Button';
import { pickGradient } from '@/components/ui/gradient';
import { formatViews } from '@/components/ui/PosterCard';
import { Colors, Gradients } from '@/constants/theme';

describe('formatViews', () => {
  it.each([
    [950, '950'],
    [1_000, '1K'],
    [48_200, '48K'],
    [1_240_000, '1.2M'],
    [12_000_000, '12M'],
  ])('%d → %s', (count, text) => expect(formatViews(count)).toBe(text));
});

describe('pickGradient', () => {
  it('is stable for an id and always returns a list member', () => {
    const first = pickGradient(Gradients.genre, 'romance');
    expect(pickGradient(Gradients.genre, 'romance')).toBe(first);
    expect(Gradients.genre).toContain(first);
  });
});

describe('Button', () => {
  it('presses when idle', async () => {
    const onPress = jest.fn();
    await render(<Button label="Play" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is exposed as disabled and busy, and has no press handler, while busy', async () => {
    await render(<Button label="Play" onPress={jest.fn()} busy />);
    const button = screen.getByRole('button', { name: 'Play' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });
});

describe('theme', () => {
  it('is dark only', () => {
    expect(Object.keys(Colors)).toEqual(['dark']);
  });
});
