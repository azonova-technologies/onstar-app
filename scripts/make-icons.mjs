// Builds the app and web icons: node scripts/make-icons.mjs
// Sources (read only, nothing under assets/brand is written):
//   onstar-logo-source.png  3D mark on black  -> Android adaptive layers
//   onstar-logo.png         flat mark, alpha  -> iOS / store icon and web icons
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const SRC = 'assets/brand/onstar-logo-source.png';
const IMG = 'assets/images';
const FLAT = 'assets/brand/onstar-logo.png';
const PUB = 'public';
const BG = { r: 22, g: 24, b: 26, alpha: 1 }; // #16181A, same as app.json
mkdirSync(PUB, { recursive: true });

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

/** Opaque pixels of an RGBA buffer, and the helpers that keep them inside a circular mask. */
function points(data, width, height) {
  const p = [];
  for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 128) p.push([(i % width) + 0.5, ((i / width) | 0) + 0.5]);
  return p;
}
const farthest = (p, x, y) => Math.sqrt(p.reduce((m, [px, py]) => Math.max(m, (px - x) ** 2 + (py - y) ** 2), 0));
/** Centre of the smallest circle around the pixels. */
function enclosingCentre(p, x, y) {
  let best = farthest(p, x, y);
  for (let step = 64; step >= 1; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const r = farthest(p, x + dx * step, y + dy * step);
        if (r < best - 0.01) { best = r; x += dx * step; y += dy * step; moved = true; }
      }
    }
  }
  return [x, y];
}
/** Start at the preferred centre and move toward the enclosing centre only as far as radius `limit` needs. */
function fitCentre(p, preferred, limit) {
  const mec = enclosingCentre(p, ...preferred);
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const c = [preferred[0] + (mec[0] - preferred[0]) * t, preferred[1] + (mec[1] - preferred[1]) * t];
    if (farthest(p, ...c) <= limit) return c;
  }
  throw new Error('Mark is too large for its mask: lower the width');
}

const androidPoints = points(rgba, W, H).map(([x, y]) => [x - x0, y - y0]);

const S = 1024;
// Android adaptive: 108 dp canvas, a circle mask shows the centre 72 dp. The mark is 55% of the canvas wide
// (was 49.5%) and stays within a 71 dp circle, so no launcher shape clips it.
const sAndroid = (S * 0.55) / cw;
const [ax, ay] = fitCentre(androidPoints, [ox, oy], (S * (71 / 108)) / 2 / sAndroid);

/** The 3D mark for the adaptive layers. `tint` makes a flat silhouette. */
async function adaptive(tint) {
  let buf = await sharp(crop).resize(Math.round(cw * sAndroid), Math.round(ch * sAndroid)).png().toBuffer();
  if (tint) {
    const { data, info: i2 } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) { data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; }
    buf = await sharp(data, { raw: { width: i2.width, height: i2.height, channels: 4 } }).png().toBuffer();
  }
  const left = Math.round(S / 2 - ax * sAndroid), top = Math.round(S / 2 - ay * sAndroid);
  return sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: buf, left, top }]).png();
}

await (await adaptive()).toFile(`${IMG}/android-icon-foreground.png`);
await (await adaptive(true)).toFile(`${IMG}/android-icon-monochrome.png`);
await sharp({ create: { width: S, height: S, channels: 3, background: BG } }).png().toFile(`${IMG}/android-icon-background.png`);

// Flat mark. The source is a 1024 square; ZOOM enlarges it about the centre (the margin absorbs the crop).
const ZOOM = 1.05;
const Z = Math.round(S * ZOOM), off = Math.round((Z - S) / 2);
const web = await sharp(await sharp(FLAT).resize(Z, Z).png().toBuffer()).extract({ left: off, top: off, width: S, height: S }).png().toBuffer();
const opaque = await sharp(web).flatten({ background: BG }).png().toBuffer();

await sharp(opaque).toFile(`${IMG}/icon.png`); // iOS needs a full-bleed square without alpha
await sharp(web).resize(48, 48).png().toFile(`${IMG}/favicon.png`);
await sharp(web).resize(32, 32).png().toFile(`${PUB}/favicon-32.png`);
await sharp(opaque).resize(180, 180).png().toFile(`${PUB}/apple-touch-icon.png`); // iOS rounds it
await sharp(web).resize(192, 192).png().toFile(`${PUB}/icon-192.png`);
await sharp(web).resize(512, 512).png().toFile(`${PUB}/icon-512.png`);

// Maskable: the whole mark must sit inside the central circle of 80% diameter.
const flat = await sharp(FLAT).ensureAlpha().trim().png().toBuffer({ resolveWithObject: true });
const mw = Math.round(S * 0.64), mh = Math.round((flat.info.height * mw) / flat.info.width);
const mark = await sharp(flat.data).resize(mw, mh).png().toBuffer();
const markPx = await sharp(mark).ensureAlpha().raw().toBuffer();
const [mx, my] = fitCentre(points(markPx, mw, mh), [mw / 2, mh / 2], S * 0.4);
const maskable = await sharp({ create: { width: S, height: S, channels: 4, background: BG } })
  .composite([{ input: mark, left: Math.round(S / 2 - mx), top: Math.round(S / 2 - my) }]).png().toBuffer();
await sharp(maskable).flatten({ background: BG }).resize(512, 512).png().toFile(`${PUB}/icon-maskable-512.png`);
console.log('Icons written');
