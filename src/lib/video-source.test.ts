import {
  DEFAULT_VIDEO_BASE_URL,
  episodeVideoUrl,
  localVideoBaseUrl,
  REFERENCE_VIDEO_FILES,
  referenceClipIndex,
  videoBaseUrl,
} from '@/lib/video-source';

describe('videoBaseUrl (3.1-F)', () => {
  it('uses the env value, without a trailing slash', () => {
    expect(videoBaseUrl('http://192.168.1.20:8090/')).toBe('http://192.168.1.20:8090');
    expect(videoBaseUrl('  https://cdn.example.com/videos//  ')).toBe('https://cdn.example.com/videos');
  });

  it('falls back to the local server when the env value is missing or blank (web: no dev host)', () => {
    expect(videoBaseUrl(undefined, undefined)).toBe(DEFAULT_VIDEO_BASE_URL);
    expect(videoBaseUrl('', undefined)).toBe(DEFAULT_VIDEO_BASE_URL);
    expect(videoBaseUrl('   ', undefined)).toBe(DEFAULT_VIDEO_BASE_URL);
  });

  it('phones in development: uses the PC address Expo Go connects to, on the video port', () => {
    expect(videoBaseUrl(undefined, '192.168.1.33:8081')).toBe('http://192.168.1.33:8090');
    expect(videoBaseUrl('', '10.0.2.2:8081')).toBe('http://10.0.2.2:8090');
  });

  it('the env value still wins over the dev host', () => {
    expect(videoBaseUrl('http://192.168.1.20:8090', '192.168.1.33:8081')).toBe('http://192.168.1.20:8090');
  });

  it('reads EXPO_PUBLIC_VIDEO_BASE_URL by default (unset in tests → a local fallback)', () => {
    expect(videoBaseUrl()).toMatch(/^http:\/\/[^/]+:8090$/);
  });
});

describe('localVideoBaseUrl', () => {
  it('keeps the host, drops the Metro port and any path', () => {
    expect(localVideoBaseUrl('192.168.1.33:8081')).toBe('http://192.168.1.33:8090');
    expect(localVideoBaseUrl('192.168.1.33:8081/--/player')).toBe('http://192.168.1.33:8090');
    expect(localVideoBaseUrl('my-pc.local')).toBe('http://my-pc.local:8090');
  });

  it('returns null without a host', () => {
    expect(localVideoBaseUrl(undefined)).toBeNull();
    expect(localVideoBaseUrl('')).toBeNull();
    expect(localVideoBaseUrl('  ')).toBeNull();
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
    expect(episodeVideoUrl('x', 1).startsWith(`${videoBaseUrl()}/`)).toBe(true);
  });
});
