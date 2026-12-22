import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { pageTitle } from '@/lib/page-title';

/** Sets the browser-tab title (web only). The deepest mounted one wins, so a screen can refine the route's default. */
export function PageTitle({ page }: { page: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <Head>
      <title>{pageTitle(page)}</title>
    </Head>
  );
}

/** The route-level default, from the URL path alone. */
export function RouteTitle({ title }: { title: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <Head>
      <title>{title}</title>
    </Head>
  );
}
