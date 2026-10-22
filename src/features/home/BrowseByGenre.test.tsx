import { fireEvent, render, screen } from '@testing-library/react-native';

import { HOME_COPY } from '@/constants/home';
import { GENRES } from '@/constants/taste-picker';
import { BrowseByGenre } from '@/features/home/BrowseByGenre';

describe('BrowseByGenre', () => {
  it('lists every genre as a link', async () => {
    const onOpenGenre = jest.fn();
    await render(<BrowseByGenre gutter={16} onOpenGenre={onOpenGenre} />);

    expect(screen.getByRole('heading', { name: HOME_COPY.browseByGenre })).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(GENRES.length);

    await fireEvent.press(screen.getByRole('link', { name: 'Historical' }));
    expect(onOpenGenre).toHaveBeenCalledWith('historical');
  });
});
