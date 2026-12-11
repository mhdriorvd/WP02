// Membuat foto placeholder demo (public/images/demo/*.webp, 3 varian per foto) lalu menulis seed
// public/content.json dari scripts/demo-content.mjs + daftar foto hasil render.
// Jalankan: npm run demo:build. Idempoten: file ditimpa, dan content.json hasilnya selalu sama.
//
// Foto asli: bila `demo-source/` (di-gitignore) berisi file bernama sesuai PRD §14.2 (`hero.jpg`,
// `about.jpg`, `wedding-01.jpg` … `commercial-06.jpg`), foto itu yang diproses; slot tanpa file tetap
// memakai placeholder.
//
// Placeholder sengaja tidak menyerupai foto: gradasi gelap berona redup per seri, nomor frame besar,
// tanda crop di sudut, dan label mono "DEMO · <SERI>", ala lembar kontak film (DESIGN.md §1).
// Teks memakai font sistem yang umum lalu keluarga generik. Generik saja tidak cukup: fontconfig
// bawaan sharp di Windows tidak punya alias, sehingga sans-serif dan monospace jatuh ke font serif.
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { demoContent } from './demo-content.mjs';
import { findSourceFile, galleryFrames, sourceBaseName, toHex, variantSizes } from './demo-photos.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = path.join(ROOT, 'public', 'images', 'demo');
const SOURCE_DIR = path.join(ROOT, 'demo-source');
/** Kualitas WebP untuk foto asli, diturunkan bertahap sampai varian lg ≤ LG_MAX_BYTES (PRD §14.2). */
const SOURCE_QUALITIES = [80, 72, 64];
const LG_MAX_BYTES = 900 * 1024;
const FULL_LONG_SIDE = 2400;
const CONTENT_FILE = path.join(ROOT, 'public', 'content.json');
const SRC_BASE = '/images/demo/';
const QUALITY = 80;
const VARIANTS = ['sm', 'md', 'lg'];
const FRAMES_PER_SERIES = 6;

/** Warna teks dan latar dari DESIGN.md §2 (--text, --bg). */
const PAPER = '#ECE8E1';
const INK = '#0E0E0E';
const SANS = 'Arial, Helvetica, sans-serif';
const MONO = "Consolas, Menlo, 'DejaVu Sans Mono', monospace";

/** Ukuran tiap varian [lebar, tinggi]. Sisi panjang 2400/1200/480 (PRD §10.2). */
const SHAPES = {
  landscape: { ratio: '3:2', sizes: { lg: [2400, 1600], md: [1200, 800], sm: [480, 320] } },
  portrait: { ratio: '4:5', sizes: { lg: [1920, 2400], md: [960, 1200], sm: [384, 480] } },
};

/** Rona dasar redup per seri (juga nilai `color` foto). Commercial berganti lanskap/potret, mulai lanskap. */
const SERIES = [
  { letter: 'w', id: 'se-wedding', hue: '#3B3227', shape: () => 'landscape' },
  { letter: 'p', id: 'se-portrait', hue: '#3D2924', shape: () => 'portrait' },
  { letter: 's', id: 'se-street', hue: '#2C3024', shape: () => 'landscape' },
  { letter: 'c', id: 'se-commercial', hue: '#22302F', shape: (n) => (n % 2 === 1 ? 'landscape' : 'portrait') },
];

/** Escape teks sebelum disisipkan ke SVG (label seri bisa berisi & atau <). */
function escapeXml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Campuran linear dua warna hex; t = 0 memberi `a`, t = 1 memberi `b`. */
function mix(a, b, t) {
  const [ra, ga, ba] = hexToRgb(a);
  const [rb, gb, bb] = hexToRgb(b);
  const ch = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${ch(ra, rb)}${ch(ga, gb)}${ch(ba, bb)}`.toUpperCase();
}

/**
 * Stop gradasi radial: terang redup di titik cahaya → rona dasar → hampir hitam di tepi. Tiap ruas
 * diinterpolasi smoothstep (kemiringan nol di sambungan), supaya tidak muncul cincin Mach band.
 */
function gradientStops(hue) {
  const points = [
    [0, mix(hue, PAPER, 0.1)],
    [0.45, hue],
    [1, mix(hue, INK, 0.75)],
  ];
  const smooth = (t) => t * t * (3 - 2 * t);
  const stops = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const k = t <= points[1][0] ? 0 : 1;
    const [t0, c0] = points[k];
    const [t1, c1] = points[k + 1];
    stops.push(`<stop offset="${t}" stop-color="${mix(c0, c1, smooth((t - t0) / (t1 - t0)))}"/>`);
  }
  return stops.join('');
}

/** Daftar foto berurutan: hero, about, lalu seri diselang-seling (w01, p01, s01, c01, w02, …) agar baris marquee bercampur. */
function photoSpecs() {
  const titleOf = (id) => {
    const series = demoContent.work.series.find((s) => s.id === id);
    if (!series) throw new Error(`Seri ${id} tidak ada di demo-content.mjs`);
    return series.title;
  };
  const specs = [
    {
      id: 'ph-demo-hero01',
      seriesId: null,
      shape: 'landscape',
      hue: '#2A2723',
      label: 'DEMO · HERO',
      // Tanpa nomor frame besar (permintaan owner 2026-12-11): angka 01 bertabrakan dengan nama dan tombol hero.
      frame: '',
      alt: 'Placeholder photo for the hero',
    },
    {
      id: 'ph-demo-about01',
      seriesId: null,
      shape: 'portrait',
      hue: '#2F2A25',
      label: 'DEMO · ABOUT',
      frame: '01',
      alt: 'Placeholder portrait photo',
      // Alt bila `demo-source/about.jpg` (foto asli owner) yang dipakai.
      sourceAlt: `Portrait of ${demoContent.meta.fullName}`,
    },
  ];
  for (let n = 1; n <= FRAMES_PER_SERIES; n++) {
    for (const s of SERIES) {
      const frame = String(n).padStart(2, '0');
      const title = titleOf(s.id);
      specs.push({
        id: `ph-demo-${s.letter}${frame}`,
        seriesId: s.id,
        shape: s.shape(n),
        hue: s.hue,
        label: `DEMO · ${title.toUpperCase()}`,
        frame,
        alt: `Placeholder photo, ${title}, frame ${frame}`,
      });
    }
  }
  return specs;
}

/** SVG satu placeholder. Koordinat memakai ukuran lg (viewBox), dirender langsung ke ukuran keluaran. */
function placeholderSvg(spec, outW, outH) {
  const { ratio, sizes } = SHAPES[spec.shape];
  const [W, H] = sizes.lg;
  const m = Math.min(W, H);
  const pad = Math.round(m * 0.065);
  const mark = Math.round(m * 0.045);
  const stroke = Math.round(m * 0.0025);
  const inset = Math.round(m * 0.03);
  const small = Math.round(m * 0.034);
  const big = Math.round(m * 0.44);
  const [x0, y0, x1, y1] = [pad, pad, W - pad, H - pad];
  const corners = [
    `M${x0} ${y0 + mark}V${y0}H${x0 + mark}`,
    `M${x1 - mark} ${y0}H${x1}V${y0 + mark}`,
    `M${x1} ${y1 - mark}V${y1}H${x1 - mark}`,
    `M${x0 + mark} ${y1}H${x0}V${y1 - mark}`,
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="light" cx="0.3" cy="0.28" r="0.95">${gradientStops(spec.hue)}</radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#light)"/>
  <path d="${corners}" fill="none" stroke="${PAPER}" stroke-opacity="0.45" stroke-width="${stroke}"/>
  <g font-family="${MONO}" font-size="${small}" letter-spacing="${Math.round(small * 0.08)}" fill="${PAPER}" fill-opacity="0.7">
    <text x="${x0 + inset}" y="${y0 + inset + small}">${escapeXml(spec.label)}</text>
    <text x="${x1 - inset}" y="${y0 + inset + small}" text-anchor="end">${ratio}</text>
  </g>
  ${spec.frame ? `<text x="${x1 - inset}" y="${y1 - inset}" text-anchor="end" font-family="${SANS}" font-weight="700" font-size="${big}" fill="${PAPER}" fill-opacity="0.82">${spec.frame}</text>` : ''}
</svg>`;
}

/**
 * Alt dan titik fokus foto asli owner di `demo-source/`, menurut nama file tanpa ekstensi. Foto tanpa entri di sini
 * memakai `sourceAlt` atau alt placeholder spesifikasinya.
 */
const SOURCE_DETAILS = {
  'wedding-01': { alt: 'Adjusting a BRIsat VSAT satellite dish on a rooftop' },
  'portrait-01': { alt: 'Working on an open ATM, with CCTV cameras on the ceiling above' },
  'wedding-02': { alt: 'Starlink speed test showing 230.79 Mbps download and 43 ms ping, beside the router and fiber converter' },
  'wedding-03': { alt: 'BRIsat VSAT dish on a rooftop at night' },
  'street-01': { alt: 'Fitting a CCTV camera cable at the ceiling' },
  'street-02': { alt: 'CCTV monitor showing a 16-camera grid' },
  'gallery-01': { alt: 'HP laptop opened for service, showing the SSD, Wi-Fi card, cooling fan, and battery' },
  'gallery-02': { alt: 'Training session in a meeting room, with a participant speaking into a microphone' },
  // Tangkapan layar lebar: fokus kiri agar nama aplikasi dan menu samping tetap terlihat saat cover dipotong.
  'commercial-01': {
    alt: 'Screenshot of ITools by MRIOR, an IT support app with quick actions, hardware tests, and device status',
    focusX: 0,
  },
};

/** Satu foto asli dari `demo-source/` menjadi tiga varian WebP. */
async function renderSource(spec, file) {
  const details = SOURCE_DETAILS[sourceBaseName(spec.id)] ?? {};
  const source = sharp(file).rotate();
  const meta = await source.metadata();
  const upright = (meta.orientation ?? 1) >= 5;
  const width = upright ? meta.height : meta.width;
  const height = upright ? meta.width : meta.height;
  const sizes = variantSizes(width, height);
  const widths = {};
  let lg = null;
  let bytes = 0;
  for (const v of VARIANTS) {
    const [w, h] = sizes[v];
    const out = path.join(OUT_DIR, `${spec.id}-${v}.webp`);
    const qualities = v === 'lg' ? SOURCE_QUALITIES : [QUALITY];
    let info = null;
    for (const quality of qualities) {
      info = await sharp(file).rotate().resize({ width: w, height: h, fit: 'inside' }).webp({ quality, smartSubsample: true }).toFile(out);
      if (info.size <= LG_MAX_BYTES) break;
    }
    widths[v] = info.width;
    bytes += info.size;
    if (v === 'lg') lg = info;
  }
  const { dominant } = await sharp(file).stats();
  return {
    photo: {
      ...photoRecord({ ...spec, alt: details.alt ?? spec.sourceAlt ?? spec.alt }, widths, lg, toHex(dominant)),
      ...(details.focusX === undefined ? {} : { focusX: details.focusX }),
      ...(details.focusY === undefined ? {} : { focusY: details.focusY }),
    },
    bytes,
    small: Math.max(width, height) < FULL_LONG_SIDE,
    heavy: lg.size > LG_MAX_BYTES,
  };
}

function photoRecord(spec, widths, lg, color) {
  return {
    id: spec.id,
    src: SRC_BASE + spec.id,
    ext: 'webp',
    variants: { sm: widths.sm, md: widths.md, lg: widths.lg },
    w: lg.width,
    h: lg.height,
    color,
    alt: spec.alt,
    caption: '',
    seriesId: spec.seriesId,
    inMarquee: spec.inMarquee ?? spec.seriesId !== null,
    focusX: 50,
    focusY: 50,
  };
}

async function renderPhoto(spec) {
  const widths = {};
  let lg = null;
  let bytes = 0;
  for (const v of VARIANTS) {
    const [outW, outH] = SHAPES[spec.shape].sizes[v];
    const file = path.join(OUT_DIR, `${spec.id}-${v}.webp`);
    const info = await sharp(Buffer.from(placeholderSvg(spec, outW, outH)))
      .webp({ quality: QUALITY, smartSubsample: true })
      .toFile(file);
    widths[v] = info.width;
    bytes += info.size;
    if (v === 'lg') lg = info;
  }
  return { photo: photoRecord(spec, widths, lg, spec.hue), bytes };
}

/** Sisipkan `photos` tepat setelah `work`, sesuai urutan field PortfolioContent. */
function withPhotos(content, photos) {
  const out = {};
  for (const [key, value] of Object.entries(content)) {
    out[key] = value;
    if (key === 'work') out.photos = photos;
  }
  if (!('photos' in out)) throw new Error('demo-content.mjs tidak punya bagian work');
  return out;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const sourceFiles = await readdir(SOURCE_DIR).catch(() => []);
  const photos = [];
  const placeholders = [];
  const small = [];
  const heavy = [];
  let totalBytes = 0;
  // Foto galeri saja (`gallery-NN`, tanpa seri) hanya ada bila file aslinya ada.
  const specs = [
    ...photoSpecs(),
    ...galleryFrames(sourceFiles).map((frame) => ({
      id: `ph-demo-g${frame}`,
      seriesId: null,
      inMarquee: true,
      shape: 'landscape',
      hue: '#2A2723',
      label: 'DEMO · GALLERY',
      frame,
      alt: `Photo from my work, ${frame}`,
    })),
  ];
  // Begitu ada foto asli untuk seri, slot seri yang kosong dilewati (bukan diisi placeholder), sehingga kartu dan
  // galeri hanya berisi foto asli. Hero dan About tetap memakai placeholder bila filenya tidak ada.
  const realSeries = specs.some((spec) => spec.seriesId !== null && findSourceFile(sourceBaseName(spec.id), sourceFiles));
  const skipped = [];
  for (const spec of specs) {
    const baseName = sourceBaseName(spec.id);
    const file = findSourceFile(baseName, sourceFiles);
    if (!file && realSeries && spec.seriesId !== null) {
      skipped.push(baseName);
      continue;
    }
    if (file) {
      const result = await renderSource(spec, path.join(SOURCE_DIR, file));
      photos.push(result.photo);
      totalBytes += result.bytes;
      if (result.small) small.push(file);
      if (result.heavy) heavy.push(file);
    } else {
      const { photo, bytes } = await renderPhoto(spec);
      photos.push(photo);
      totalBytes += bytes;
      placeholders.push(baseName);
    }
  }
  // Logo hanya ada bila file `logo-<id entri>` ada; tanpa file, logoPhotoId tetap ''.
  const withLogos = structuredClone(demoContent);
  const logoOwners = [
    ...withLogos.experience.entries.map((entry) => ({ entry, name: entry.organization })),
    ...withLogos.education.entries.map((entry) => ({ entry, name: entry.institution })),
  ];
  for (const { entry, name } of logoOwners) {
    const spec = { id: `ph-demo-logo-${entry.id}`, seriesId: null, inMarquee: false, alt: `${name} logo` };
    const file = findSourceFile(sourceBaseName(spec.id), sourceFiles);
    if (!file) continue;
    // Tepi kosong di sekitar logo dipotong agar logo mengisi kotak 48 px; warna kotak tetap warna latar file asli.
    const source = path.join(SOURCE_DIR, file);
    const trimmed = await sharp(source).trim({ threshold: 12 }).png().toBuffer();
    const result = await renderSource(spec, trimmed);
    result.photo.color = toHex((await sharp(source).stats()).dominant);
    photos.push(result.photo);
    totalBytes += result.bytes;
    entry.logoPhotoId = spec.id;
  }
  // Varian WebP foto yang tidak lagi dipakai (slot yang dilewati) dihapus agar tidak ikut terbit.
  const keep = new Set(photos.map((p) => p.id));
  const stale = (await readdir(OUT_DIR)).filter((name) => /^ph-demo-.+-(sm|md|lg)\.webp$/.test(name) && !keep.has(name.replace(/-(sm|md|lg)\.webp$/, '')));
  await Promise.all(stale.map((name) => unlink(path.join(OUT_DIR, name))));
  const content = withPhotos(withLogos, photos);
  await writeFile(CONTENT_FILE, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
  const files = photos.length * VARIANTS.length;
  console.log(`${files} file WebP di public/images/demo (${(totalBytes / 1024 / 1024).toFixed(2)} MB).`);
  console.log(`public/content.json ditulis: ${photos.length} foto, ${photos.filter((p) => p.inMarquee).length} di marquee.`);
  if (skipped.length > 0) console.log(`Slot seri tanpa foto asli dilewati (${skipped.length}): ${skipped.join(', ')}`);
  if (stale.length > 0) console.log(`${stale.length} file WebP lama dihapus.`);
  if (placeholders.length > 0) console.log(`Masih placeholder (${placeholders.length}): ${placeholders.join(', ')}`);
  if (small.length > 0) console.log(`Sisi panjang di bawah ${FULL_LONG_SIDE} px (tidak di-upscale): ${small.join(', ')}`);
  if (heavy.length > 0) console.log(`Varian lg masih di atas 900 KB setelah kualitas 64: ${heavy.join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
