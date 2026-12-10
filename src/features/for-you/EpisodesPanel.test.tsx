import { render, screen } from '@testing-library/react-native';

import { EpisodesPanel } from '@/features/for-you/EpisodesPanel';
import { makeSeries } from '@/test-utils/series';

// The phone bottom sheet pulls in gesture-handler; these tests cover the desktop side panel only.
jest.mock('@/components/ui/Sheet', () => ({ Sheet: () => null }));

function escape() {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key: 'Escape' });
  return event;
}

describe('EpisodesPanel, desktop side panel', () => {
  it('closes on Esc and marks the key handled, so the For You pop-up underneath stays open', async () => {
    const target = new EventTarget();
    const onClose = jest.fn();
    await render(<EpisodesPanel series={makeSeries({ title: 'Bride' })} wide onClose={onClose} onSelect={jest.fn()} keyTarget={target} />);
    expect(screen.getByLabelText('Episodes · Bride')).toBeTruthy();

    const event = escape();
    target.dispatchEvent(event);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('ignores Esc while closed, and other keys while open', async () => {
    const target = new EventTarget();
    const onClose = jest.fn();
    const { rerender } = await render(<EpisodesPanel series={null} wide onClose={onClose} onSelect={jest.fn()} keyTarget={target} />);
    target.dispatchEvent(escape());
    expect(onClose).not.toHaveBeenCalled();

    await rerender(<EpisodesPanel series={makeSeries()} wide onClose={onClose} onSelect={jest.fn()} keyTarget={target} />);
    const other = new Event('keydown');
    Object.assign(other, { key: 'Enter' });
    target.dispatchEvent(other);
    expect(onClose).not.toHaveBeenCalled();
  });
});
