import { SETTINGS_COPY, SETTINGS_DEFAULTS, VIDEO_QUALITIES } from '@/constants/settings';
import {
  accountKind,
  effectiveQuality,
  isVideoQuality,
  parseSettings,
  qualityLabel,
  versionLine,
  videoQualityValue,
} from '@/features/settings/settings';
import { networkKindOf } from '@/hooks/use-network-kind';
import { NetworkStateType } from '@/test-support/expo-network-mock';
import type { NetworkKind, VideoQuality } from '@/types/settings';

describe('settings rules (6.2)', () => {
  it('defaults match the wireframe: autoplay, both notifications on; Data saver off; Auto', () => {
    expect(SETTINGS_DEFAULTS).toEqual({
      autoplayNext: true,
      videoQuality: 'auto',
      dataSaver: false,
      notifyNewEpisodes: true,
      notifyRewards: true,
    });
  });

  it('lists Auto / 1080p / 720p / 480p and knows their labels (6.2-D)', () => {
    expect(VIDEO_QUALITIES.map((option) => option.label)).toEqual(['Auto', '1080p', '720p', '480p']);
    expect(qualityLabel('auto')).toBe('Auto');
    expect(isVideoQuality('720p')).toBe(true);
    expect(isVideoQuality('4k')).toBe(false);
  });

  describe('effectiveQuality (6.2-E)', () => {
    const networks: NetworkKind[] = ['cellular', 'wifi', 'other', 'unknown'];
    const qualities: VideoQuality[] = ['auto', '1080p', '720p', '480p'];

    it.each(qualities.flatMap((quality) => networks.map((network) => [quality, network] as const)))(
      'Data saver off: %s on %s stays as chosen',
      (quality, network) => {
        expect(effectiveQuality(quality, false, network)).toEqual({ quality, capped: false });
      },
    );

    it.each(['auto', '1080p', '720p'] as const)('Data saver on mobile data caps %s at 480p', (quality) => {
      expect(effectiveQuality(quality, true, 'cellular')).toEqual({ quality: '480p', capped: true });
    });

    it('480p on mobile data is not "capped"', () => {
      expect(effectiveQuality('480p', true, 'cellular')).toEqual({ quality: '480p', capped: false });
    });

    it.each(['wifi', 'other', 'unknown'] as const)('Data saver never caps on %s (web reads unknown)', (network) => {
      expect(effectiveQuality('auto', true, network)).toEqual({ quality: 'auto', capped: false });
    });
  });

  it('the Video quality row says the cap while Data saver is on', () => {
    expect(videoQualityValue('auto', false)).toBe('Auto');
    expect(videoQualityValue('auto', true)).toBe('Auto · 480p on mobile data');
    expect(videoQualityValue('1080p', true)).toBe('1080p · 480p on mobile data');
    expect(videoQualityValue('480p', true)).toBe('480p');
  });

  describe('parseSettings', () => {
    it('reads app keys and keeps known values', () => {
      expect(
        parseSettings({ autoplayNext: false, videoQuality: '720p', dataSaver: true, notifyNewEpisodes: false, notifyRewards: false }),
      ).toEqual({ autoplayNext: false, videoQuality: '720p', dataSaver: true, notifyNewEpisodes: false, notifyRewards: false });
    });

    it('reads profile columns', () => {
      expect(
        parseSettings(
          { autoplay_next: false, video_quality: '480p', data_saver: true, notify_new_episodes: true, notify_rewards: false },
          'columns',
        ),
      ).toEqual({ autoplayNext: false, videoQuality: '480p', dataSaver: true, notifyNewEpisodes: true, notifyRewards: false });
    });

    it.each([null, undefined, 'x', 3, []])('falls back to the defaults for %p', (raw) => {
      expect(parseSettings(raw)).toEqual(SETTINGS_DEFAULTS);
    });

    it('replaces unknown or wrongly typed fields one by one', () => {
      expect(parseSettings({ autoplayNext: 'no', videoQuality: '4k', dataSaver: true })).toEqual({
        ...SETTINGS_DEFAULTS,
        dataSaver: true,
      });
    });
  });

  it('builds the version line, with a fallback (6.2-L)', () => {
    expect(versionLine('1.2.3', '1.0.0')).toBe('Version 1.2.3');
    expect(versionLine(' ', '1.0.0')).toBe('Version 1.0.0');
    expect(versionLine(undefined, '1.0.0')).toBe('Version 1.0.0');
  });

  it('tells signed-in, guest and no session apart (6.2-J)', () => {
    expect(accountKind(null)).toBe('none');
    expect(accountKind({ user: { is_anonymous: true } })).toBe('guest');
    expect(accountKind({ user: { is_anonymous: false } })).toBe('signedIn');
    expect(accountKind({ user: {} })).toBe('signedIn');
  });

  it('announcement and failure copy', () => {
    expect(SETTINGS_COPY.toggled('Data saver', true)).toBe('Data saver on');
    expect(SETTINGS_COPY.toggled('Data saver', false)).toBe('Data saver off');
    expect(SETTINGS_COPY.saveFailed('Data saver')).toBe('Couldn’t save Data saver. Please try again.');
  });

  it('maps expo-network types to what Data saver needs', () => {
    expect(networkKindOf(NetworkStateType.CELLULAR as never)).toBe('cellular');
    expect(networkKindOf(NetworkStateType.WIFI as never)).toBe('wifi');
    expect(networkKindOf(NetworkStateType.ETHERNET as never)).toBe('other');
    expect(networkKindOf(NetworkStateType.UNKNOWN as never)).toBe('unknown');
    expect(networkKindOf(undefined)).toBe('unknown');
  });
});
