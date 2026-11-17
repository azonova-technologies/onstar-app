import { catalogueSource } from '@/lib/catalogue-source';
import { streamCustomerCode, streamHlsUrl } from '@/lib/stream';
import { episodePlayUrl } from '@/lib/video-source';

describe('streamHlsUrl', () => {
  it('builds the playlist URL from the customer code and video id', () => {
    expect(streamHlsUrl('abc123', 'ak29')).toBe('https://customer-ak29.cloudflarestream.com/abc123/manifest/video.m3u8');
  });

  it('is null without a video id or a customer code', () => {
    expect(streamHlsUrl(null, 'ak29')).toBeNull();
    expect(streamHlsUrl('abc123', null)).toBeNull();
  });

  it('accepts the code pasted as the whole host', () => {
    expect(streamCustomerCode('customer-ak29.cloudflarestream.com')).toBe('ak29');
    expect(streamCustomerCode('  ')).toBeNull();
  });

  it('is null when no customer code is configured', () => {
    const before = process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE;
    delete process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE;
    try {
      expect(streamCustomerCode(undefined)).toBeNull();
    } finally {
      if (before !== undefined) process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE = before;
    }
  });
});

describe('catalogueSource', () => {
  it('follows an explicit value and runs Jest on the sample data when unset', () => {
    expect(catalogueSource('live')).toBe('live');
    expect(catalogueSource(' MOCK ')).toBe('mock');
    expect(catalogueSource(undefined)).toBe('mock');
  });

  it('keeps Jest on the sample data when the environment says live (as in CI)', () => {
    const before = process.env.EXPO_PUBLIC_CATALOGUE_SOURCE;
    process.env.EXPO_PUBLIC_CATALOGUE_SOURCE = 'live';
    try {
      expect(catalogueSource()).toBe('mock');
    } finally {
      if (before === undefined) delete process.env.EXPO_PUBLIC_CATALOGUE_SOURCE;
      else process.env.EXPO_PUBLIC_CATALOGUE_SOURCE = before;
    }
  });
});

describe('episodePlayUrl', () => {
  it('plays a reference clip in sample mode when the episode has no Stream video', () => {
    expect(episodePlayUrl('ceo-secret-bride', 1)).toContain('.mp4');
  });
});
