import { isHlsUrl, webSourceMode } from '@/lib/hls-source';

const HLS = 'https://customer-abc.cloudflarestream.com/uid123/manifest/video.m3u8';
const MP4 = 'http://localhost:8090/clip.mp4';

describe('isHlsUrl', () => {
  it('matches playlists, with or without a query, and not files', () => {
    expect(isHlsUrl(HLS)).toBe(true);
    expect(isHlsUrl(`${HLS}?token=1`)).toBe(true);
    expect(isHlsUrl('https://x.test/a.M3U8')).toBe(true);
    expect(isHlsUrl(MP4)).toBe(false);
  });
});

describe('webSourceMode', () => {
  it('uses the URL as is where the browser plays HLS natively', () => {
    expect(webSourceMode(HLS, { nativeHls: true, hlsJs: true })).toBe('direct');
  });
  it('uses hls.js for HLS without native support', () => {
    expect(webSourceMode(HLS, { nativeHls: false, hlsJs: true })).toBe('hls-js');
  });
  it('plays an mp4 directly whatever the HLS support', () => {
    expect(webSourceMode(MP4, { nativeHls: false, hlsJs: false })).toBe('direct');
    expect(webSourceMode(MP4, { nativeHls: false, hlsJs: true })).toBe('direct');
  });
  it('is unsupported for HLS with neither native HLS nor Media Source Extensions', () => {
    expect(webSourceMode(HLS, { nativeHls: false, hlsJs: false })).toBe('unsupported');
  });
  it('treats no source as direct (the player already shows its own missing state)', () => {
    expect(webSourceMode(null, { nativeHls: false, hlsJs: false })).toBe('direct');
  });
});
