import { FOR_YOU_COPY } from '@/constants/for-you';
import {
  appLinkUrl,
  shareLink,
  shareLinkOnWeb,
  type LegacyCopy,
  type ShareContent,
  type WebShareNavigator,
} from '@/lib/share-link';
import type { ShareResult } from '@/types/for-you';
import type { Series } from '@/types/home';

const seriesPath = (seriesId: string) => `/series/${encodeURIComponent(seriesId)}`;

/**
 * Web: this site's own address. Native: an app link (`onstar://series/…`; `exp://…` in Expo Go)
 * until the app has a public web domain to point to.
 */
export function seriesShareUrl(seriesId: string): string {
  return appLinkUrl(seriesPath(seriesId));
}

const seriesContent = (series: Series, url: string): ShareContent => ({
  title: series.title,
  message: FOR_YOU_COPY.shareMessage(series.title, url),
  url,
});

/** Web: the browser's share sheet where there is one, otherwise copy the link. */
export function shareOnWeb(
  series: Series,
  url: string,
  nav: WebShareNavigator,
  legacyCopy?: LegacyCopy,
): Promise<ShareResult> {
  return shareLinkOnWeb(seriesContent(series, url), nav, legacyCopy);
}

/** Share a link to the Series page (React Native share sheet on phones, Web Share / copy on web). */
export function shareSeries(series: Series): Promise<ShareResult> {
  return shareLink(seriesContent(series, seriesShareUrl(series.id)));
}
