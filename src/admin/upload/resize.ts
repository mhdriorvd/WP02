// Kompresi foto di browser sebelum diunggah (PRD §10.4 langkah 1–8): tiga varian 2400/1200/480 px, WebP dengan
// cadangan JPEG, warna dominan dari varian sm. Encode ulang lewat canvas juga membuang metadata EXIF (termasuk GPS).
import type { UploadVariants } from '../api';
import { T } from '../text';

export const MAX_INPUT_BYTES = 50 * 1024 * 1024;
export const MAX_INPUT_DIMENSION = 12_000;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const RAW_HEIC_EXTS = ['.heic', '.heif', '.cr2', '.cr3', '.nef', '.arw', '.dng'];
export const ACCEPT_ATTR = ACCEPTED_TYPES.join(',');

type VariantName = 'lg' | 'md' | 'sm';
const LONG_SIDE: Record<VariantName, number> = { lg: 2400, md: 1200, sm: 480 };
const WEBP_QUALITY: Record<VariantName, number> = { lg: 0.82, md: 0.8, sm: 0.72 };
const JPEG_QUALITY: Record<VariantName, number> = { lg: 0.86, md: 0.84, sm: 0.76 };
/** lg di atas ini di-encode ulang sekali dengan kualitas lebih rendah. */
const LG_SOFT_LIMIT = 1.5 * 1024 * 1024;
const QUALITY_STEP = 0.1;
const FALLBACK_COLOR = '#1C1C1C';

function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot).toLowerCase();
}

/** Pesan penolakan untuk file masuk, atau `null` bila boleh diproses. */
export function checkFile(file: { name: string; type: string; size: number }): string | null {
  const ext = extOf(file.name);
  if (RAW_HEIC_EXTS.includes(ext) || /heic|heif/i.test(file.type)) return T.rawHeic;
  const typeOk = ACCEPTED_TYPES.includes(file.type) || (file.type === '' && ACCEPTED_EXTS.includes(ext));
  if (!typeOk) return T.unsupportedType;
  if (file.size > MAX_INPUT_BYTES) return T.fileTooLarge;
  return null;
}

/** Ukuran tiap varian: sisi panjang 2400/1200/480, tanpa upscale, dibulatkan (minimal 1 px). */
export function targetSizes(w: number, h: number): Record<VariantName, { w: number; h: number }> {
  const long = Math.max(w, h);
  const size = (target: number) => {
    const scale = Math.min(1, target / long);
    return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
  };
  return { lg: size(LONG_SIDE.lg), md: size(LONG_SIDE.md), sm: size(LONG_SIDE.sm) };
}

/** Rata-rata RGB piksel RGBA sebagai `#RRGGBB` huruf besar. */
export function dominantColor(data: Uint8ClampedArray): string {
  const pixels = Math.floor(data.length / 4);
  if (pixels === 0) return FALLBACK_COLOR;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < pixels * 4; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const hex = (sum: number) => Math.round(sum / pixels).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
}

// ---------- encode (main thread atau Web Worker) ----------

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type Drawable = ImageBitmap | AnyCanvas;

function makeCanvas(w: number, h: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function context(canvas: AnyCanvas): OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!ctx) throw new Error(T.encodeFailed);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Perkecil bertahap (setengah demi setengah) supaya hasil tetap tajam, lalu ke ukuran akhir. */
function scaleTo(source: Drawable, target: { w: number; h: number }): AnyCanvas {
  let current: Drawable = source;
  let cw = source.width;
  let ch = source.height;
  while (cw / 2 >= target.w && ch / 2 >= target.h) {
    const next = makeCanvas(Math.round(cw / 2), Math.round(ch / 2));
    context(next).drawImage(current, 0, 0, next.width, next.height);
    current = next;
    cw = next.width;
    ch = next.height;
  }
  const out = makeCanvas(target.w, target.h);
  context(out).drawImage(current, 0, 0, target.w, target.h);
  return out;
}

function toBlob(canvas: AnyCanvas, type: string, quality: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(T.encodeFailed))), type, quality),
  );
}

/** Langkah 4–8 dari bitmap yang sudah di-decode dengan orientasi EXIF. */
export async function encodeBitmap(bitmap: ImageBitmap): Promise<UploadVariants> {
  if (Math.max(bitmap.width, bitmap.height) > MAX_INPUT_DIMENSION) throw new Error(T.tooManyPixels);
  const sizes = targetSizes(bitmap.width, bitmap.height);
  const lgCanvas = scaleTo(bitmap, sizes.lg);
  const mdCanvas = scaleTo(lgCanvas, sizes.md);
  const smCanvas = scaleTo(mdCanvas, sizes.sm);
  const canvases: Record<VariantName, AnyCanvas> = { lg: lgCanvas, md: mdCanvas, sm: smCanvas };

  let ext: 'webp' | 'jpg' = 'webp';
  let lg = await toBlob(lgCanvas, 'image/webp', WEBP_QUALITY.lg);
  if (lg.type !== 'image/webp') ext = 'jpg';
  const type = ext === 'webp' ? 'image/webp' : 'image/jpeg';
  const quality = ext === 'webp' ? WEBP_QUALITY : JPEG_QUALITY;
  if (ext === 'jpg') lg = await toBlob(lgCanvas, type, quality.lg);
  if (lg.size > LG_SOFT_LIMIT) lg = await toBlob(lgCanvas, type, quality.lg - QUALITY_STEP);
  const md = await toBlob(canvases.md, type, quality.md);
  const sm = await toBlob(canvases.sm, type, quality.sm);

  const pixels = context(smCanvas).getImageData(0, 0, sizes.sm.w, sizes.sm.h).data;
  return {
    lg,
    md,
    sm,
    ext,
    w: sizes.lg.w,
    h: sizes.lg.h,
    mdWidth: sizes.md.w,
    smWidth: sizes.sm.w,
    color: dominantColor(pixels),
  };
}

export async function decodeAndEncode(file: Blob): Promise<UploadVariants> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(T.decodeFailed);
  }
  try {
    return await encodeBitmap(bitmap);
  } finally {
    bitmap.close();
  }
}

// ---------- Web Worker dengan cadangan main thread ----------

type WorkerReply = { id: number; ok: true; value: UploadVariants } | { id: number; ok: false; error: string };

let worker: Worker | null | undefined;
let nextId = 0;
const pending = new Map<number, { resolve(v: UploadVariants): void; reject(e: Error): void }>();

/** Tanda bahwa worker sendiri gagal (tidak termuat), bukan fotonya: coba lagi di main thread. */
class WorkerUnavailable extends Error {}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return (worker = null);
  try {
    const w = new Worker(new URL('./resize.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data;
      const entry = pending.get(reply.id);
      if (!entry) return;
      pending.delete(reply.id);
      if (reply.ok) entry.resolve(reply.value);
      else entry.reject(new Error(reply.error));
    };
    w.onerror = (event) => {
      event.preventDefault();
      worker = null;
      w.terminate();
      for (const entry of pending.values()) entry.reject(new WorkerUnavailable());
      pending.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/** Tiga varian siap unggah. Di Web Worker bila `OffscreenCanvas` ada, selain itu di main thread. */
export async function encodeVariants(file: Blob): Promise<UploadVariants> {
  const w = getWorker();
  if (w) {
    try {
      return await new Promise<UploadVariants>((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        w.postMessage({ id, file });
      });
    } catch (error) {
      if (!(error instanceof WorkerUnavailable)) throw error;
    }
  }
  return decodeAndEncode(file);
}
