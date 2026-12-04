import { DATA_SAVER_CAP, SETTINGS_COLUMNS, SETTINGS_COPY, SETTINGS_DEFAULTS, VIDEO_QUALITIES } from '@/constants/settings';
import type { AppSettings, EffectiveQuality, NetworkKind, SettingKey, VideoQuality } from '@/types/settings';

export function isVideoQuality(value: unknown): value is VideoQuality {
  return VIDEO_QUALITIES.some((option) => option.id === value);
}

export function qualityLabel(quality: VideoQuality): string {
  return VIDEO_QUALITIES.find((option) => option.id === quality)?.label ?? quality;
}

/** Higher is sharper; Auto counts as the best (it may pick anything). */
function qualityRank(quality: VideoQuality): number {
  return quality === 'auto' ? Number.POSITIVE_INFINITY : Number.parseInt(quality, 10);
}

/** Data saver lowers anything above 480p, on mobile data only (6.2-E). Wi-Fi, web and unknown: no cap. */
export function effectiveQuality(setting: VideoQuality, dataSaver: boolean, network: NetworkKind): EffectiveQuality {
  if (dataSaver && network === 'cellular' && qualityRank(setting) > qualityRank(DATA_SAVER_CAP)) {
    return { quality: DATA_SAVER_CAP, capped: true };
  }
  return { quality: setting, capped: false };
}

/** The Video quality row: "Auto", or "Auto · 480p on mobile data" while Data saver is on (6.2-E). */
export function videoQualityValue(setting: VideoQuality, dataSaver: boolean): string {
  const label = qualityLabel(setting);
  return dataSaver && qualityRank(setting) > qualityRank(DATA_SAVER_CAP) ? SETTINGS_COPY.capped(label) : label;
}

/**
 * Reads settings from anything stored or fetched: known values are kept, anything missing or of the
 * wrong type falls back to the default. Takes either app keys (device storage) or column names (profile row).
 */
export function parseSettings(raw: unknown, keys: 'app' | 'columns' = 'app'): AppSettings {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const read = (key: SettingKey) => source[keys === 'app' ? key : SETTINGS_COLUMNS[key]];
  const flag = (key: Exclude<SettingKey, 'videoQuality'>) => {
    const value = read(key);
    return typeof value === 'boolean' ? value : SETTINGS_DEFAULTS[key];
  };
  const quality = read('videoQuality');
  return {
    autoplayNext: flag('autoplayNext'),
    videoQuality: isVideoQuality(quality) ? quality : SETTINGS_DEFAULTS.videoQuality,
    dataSaver: flag('dataSaver'),
    notifyNewEpisodes: flag('notifyNewEpisodes'),
    notifyRewards: flag('notifyRewards'),
  };
}

/** "Version 1.0.0" from the app config (6.2-L); the fallback only if the config has none. */
export function versionLine(version: string | null | undefined, fallback: string): string {
  const trimmed = version?.trim();
  return SETTINGS_COPY.version(trimmed ? trimmed : fallback);
}

/** Guests and no session see Sign in instead of Log out; only no session hides Delete account (6.2-J, K). */
export function accountKind(session: { user: { is_anonymous?: boolean } } | null): 'signedIn' | 'guest' | 'none' {
  if (!session) return 'none';
  return session.user.is_anonymous ? 'guest' : 'signedIn';
}
