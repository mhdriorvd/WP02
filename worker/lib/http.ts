// Lapisan HTTP bersama untuk semua rute Worker. Port dari WP01 `functions/_shared/cms.ts`.
import type { Env } from '../env';
import { isAuthenticatedRequest } from './auth';

export const CROSS_ORIGIN_ERROR = 'Permintaan dari situs lain ditolak.';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

export type BoundedText = { ok: true; text: string } | { ok: false; status: 400 | 413; error: string };

// Objek hasil dibuat baru per panggilan, supaya tidak ada objek modul yang bisa diubah pemanggil.
const tooLarge = (): BoundedText => ({ ok: false, status: 413, error: 'Ukuran data melebihi batas.' });
const unreadable = (): BoundedText => ({ ok: false, status: 400, error: 'Data permintaan tidak bisa dibaca.' });
const notUtf8 = (): BoundedText => ({ ok: false, status: 400, error: 'Data permintaan bukan teks UTF-8 yang valid.' });

/**
 * Baca body sebagai stream dengan penghitung byte dan berhenti (413) begitu melewati `max`, termasuk saat
 * `Content-Length` tidak ada atau tidak jujur. `Content-Length` yang sudah lebih besar dari `max` ditolak
 * sebelum membaca. UTF-8 yang tidak valid → 400.
 */
export async function readBoundedText(req: Request, max: number): Promise<BoundedText> {
  const declared = req.headers.get('Content-Length');
  if (declared !== null && Number(declared) > max) return tooLarge();
  if (req.body === null) return { ok: true, text: '' };

  const reader: ReadableStreamDefaultReader<Uint8Array> = req.body.getReader();
  // Berhenti membaca: sisa body dibatalkan (dan ditunggu) sebelum hasil dikembalikan.
  const stop = async (result: BoundedText): Promise<BoundedText> => {
    await reader.cancel().catch(() => undefined);
    return result;
  };
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false });
  let total = 0;
  let text = '';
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
    try {
      text += decoder.decode(chunk.value, { stream: true });
    } catch {
      return stop(notUtf8());
    }
  }
  try {
    text += decoder.decode();
  } catch {
    return notUtf8();
  }
  return { ok: true, text };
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
    return jsonResponse({ error: 'Sesi CMS tidak valid atau sudah berakhir. Masuk lagi dengan passcode.' }, 401);
  }
  return null;
}
