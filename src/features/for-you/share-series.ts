import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';

import { FOR_YOU_COPY } from '@/constants/for-you';
import type { ShareResult } from '@/types/for-you';
import type { Series } from '@/types/home';

const seriesPath = (seriesId: string) => `/series/${encodeURIComponent(seriesId)}`;

/**
 * Web: this site's own address. Native: an app link (`onstar://series/…`; `exp://…` in Expo Go)
 * until the app has a public web domain to point to.
 */
export function seriesShareUrl(seriesId: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}${seriesPath(seriesId)}`;
  return Linking.createURL(seriesPath(seriesId));
}

type WebShareNavigator = {
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

/** Last resort when the Clipboard API is missing or blocked (embedded browsers, http pages). */
export type LegacyCopy = (text: string) => boolean;

function copyWithTextarea(text: string): boolean {
  if (typeof document === 'undefined') return false;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  try {
    // Deprecated but still the only copy that works without clipboard permission.
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

const isAbort = (error: unknown) => error instanceof Error && error.name === 'AbortError';

/** Web: the browser's share sheet where there is one, otherwise copy the link. */
export async function shareOnWeb(
  series: Series,
  url: string,
  nav: WebShareNavigator,
  legacyCopy: LegacyCopy = copyWithTextarea,
): Promise<ShareResult> {
  if (nav.share) {
    try {
      await nav.share({ title: series.title, text: FOR_YOU_COPY.shareMessage(series.title, url), url });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
      // Share API refused (e.g. not allowed in this frame): fall through to copying.
    }
  }
  if (nav.clipboard) {
    try {
      await nav.clipboard.writeText(url);
      return 'copied';
    } catch {
      // Blocked by permissions: try the old way below.
    }
  }
  return legacyCopy(url) ? 'copied' : 'failed';
}

/** Share a link to the Series page (React Native share sheet on phones, Web Share / copy on web). */
export async function shareSeries(series: Series): Promise<ShareResult> {
  const url = seriesShareUrl(series.id);
  if (Platform.OS === 'web') {
    const nav = typeof navigator === 'undefined' ? {} : (navigator as unknown as WebShareNavigator);
    return shareOnWeb(series, url, nav);
  }
  try {
    const result = await Share.share({ title: series.title, message: FOR_YOU_COPY.shareMessage(series.title, url), url });
    return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'failed';
  }
}
