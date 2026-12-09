import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { Colors } from '@/constants/theme';

/**
 * Static web shell. The page is dark before any JavaScript runs, so there is no white flash, and
 * `color-scheme: dark` makes scrollbars, form controls and the browser UI dark too.
 */
export default function Root({ children }: PropsWithChildren) {
  const { background, text } = Colors.dark;
  return (
    <html lang="en" style={{ backgroundColor: background, colorScheme: 'dark' }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <meta name="color-scheme" content="dark" />
        <meta name="theme-color" content={background} />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `body{background-color:${background};color:${text};}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
