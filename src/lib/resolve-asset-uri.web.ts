import { getAssetByID } from '@react-native/assets-registry/registry';

import type { VideoAsset } from '@/types/for-you';

/**
 * Web: turn a bundled file (`require('…mp4')`, a registry id) into a URL the `<video>` tag can
 * load. Same rule expo-video uses on web. URLs pass through unchanged.
 */
export function resolveAssetUri(asset: VideoAsset): string | null {
  if (typeof asset === 'string') return asset;
  const entry = getAssetByID(asset);
  if (!entry) return null;
  const extension = entry.type ? `.${entry.type}` : '';
  const path = __DEV__
    ? `${entry.httpServerLocation}/${entry.name}${extension}`
    : `${entry.httpServerLocation.replace(/\.\.\//g, '_')}/${entry.name}${extension}`;
  const url = new URL(path, 'https://onstar.invalid');
  return url.pathname;
}
