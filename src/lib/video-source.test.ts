import {
  DEFAULT_VIDEO_BASE_URL,
  episodeVideoUrl,
  REFERENCE_VIDEO_FILES,
  referenceClipIndex,
  videoBaseUrl,
} from '@/lib/video-source';

describe('videoBaseUrl (3.1-F)', () => {
  it('uses the env value, without a trailing slash', () => {
    expect(videoBaseUrl('http://192.168.1.20:8090/')).toBe('http://192.168.1.20:8090');
    expect(videoBaseUrl('  https://cdn.example.com/videos//  ')).toBe('https://cdn.example.com/videos');
  });

  it('falls back to the local server when the env value is missing or blank', () => {
    expect(videoBaseUrl(undefined)).toBe(DEFAULT_VIDEO_BASE_URL);
    expect(videoBaseUrl('')).toBe(DEFAULT_VIDEO_BASE_URL);
    expect(videoBaseUrl('   ')).toBe(DEFAULT_VIDEO_BASE_URL);
  });

  it('reads EXPO_PUBLIC_VIDEO_BASE_URL by default (unset in tests → fallback)', () => {
    expect(videoBaseUrl()).toBe(DEFAULT_VIDEO_BASE_URL);
  });
});

describe('episodeVideoUrl', () => {
  const base = 'http://pc:8090';

  it('maps episodes to the clips cyclically', () => {
    const urls = [1, 2, 3, 4].map((episode) => episodeVideoUrl('ceo-secret-bride', episode, base));
    expect(urls[0]).not.toBe(urls[1]);
    expect(urls[0]).toBe(urls[2]);
    expect(urls[1]).toBe(urls[3]);
    for (const url of urls) {
      expect(REFERENCE_VIDEO_FILES.map((file) => `${base}/${encodeURIComponent(file)}`)).toContain(url);
    }
  });

  it('is stable for the same series and episode', () => {
    expect(episodeVideoUrl('a', 7, base)).toBe(episodeVideoUrl('a', 7, base));
  });

  it('works with any number of files, and treats bad episode numbers as EP 1', () => {
    const files = ['a.mp4', 'b.mp4', 'c.mp4'];
    const indexes = [1, 2, 3, 4].map((episode) => referenceClipIndex('x', episode, files.length));
    expect(new Set(indexes.slice(0, 3)).size).toBe(3);
    expect(indexes[3]).toBe(indexes[0]);
    expect(referenceClipIndex('x', 0, 3)).toBe(referenceClipIndex('x', 1, 3));
    expect(episodeVideoUrl('x', 1, base, ['only one.mp4'])).toBe(`${base}/only%20one.mp4`);
  });

  it('uses the default base when none is passed', () => {
    expect(episodeVideoUrl('x', 1).startsWith(`${DEFAULT_VIDEO_BASE_URL}/`)).toBe(true);
  });
});
