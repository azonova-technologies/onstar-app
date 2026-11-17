/**
 * Cloudflare Stream playback URLs. The customer code is the `customer-<code>` part of the host in
 * a video's playback URL (Stream dashboard → any video → Embed / HLS URL). Expo inlines
 * `EXPO_PUBLIC_*` at build time, so it must be read as a literal `process.env.…`.
 */
export function streamCustomerCode(configured: string | undefined = process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE): string | null {
  const code = configured?.trim().replace(/^customer-/, '').replace(/\.cloudflarestream\.com.*$/, '');
  return code ? code : null;
}

/** HLS playlist of a Stream video, or null when the customer code or the video id is missing. */
export function streamHlsUrl(uid: string | null | undefined, customerCode: string | null = streamCustomerCode()): string | null {
  if (!uid || !customerCode) return null;
  return `https://customer-${customerCode}.cloudflarestream.com/${uid}/manifest/video.m3u8`;
}
