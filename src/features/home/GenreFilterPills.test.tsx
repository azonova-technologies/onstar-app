import { fireEvent, render, screen } from '@testing-library/react-native';

import { HOME_COPY } from '@/constants/home';
import { GENRES } from '@/constants/taste-picker';
import { GenreFilterPills } from '@/features/home/GenreFilterPills';

describe('GenreFilterPills', () => {
  it('is a named radio group: All plus every genre', async () => {
    await render(<GenreFilterPills selected="all" onSelect={jest.fn()} gutter={16} />);

    expect(screen.getByTestId('genre-filter')).toHaveProp('aria-label', HOME_COPY.genreFilterLabel);
    expect(screen.getAllByRole('radio')).toHaveLength(GENRES.length + 1);
    expect(screen.getByRole('radio', { name: HOME_COPY.allGenres })).toBeChecked();
  });

  it('marks the selected genre', async () => {
    await render(<GenreFilterPills selected="crime" onSelect={jest.fn()} gutter={16} />);

    expect(screen.getByRole('radio', { name: 'Crime' })).toBeChecked();
    expect(screen.getByRole('radio', { name: HOME_COPY.allGenres })).not.toBeChecked();
  });

  it('reports the picked filter', async () => {
    const onSelect = jest.fn();
    await render(<GenreFilterPills selected="all" onSelect={onSelect} gutter={16} />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Thriller' }));
    await fireEvent.press(screen.getByRole('radio', { name: HOME_COPY.allGenres }));

    expect(onSelect.mock.calls).toEqual([['thriller'], ['all']]);
  });
});
