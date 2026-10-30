const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Uint8Array(256);
for (let index = 0; index < ALPHABET.length; index += 1) LOOKUP[ALPHABET.charCodeAt(index)] = index;

/**
 * Base64 → ArrayBuffer, for Supabase Storage uploads on React Native, which need an ArrayBuffer
 * rather than a Blob (Supabase's React Native guide). Accepts a `data:` URL too. No package needed.
 */
export function base64ToArrayBuffer(input: string): ArrayBuffer {
  const base64 = input.replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/]/g, '');
  const length = Math.floor((base64.length * 3) / 4);
  const bytes = new Uint8Array(length);
  let byte = 0;
  for (let index = 0; index < base64.length; index += 4) {
    const a = LOOKUP[base64.charCodeAt(index)] ?? 0;
    const b = LOOKUP[base64.charCodeAt(index + 1)] ?? 0;
    const c = LOOKUP[base64.charCodeAt(index + 2)] ?? 0;
    const d = LOOKUP[base64.charCodeAt(index + 3)] ?? 0;
    bytes[byte++] = (a << 2) | (b >> 4);
    if (index + 2 < base64.length) bytes[byte++] = ((b & 15) << 4) | (c >> 2);
    if (index + 3 < base64.length) bytes[byte++] = ((c & 3) << 6) | d;
  }
  return bytes.buffer.slice(0, byte);
}
