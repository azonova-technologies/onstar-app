// Builds every brand image from the one source logo: node scripts/make-icons.mjs
// Source: assets/brand/onstar-logo-source.png (3D play-triangle + 7-point star on black).
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const SRC = 'assets/brand/onstar-logo-source.png';
const IMG = 'assets/images';
const PUB = 'public';
const BG_HEX = '#0A0A10'; // Colors.dark.background: the only dark in the app, so icon and app match
const BG = { r: 10, g: 10, b: 16, alpha: 1 };
mkdirSync(PUB, { recursive: true });
mkdirSync('assets/brand/preview', { recursive: true });

// 1. Mark with real transparency: the black backdrop (and the black cut-out) becomes alpha.
const { data: rgb, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const rgba = Buffer.alloc(W * H * 4);
let x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0, sw = 0;
for (let i = 0; i < W * H; i++) {
  const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
  const peak = Math.max(r, g, b);
  const a = Math.min(255, Math.max(0, (peak - 6) * 8));
  rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = a;
  if (a > 128) {
    const x = i % W, y = (i / W) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    sx += x * a; sy += y * a; sw += a;
  }
}
// Optical centre: halfway between the bounding-box centre and the visual-weight centre. The cream bar
// makes the left heavy, so the pure box centre looks right-heavy; the pure weight centre looks too far left.
const ox = ((x0 + x1) / 2 + sx / sw) / 2 - x0;
const oy = ((y0 + y1) / 2 + sy / sw) / 2 - y0;
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
const crop = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).png().toBuffer();
// Farthest opaque pixel from the optical centre: the mark must stay inside a circle (Android safe zone).
let maxR = 0;
for (let i = 0; i < W * H; i++) if (rgba[i * 4 + 3] > 128) { const dx = (i % W) - x0 - ox, dy = ((i / W) | 0) - y0 - oy; maxR = Math.max(maxR, Math.hypot(dx, dy)); }
console.log({ crop: [cw, ch], optical: [Math.round(ox), Math.round(oy)], maxR: Math.round(maxR) });

/** Mark scaled by `s`, its optical centre on the canvas centre. `tint` makes a flat silhouette. */
async function canvas(size, s, { background, tint } = {}) {
  let img = sharp(crop).resize(Math.round(cw * s), Math.round(ch * s));
  if (tint) img = img.removeAlpha().ensureAlpha(); // placeholder, replaced below
  let buf = await sharp(crop).resize(Math.round(cw * s), Math.round(ch * s)).png().toBuffer();
  if (tint) {
    const { data, info: i2 } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) { data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; }
    buf = await sharp(data, { raw: { width: i2.width, height: i2.height, channels: 4 } }).png().toBuffer();
  }
  const left = Math.round(size / 2 - ox * s), top = Math.round(size / 2 - oy * s);
  return sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: buf, left, top }]);
}

const S = 1024;
// Android adaptive: 108 dp canvas, system keeps the centre 66 dp circle. Fill that circle exactly.
const sAndroid = (S * (66 / 108) / 2) / maxR;
// iOS / store: full-bleed square, the system rounds it. Mark ≈ 72% of the canvas width.
const sIos = (S * 0.72) / Math.max(cw, ch);
// Web "any" icons: same as iOS. Maskable: Android rule, 80% safe zone.
const sMaskable = (S * 0.8 / 2) / maxR;

await (await canvas(S, sIos, { background: BG })).flatten({ background: BG }).removeAlpha().png().toFile(`${IMG}/icon.png`);
await (await canvas(S, sAndroid)).png().toFile(`${IMG}/android-icon-foreground.png`);
await (await canvas(S, sAndroid, { tint: true })).png().toFile(`${IMG}/android-icon-monochrome.png`);
await sharp({ create: { width: S, height: S, channels: 3, background: BG } }).png().toFile(`${IMG}/android-icon-background.png`);

const web = await (await canvas(S, sIos, { background: BG })).flatten({ background: BG }).removeAlpha().png().toBuffer();
await sharp(web).resize(48, 48).png().toFile(`${IMG}/favicon.png`);
await sharp(web).resize(32, 32).png().toFile(`${PUB}/favicon-32.png`);
await sharp(web).resize(180, 180).png().toFile(`${PUB}/apple-touch-icon.png`); // iOS rounds it; no alpha
await sharp(web).resize(192, 192).png().toFile(`${PUB}/icon-192.png`);
await sharp(web).resize(512, 512).png().toFile(`${PUB}/icon-512.png`);
const maskable = await (await canvas(S, sMaskable, { background: BG })).flatten({ background: BG }).removeAlpha().png().toBuffer();
await sharp(maskable).resize(512, 512).png().toFile(`${PUB}/icon-maskable-512.png`);

// Splash mark: transparent, optically centred, 1024 square; the app animates it.
const sMark = (S * 0.81) / Math.max(cw, ch);
await (await canvas(S, sMark)).png().toFile('assets/brand/onstar-mark.png');
await (await canvas(S, sMark, { tint: true })).png().toFile('assets/brand/onstar-mark-shine.png'); // white silhouette for the light sweep
// The star: blue pixels inside the cut-out. Its centre and size (as fractions of the mark canvas) drive the splash glow.
{
  let n = 0, cx = 0, cy = 0, rmax = 0; const pts = [];
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    if (x < 640 || x > 1200 || y < 740 || y > 1330) continue;
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    if (b > 190 && r < 70 && g > 110 && g < 175) { n++; cx += x; cy += y; pts.push([x, y]); }
  }
  cx /= n; cy /= n; for (const [x, y] of pts) rmax = Math.max(rmax, Math.hypot(x - cx, y - cy));
  const f = (v, o) => ((S / 2 + (v - o) * sMark) / S).toFixed(4);
  console.log('STAR', JSON.stringify({ x: +f(cx, x0 + ox), y: +f(cy, y0 + oy), r: +((rmax * sMark) / S).toFixed(4), n }));
}

// Contact sheet: the Android layers on the navy, masked to circle / squircle / rounded square.
const layers = await (await canvas(S, sAndroid)).png().toBuffer();
const adaptive = await sharp({ create: { width: S, height: S, channels: 4, background: BG } }).composite([{ input: layers }]).png().toBuffer();
const iosIcon = await sharp(`${IMG}/icon.png`).toBuffer();
const CELL = 220;
const squircle = (n) => { // superellipse, exponent 4
  let d = ''; for (let t = 0; t <= 360; t += 3) { const a = (t * Math.PI) / 180, c = Math.cos(a), s2 = Math.sin(a);
    d += `${t ? 'L' : 'M'}${(n / 2 + (n / 2) * Math.sign(c) * Math.abs(c) ** 0.5).toFixed(1)} ${(n / 2 + (n / 2) * Math.sign(s2) * Math.abs(s2) ** 0.5).toFixed(1)}`; }
  return `<svg width="${n}" height="${n}"><path d="${d}Z" fill="#fff"/></svg>`; };
const shapes = {
  circle: `<svg width="${CELL}" height="${CELL}"><circle cx="${CELL / 2}" cy="${CELL / 2}" r="${CELL / 2}" fill="#fff"/></svg>`,
  squircle: squircle(CELL),
  rounded: `<svg width="${CELL}" height="${CELL}"><rect width="${CELL}" height="${CELL}" rx="${CELL * 0.22}" fill="#fff"/></svg>`,
};
const tiles = [];
let col = 0;
for (const [row, src] of [[0, adaptive], [1, iosIcon]]) {
  col = 0;
  for (const shape of Object.values(shapes)) {
    const img = await sharp(src).resize(CELL, CELL).composite([{ input: Buffer.from(shape), blend: 'dest-in' }]).png().toBuffer();
    tiles.push({ input: img, left: 20 + col * (CELL + 20), top: 20 + row * (CELL + 20) });
    col++;
  }
}
await sharp({ create: { width: 20 + 3 * (CELL + 20), height: 20 + 2 * (CELL + 20), channels: 4, background: { r: 60, g: 60, b: 70, alpha: 1 } } })
  .composite(tiles).png().toFile('assets/brand/preview/icon-contact-sheet.png');
console.log('Brand images written');
