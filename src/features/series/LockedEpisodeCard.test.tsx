import { fireEvent, render, screen } from '@testing-library/react-native';

import { DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { SAMPLE_EPISODE_PRICE, SERIES_COPY } from '@/constants/series';
import { LockedEpisodeCard } from '@/features/series/LockedEpisodeCard';

describe('LockedEpisodeCard', () => {
  it('is one group named with the episode and the price and balance', async () => {
    await render(<LockedEpisodeCard episode={13} onComingSoon={jest.fn()} />);
    const card = screen.getByTestId('locked-card');
    expect(card).toHaveProp('role', 'group');
    expect(card).toHaveProp(
      'aria-label',
      `EP 13 is locked. ${SAMPLE_EPISODE_PRICE} coins · your balance ${DUMMY_COIN_BALANCE} coins`,
    );
  });

  it('shows the title, the price line and both actions', async () => {
    await render(<LockedEpisodeCard episode={7} onComingSoon={jest.fn()} />);
    expect(screen.getByText('EP 7 is locked')).toBeTruthy();
    expect(screen.getByText(`${SAMPLE_EPISODE_PRICE} coins · your balance ${DUMMY_COIN_BALANCE} coins`)).toBeTruthy();
    expect(screen.getByRole('button', { name: SERIES_COPY.getCoinsAndUnlock })).toBeTruthy();
    expect(screen.getByRole('button', { name: SERIES_COPY.goVip })).toBeTruthy();
  });

  it('payments are toast-only: the card, Get coins & unlock and Go VIP all say "coming soon", nothing else', async () => {
    const onComingSoon = jest.fn();
    await render(<LockedEpisodeCard episode={13} onComingSoon={onComingSoon} />);
    await fireEvent.press(screen.getByTestId('locked-card-surface', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.getCoinsAndUnlock }));
    await fireEvent.press(screen.getByRole('button', { name: SERIES_COPY.goVip }));
    expect(onComingSoon).toHaveBeenCalledTimes(3);
  });

  it('the whole-card press target is not a separate screen-reader stop (the two buttons are)', async () => {
    await render(<LockedEpisodeCard episode={13} onComingSoon={jest.fn()} />);
    expect(screen.queryAllByRole('button')).toHaveLength(2);
  });

  it('hands its node to the caller to move focus to (desktop, playback reaching a locked episode)', async () => {
    const cardRef = { current: null as unknown };
    await render(<LockedEpisodeCard episode={13} onComingSoon={jest.fn()} cardRef={cardRef as never} />);
    expect(cardRef.current).not.toBeNull();
  });
});
