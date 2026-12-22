import { pageTitle, titleForPathname } from '@/lib/page-title';

describe('titleForPathname', () => {
  it.each([
    ['/', 'OnStar'],
    ['/home', 'Home · OnStar'],
    ['/search', 'Search · OnStar'],
    ['/my-list/', 'My List · OnStar'],
    ['/series/abc', 'Series · OnStar'],
    ['/genre/romance', 'Genre · OnStar'],
    ['/player/abc', 'Watch · OnStar'],
    ['/nope', 'Page not found · OnStar'],
  ])('%s → %s', (path, title) => {
    expect(titleForPathname(path)).toBe(title);
  });

  it('pageTitle appends the app name', () => {
    expect(pageTitle('Return of the Heiress')).toBe('Return of the Heiress · OnStar');
  });
});
