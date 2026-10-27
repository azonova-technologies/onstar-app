import { render } from '@testing-library/react-native';

import WatchRedirect from '@/app/watch/[seriesId]';
import { playerHref } from '@/constants/routes';

const mockRedirect = jest.fn((_props: { href: unknown }) => null);
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  Redirect: (props: { href: unknown }) => mockRedirect(props),
  useLocalSearchParams: () => mockParams,
}));

describe('/watch/[seriesId] (3.1-U)', () => {
  it('sends old 2.2 links to /player/[id]?ep=N', async () => {
    mockParams = { seriesId: 'ceo-secret-bride', episode: '7' };
    await render(<WatchRedirect />);
    expect(mockRedirect).toHaveBeenLastCalledWith({ href: playerHref('ceo-secret-bride', 7) });
  });

  it('defaults a missing or broken episode to EP 1', async () => {
    mockParams = { seriesId: 'x', episode: 'abc' };
    await render(<WatchRedirect />);
    expect(mockRedirect).toHaveBeenLastCalledWith({ href: playerHref('x', 1) });
  });
});
