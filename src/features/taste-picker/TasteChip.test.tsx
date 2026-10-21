import { fireEvent, render, screen } from '@testing-library/react-native';

import { TasteChip } from '@/features/taste-picker/TasteChip';

describe('TasteChip', () => {
  it('exposes its selected state as a checkbox', async () => {
    await render(<TasteChip label="Romance" selected onToggle={jest.fn()} />);

    expect(screen.getByRole('checkbox', { name: 'Romance' })).toBeChecked();
  });

  it('reports an unselected chip as unchecked', async () => {
    await render(<TasteChip label="Romance" selected={false} onToggle={jest.fn()} />);

    expect(screen.getByRole('checkbox', { name: 'Romance' })).not.toBeChecked();
  });

  it('calls onToggle when pressed', async () => {
    const onToggle = jest.fn();
    await render(<TasteChip label="Romance" selected={false} onToggle={onToggle} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Romance' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('ignores presses while disabled', async () => {
    const onToggle = jest.fn();
    await render(<TasteChip label="Romance" selected={false} onToggle={onToggle} disabled />);

    const chip = screen.getByRole('checkbox', { name: 'Romance' });
    await fireEvent.press(chip);

    expect(chip).toBeDisabled();
    expect(onToggle).not.toHaveBeenCalled();
  });
});
