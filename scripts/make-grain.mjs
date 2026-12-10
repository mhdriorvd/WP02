// Tile film grain statis (PRD §9.11, DESIGN §4): 192×192 px, noise abu-abu, WebP ≤ 15 KB.
// PRNG berbiji (mulberry32) agar hasilnya sama di setiap mesin. Jalankan: npm run grain:build.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, 'public', 'textures', 'grain.webp');
const SIZE = 128;
const SEED = 0x5eed2;
/**
 * Setiap piksel putih atau hitam dengan alpha sebesar simpangan noise. Abu-abu tengah buram akan mengangkat
 * latar #0E0E0E rata-rata ±7 level pada opacity 6%; versi ini membuat sebagian piksel lebih terang dan
 * sebagian lebih gelap, jadi latar tetap gelap. Kekuatan grain diatur lewat opacity CSS.
 */
const MAX_ALPHA = 200;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const random = mulberry32(SEED);
  const pixels = Buffer.alloc(SIZE * SIZE * 2);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = random() - 0.5;
    pixels[i * 2] = v > 0 ? 255 : 0;
    pixels[i * 2 + 1] = Math.round(Math.abs(v) * 2 * MAX_ALPHA);
  }
  await mkdir(path.dirname(OUT), { recursive: true });
  const info = await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 2 } })
    .webp({ quality: 30, alphaQuality: 15 })
    .toFile(OUT);
  console.log(`public/textures/grain.webp ditulis (${(info.size / 1024).toFixed(1)} KB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
