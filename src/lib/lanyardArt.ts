import { photoVariantUrl } from '../../shared';
import type { LanyardCardInfo } from './lanyard';

// Gambar kartu dan tali lanyard, dilukis di kanvas 2D. Terpisah dari HeroLanyard (three.js) supaya bisa dilukis
// sementara three.js masih diunduh (setelah intro, lihat HeroLanyardSlot).

// Muka kartu potret Lanyard: 1,6 × 2,25 unit, dilukis 1024 px lebar (FACE_WIDTH di Lanyard.tsx).
const FACE_W = 1024;
const FACE_H = 1440;
const SIDE = 72;
export const CARD_COLOR = '#0e0e0e';
const TEXT = '#ece8e1';
const MUTED = 'rgba(236, 232, 225, 0.72)';
/** Strip aksen di tepi bawah kartu, seperti pita warna pada kartu ID. */
const STRIP = 18;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    // Foto dari IMAGE_BASE_URL bisa beda origin; tanpa CORS kanvas tercemar dan kita pakai foto mentah saja.
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Ukuran huruf terbesar (≤ `max`) agar baris terlebar muat di `maxWidth`. */
function fitSize(ctx: CanvasRenderingContext2D, lines: string[], font: (size: number) => string, max: number, maxWidth: number) {
  ctx.font = font(max);
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  return widest > maxWidth ? Math.floor((max * maxWidth) / widest) : max;
}

/** "M. Rio Rivalda" → ["M. RIO", "RIVALDA"]: kata terakhir di baris sendiri berwarna aksen, seperti nama di hero. */
function nameLines(name: string): [string, string] {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length < 2) return ['', words[0] ?? ''];
  return [words.slice(0, -1).join(' '), words[words.length - 1]];
}

interface FaceText {
  brand: string;
  accent: string;
}

/**
 * Muka kartu: foto potret memenuhi kartu (titik fokusnya ikut), gradasi gelap di atas dan bawah agar teks terbaca,
 * merek kecil di kiri atas, nama dua baris (kata terakhir beraksen), jabatan, dan strip aksen di tepi bawah.
 * Mengembalikan URL blob, atau URL foto mentah bila foto tidak bisa dilukis ke kanvas.
 */
export async function composeFace(card: LanyardCardInfo, imageBaseUrl: string, { brand, accent }: FaceText): Promise<string> {
  const src = photoVariantUrl(card.photo, 'md', imageBaseUrl);
  const [image] = await Promise.all([loadImage(src), document.fonts?.ready]);
  const canvas = document.createElement('canvas');
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext('2d');
  if (!image || !ctx) return src;

  ctx.fillStyle = CARD_COLOR;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  const scale = Math.max(FACE_W / image.naturalWidth, FACE_H / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (FACE_W - w) * (card.photo.focusX / 100), (FACE_H - h) * (card.photo.focusY / 100), w, h);

  const top = ctx.createLinearGradient(0, 0, 0, 300);
  top.addColorStop(0, 'rgba(8, 8, 8, 0.7)');
  top.addColorStop(1, 'rgba(8, 8, 8, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, FACE_W, 300);
  const bottom = ctx.createLinearGradient(0, FACE_H * 0.5, 0, FACE_H);
  bottom.addColorStop(0, 'rgba(8, 8, 8, 0)');
  bottom.addColorStop(0.55, 'rgba(8, 8, 8, 0.78)');
  bottom.addColorStop(1, 'rgba(8, 8, 8, 0.96)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, FACE_H * 0.5, FACE_W, FACE_H * 0.5);

  const width = FACE_W - SIDE * 2;
  const mono = (size: number) => `500 ${size}px "JetBrains Mono", Consolas, monospace`;
  const spaced = (em: string) => {
    if ('letterSpacing' in ctx) ctx.letterSpacing = em;
  };
  ctx.textBaseline = 'alphabetic';

  // Lubang tali berpusat ±83 px dari atas, selebar ±220 px di tengah: merek di kiri, sejajar lubang.
  if (brand) {
    ctx.fillStyle = TEXT;
    spaced('4px');
    ctx.font = mono(28);
    ctx.fillText(brand.toUpperCase(), SIDE, 96);
  }

  // Dari bawah ke atas: strip aksen, jabatan, lalu nama.
  ctx.fillStyle = accent;
  ctx.fillRect(0, FACE_H - STRIP, FACE_W, STRIP);

  let baseline = FACE_H - STRIP - 72;
  if (card.role) {
    const role = card.role.toUpperCase();
    spaced('3px');
    ctx.font = mono(fitSize(ctx, [role], mono, 32, width));
    ctx.fillStyle = MUTED;
    ctx.fillText(role, SIDE, baseline);
    baseline -= 64;
  }

  spaced('0px');
  if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  const display = (size: number) => `800 ${size}px Archivo, Arial, sans-serif`;
  const [first, last] = nameLines(card.name);
  const size = fitSize(ctx, [first, last].filter(Boolean), display, 168, width);
  ctx.font = display(size);
  ctx.fillStyle = accent;
  ctx.fillText(last, SIDE - size * 0.04, baseline);
  if (first) {
    ctx.fillStyle = TEXT;
    ctx.fillText(first, SIDE - size * 0.04, baseline - size * 0.9);
  }

  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    return blob ? URL.createObjectURL(blob) : src;
  } catch {
    // Kanvas tercemar (foto beda origin tanpa CORS).
    return src;
  }
}

/** Tinggi gambar tali (melintang tali); Lanyard melukisnya ke kanvas 192 px. */
const STRAP_H = 192;

/**
 * Satu potongan pola tali: pita aksen dengan nama dan merek berulang, dibaca sepanjang tali, dan jahitan tipis di
 * kedua tepi. Lebarnya pas satu putaran teks, jadi Lanyard bisa mengulangnya tanpa sambungan terlihat.
 */
export async function composeStrap(name: string, brand: string, accent: string): Promise<string | undefined> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const words = [name, brand].map((w) => w.trim().toUpperCase()).filter(Boolean);
  if (words.length === 0) return undefined;
  const label = `${words.join('   •   ')}   •   `;
  const font = '800 92px Archivo, Arial, sans-serif';
  const setFont = () => {
    ctx.font = font;
    if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  };
  setFont();
  const width = Math.ceil(ctx.measureText(label).width);
  canvas.width = width;
  canvas.height = STRAP_H;
  // Mengubah ukuran kanvas mengosongkan setelan font.
  setFont();

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, STRAP_H);
  // Jahitan putus-putus di kedua tepi, seperti pita tenun.
  ctx.fillStyle = 'rgba(14, 14, 14, 0.35)';
  for (let x = 0; x < width; x += 18) {
    ctx.fillRect(x, 16, 10, 4);
    ctx.fillRect(x, STRAP_H - 20, 10, 4);
  }
  ctx.fillStyle = '#0e0e0e';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, STRAP_H / 2 + 4);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return blob ? URL.createObjectURL(blob) : undefined;
}

/** Warna aksen situs dari `--accent`, untuk tali dan nama di kartu. */
export function readAccent(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e8a33d';
}

export interface LanyardArt {
  face: string;
  strap: string | undefined;
}

/** Muka kartu dan tali sekaligus. URL `blob:` di dalamnya dilepas lewat `releaseLanyardArt`. */
export async function composeLanyardArt(card: LanyardCardInfo, imageBaseUrl: string, brand: string): Promise<LanyardArt> {
  const accent = readAccent();
  const [face, strap] = await Promise.all([
    composeFace(card, imageBaseUrl, { brand, accent }),
    composeStrap(card.name, brand, accent),
  ]);
  return { face, strap };
}

export function releaseLanyardArt(art: LanyardArt): void {
  for (const url of [art.face, art.strap]) if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}
