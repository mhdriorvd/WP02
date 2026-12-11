// Helper murni untuk make-demo.mjs (tanpa sharp, agar bisa diuji di Vitest).
// Nama file sumber mengikuti PRD §14.2: hero, about, wedding-01 … commercial-06.

// `g` = foto galeri saja (tanpa seri), hanya dari file asli `gallery-NN`.
const SERIES_NAMES = { w: 'wedding', p: 'portrait', s: 'street', c: 'commercial', g: 'gallery' };
const SOURCE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
/** Sisi panjang tiap varian (PRD §5, §10.2). */
const LONG_SIDES = { sm: 480, md: 1200, lg: 2400 };

/** Id foto demo → nama dasar file di `demo-source/`. Melempar error untuk id yang tidak dikenal. */
export function sourceBaseName(photoId) {
  if (photoId === 'ph-demo-hero01') return 'hero';
  if (photoId === 'ph-demo-about01') return 'about';
  // Logo entri Experience/Education: ph-demo-logo-<id entri> → logo-<id entri>.
  const logo = /^ph-demo-logo-([a-z0-9-]+)$/.exec(photoId);
  if (logo) return `logo-${logo[1]}`;
  const match = /^ph-demo-([wpscg])(\d{2})$/.exec(photoId);
  if (!match) throw new Error(`Id foto demo tidak dikenal: ${photoId}`);
  return `${SERIES_NAMES[match[1]]}-${match[2]}`;
}

/** Nomor frame (`01`, `02`, …) dari file `gallery-NN.<ext>` di `demo-source/`, urut naik. */
export function galleryFrames(fileNames) {
  const frames = new Set();
  for (const name of fileNames) {
    const match = /^gallery-(\d{2})\.([a-z]+)$/.exec(name.toLowerCase());
    if (match && SOURCE_EXTENSIONS.includes(match[2])) frames.add(match[1]);
  }
  return [...frames].sort();
}

/** Nama file sumber yang cocok dengan `<baseName>.(jpg|jpeg|png|webp)` tanpa peduli huruf besar, atau `null`. */
export function findSourceFile(baseName, fileNames) {
  const wanted = new Set(SOURCE_EXTENSIONS.map((ext) => `${baseName}.${ext}`));
  return fileNames.find((name) => wanted.has(name.toLowerCase())) ?? null;
}

/** Ukuran [lebar, tinggi] tiap varian: sisi panjang 480/1200/2400, rasio tetap, tidak pernah lebih besar dari sumber. */
export function variantSizes(width, height) {
  const long = Math.max(width, height);
  const out = {};
  for (const [variant, target] of Object.entries(LONG_SIDES)) {
    const scale = Math.min(1, target / long);
    out[variant] = [Math.round(width * scale), Math.round(height * scale)];
  }
  return { lg: out.lg, md: out.md, sm: out.sm };
}

/** `{ r, g, b }` → `#RRGGBB`. */
export function toHex({ r, g, b }) {
  return `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
