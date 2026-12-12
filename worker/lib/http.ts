// Lapisan HTTP bersama untuk semua rute Worker. Port dari WP01 `functions/_shared/cms.ts`.
import type { Env } from '../env';
import { isAuthenticatedRequest } from './auth';

export const CROSS_ORIGIN_ERROR = 'Requests from other sites are not allowed.';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Ringkasan error untuk log terstruktur: nama + pesan, tanpa stack atau isi data. */
export function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'Non-Error value thrown';
}

/**
 * Respons JSON tanpa cache. Header keamanan dipasang router (`worker/index.ts`) pada setiap respons API,
 * karena CSP membutuhkan origin gambar dari env.
 */
export function jsonResponse(data: unknown, status = 200, extra?: Record<string, string>): Response {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  if (extra) for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(JSON.stringify(data), { status, headers });
}

/** Origin gambar yang aman untuk CSP dan URL, atau `''`. */
function imageOrigin(raw: string | undefined): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return '';
  }
  // Hostname dibatasi ke karakter DNS biasa (IDN sudah jadi punycode), agar `;` atau `'` tidak bisa
  // menyusup ke CSP.
  if (!/^[a-z0-9.-]+$/.test(url.hostname)) return '';
  if (url.protocol === 'https:') return url.origin;
  if (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) return url.origin;
  return '';
}

/**
 * Satu-satunya sumber origin gambar (CSP, `#site-config`, `photoVariantUrl`, `og:image`): `IMAGE_BASE_URL`
 * di-trim dan di-parse; wajib `https:` (atau `http:` untuk localhost/127.0.0.1). Selain itu `''`.
 */
export function imageBaseFrom(env: Env): string {
  return imageOrigin(env.IMAGE_BASE_URL);
}

export function applySecurityHeaders(h: Headers, imageBaseUrl: string): void {
  // Divalidasi ulang di sini juga, agar nilai mentah tidak pernah bisa masuk ke CSP.
  const img = imageOrigin(imageBaseUrl);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      img ? `img-src 'self' data: blob: ${img}` : "img-src 'self' data: blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  );
}

type BoundedFailure = { ok: false; status: 400 | 413; error: string };
export type BoundedBytes = { ok: true; bytes: Uint8Array } | BoundedFailure;
export type BoundedText = { ok: true; text: string } | BoundedFailure;

// Objek hasil dibuat baru per panggilan, supaya tidak ada objek modul yang bisa diubah pemanggil.
const tooLarge = (): BoundedFailure => ({ ok: false, status: 413, error: 'The request is too large.' });
const unreadable = (): BoundedFailure => ({ ok: false, status: 400, error: 'The request could not be read.' });
const notUtf8 = (): BoundedFailure => ({ ok: false, status: 400, error: 'The request is not valid UTF-8 text.' });

/**
 * Baca body sebagai stream dengan penghitung byte dan berhenti (413) begitu melewati `max`, termasuk saat
 * `Content-Length` tidak ada atau tidak jujur. `Content-Length` yang sudah lebih besar dari `max` ditolak
 * sebelum membaca. Stream yang gagal dibaca (misalnya klien memutus koneksi) → 400.
 */
export async function readBoundedBytes(req: Request, max: number): Promise<BoundedBytes> {
  const declared = req.headers.get('Content-Length');
  if (declared !== null && Number(declared) > max) return tooLarge();
  if (req.body === null) return { ok: true, bytes: new Uint8Array(0) };

  const reader: ReadableStreamDefaultReader<Uint8Array> = req.body.getReader();
  // Berhenti membaca: sisa body dibatalkan (dan ditunggu) sebelum hasil dikembalikan.
  const stop = async (result: BoundedFailure): Promise<BoundedFailure> => {
    await reader.cancel().catch(() => undefined);
    return result;
  };
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch {
      return unreadable();
    }
    if (chunk.done) break;
    if (!(chunk.value instanceof Uint8Array)) return stop(unreadable());
    total += chunk.value.byteLength;
    if (total > max) return stop(tooLarge());
    chunks.push(chunk.value);
  }
  if (chunks.length === 1) return { ok: true, bytes: chunks[0] };
  // Satu salinan untuk menyatukan chunk; tidak ada salinan lain.
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return { ok: true, bytes };
}

/** `readBoundedBytes` lalu decode UTF-8 ketat: UTF-8 yang tidak valid atau terpotong → 400. */
export async function readBoundedText(req: Request, max: number): Promise<BoundedText> {
  const read = await readBoundedBytes(req, max);
  if (!read.ok) return read;
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(read.bytes) };
  } catch {
    return notUtf8();
  }
}

/** Jenis gambar dari magic byte (minimal 12 byte pertama). Disalin dari WP01 `functions/_shared/cms.ts`. */
export function detectImageMimeFromBytes(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

/** `Sec-Fetch-Site` dan `Origin` (bila ada) harus menunjuk origin yang sama dengan request. */
export function isSameOriginRequest(req: Request): boolean {
  const secFetchSite = req.headers.get('Sec-Fetch-Site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false;

  const origin = req.headers.get('Origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(req.url).origin) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function requireJsonContentType(req: Request): boolean {
  const contentType = req.headers.get('Content-Type') ?? '';
  return contentType.toLowerCase().split(';')[0].trim() === 'application/json';
}

/**
 * Penjaga rute CMS: 403 untuk method selain GET/HEAD dari origin lain, 401 tanpa sesi yang sah,
 * `null` bila lolos.
 */
export async function requireAuth(req: Request, env: Env): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD' && !isSameOriginRequest(req)) {
    return jsonResponse({ error: CROSS_ORIGIN_ERROR }, 403);
  }
  if (!(await isAuthenticatedRequest(req, env))) {
    return jsonResponse({ error: 'Your CMS session is invalid or has expired. Sign in again with the passcode.' }, 401);
  }
  return null;
}
