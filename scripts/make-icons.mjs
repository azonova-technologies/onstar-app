// Generates every app icon from one logo file: node scripts/make-icons.mjs assets/brand/onstar-logo.png
import sharp from 'sharp';

const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/make-icons.mjs <logo.png>');
const out = 'assets/images';
const BG = { r: 0, g: 0, b: 0, alpha: 1 }; // the logo art sits on pure black

// Trim the black margin so every output frames the mark the same way.
const mark = await sharp(input).flatten({ background: BG }).trim({ background: BG, threshold: 12 }).toBuffer();

/** The mark scaled to `fraction` of a square canvas, centred on `background`. */
async function onSquare(size, fraction, background, file) {
  const inner = Math.round(size * fraction);
  const art = await sharp(mark).resize(inner, inner, { fit: 'contain', background }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: art, gravity: 'centre' }])
    .png()
    .toFile(`${out}/${file}`);
}

await onSquare(1024, 0.8, BG, 'icon.png'); // iOS / store icon: opaque, no transparency
await onSquare(1024, 0.62, BG, 'android-icon-foreground.png'); // inside the 66% adaptive safe zone
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile(`${out}/android-icon-background.png`);
// Splash: the black backdrop becomes transparent, so the artwork sits on the app's #0A0A10 with no visible box.
{
  const art = await sharp(mark).resize(1024, 1024, { fit: 'contain', background: BG }).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < art.length; i += 4) art[i + 3] = Math.min(255, Math.max(0, (Math.max(art[i], art[i + 1], art[i + 2]) - 6) * 10));
  await sharp(art, { raw: { width: 1024, height: 1024, channels: 4 } }).png().toFile(`${out}/splash-icon.png`);
}
await onSquare(48, 0.92, BG, 'favicon.png');

// Themed (monochrome) icon: the lit shape becomes a solid white silhouette on transparency.
const size = 1024;
const inner = Math.round(size * 0.62);
const grey = await sharp(mark).resize(inner, inner, { fit: 'contain', background: BG }).greyscale().raw().toBuffer();
const rgba = Buffer.alloc(inner * inner * 4, 255);
for (let i = 0; i < grey.length; i += 1) rgba[i * 4 + 3] = Math.max(0, Math.min(255, (grey[i] - 20) * 12)); // silhouette: anything above black is solid
const mono = await sharp(rgba, { raw: { width: inner, height: inner, channels: 4 } }).png().toBuffer();
await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: mono, gravity: 'centre' }])
  .png()
  .toFile(`${out}/android-icon-monochrome.png`);
console.log('Icons written to', out);
