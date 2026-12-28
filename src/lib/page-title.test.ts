import { pageTitle, titleForPathname } from '@/lib/page-title';

describe('titleForPathname', () => {
  it.each([
    ['/', 'OnStarTV'],
    ['/home', 'Home · OnStarTV'],
    ['/search', 'Search · OnStarTV'],
    ['/my-list/', 'My List · OnStarTV'],
    ['/series/abc', 'Series · OnStarTV'],
    ['/genre/romance', 'Genre · OnStarTV'],
    ['/player/abc', 'Watch · OnStarTV'],
    ['/nope', 'Page not found · OnStarTV'],
  ])('%s → %s', (path, title) => {
    expect(titleForPathname(path)).toBe(title);
  });

  it('pageTitle appends the app name', () => {
    expect(pageTitle('Return of the Heiress')).toBe('Return of the Heiress · OnStarTV');
  });
});
