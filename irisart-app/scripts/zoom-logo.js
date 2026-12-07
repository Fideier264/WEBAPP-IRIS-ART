const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const dir = path.join(__dirname, '..', 'assets', 'images');
const files = ['icon.png', 'logo.png', 'splash-icon.png', 'android-icon-foreground.png', 'favicon.png'];

/** Crop center fraction then resize back — higher eye fill in the square icon. */
const CROP_FRACTION = 0.72;

async function zoomFile(name) {
  const p = path.join(dir, name);
  if (!fs.existsSync(p)) {
    console.log('skip', name);
    return;
  }
  const meta = await sharp(p).metadata();
  const w = meta.width;
  const h = meta.height;
  if (!w || !h) return;

  const crop = Math.round(Math.min(w, h) * CROP_FRACTION);
  const left = Math.round((w - crop) / 2);
  const top = Math.round((h - crop) / 2);
  const bak = path.join(dir, name.replace(/(\.\w+)$/, '.prezoom$1'));
  if (!fs.existsSync(bak)) fs.copyFileSync(p, bak);

  const tmp = p + '.tmp';
  await sharp(p)
    .extract({ left, top, width: crop, height: crop })
    .resize(w, h, { kernel: 'lanczos3' })
    .png()
    .toFile(tmp);
  fs.renameSync(tmp, p);
  console.log('zoomed', name, `${w}x${h}`, 'crop', crop);
}

(async () => {
  for (const f of files) await zoomFile(f);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
