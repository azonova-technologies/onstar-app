import { pageTitle, titleForPathname } from '@/lib/page-title';

describe('titleForPathname', () => {
  it.each([
    ['/', 'OnStar TV'],
    ['/home', 'Home · OnStar TV'],
    ['/search', 'Search · OnStar TV'],
    ['/my-list/', 'My List · OnStar TV'],
    ['/series/abc', 'Series · OnStar TV'],
    ['/genre/romance', 'Genre · OnStar TV'],
    ['/player/abc', 'Watch · OnStar TV'],
    ['/nope', 'Page not found · OnStar TV'],
  ])('%s → %s', (path, title) => {
    expect(titleForPathname(path)).toBe(title);
  });

  it('pageTitle appends the app name', () => {
    expect(pageTitle('Return of the Heiress')).toBe('Return of the Heiress · OnStar TV');
  });
});
