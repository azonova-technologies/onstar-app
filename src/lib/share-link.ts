import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';

import type { ShareResult } from '@/types/share';

/** What a share sends: the sheet's title, the message (with the link in it) and the link. */
export type ShareContent = { title: string; message: string; url: string };

/**
 * A link to a path in this app. Web: this site's own address. Native: an app link
 * (`onstar://…`; `exp://…` in Expo Go) until the app has a public web domain to point to.
 */
export function appLinkUrl(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}${path}`;
  return Linking.createURL(path);
}

export type WebShareNavigator = {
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
export async function shareLinkOnWeb(
  content: ShareContent,
  nav: WebShareNavigator,
  legacyCopy: LegacyCopy = copyWithTextarea,
): Promise<ShareResult> {
  if (nav.share) {
    try {
      await nav.share({ title: content.title, text: content.message, url: content.url });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
      // Share API refused (e.g. not allowed in this frame): fall through to copying.
    }
  }
  if (nav.clipboard) {
    try {
      await nav.clipboard.writeText(content.url);
      return 'copied';
    } catch {
      // Blocked by permissions: try the old way below.
    }
  }
  return legacyCopy(content.url) ? 'copied' : 'failed';
}

/** React Native share sheet on phones; Web Share, then copy, on web. */
export async function shareLink(content: ShareContent): Promise<ShareResult> {
  if (Platform.OS === 'web') {
    const nav = typeof navigator === 'undefined' ? {} : (navigator as unknown as WebShareNavigator);
    return shareLinkOnWeb(content, nav);
  }
  try {
    const result = await Share.share({ title: content.title, message: content.message, url: content.url });
    return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'failed';
  }
}
