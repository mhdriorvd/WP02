// GET|HEAD /images/uploads/<file>: foto unggahan dari R2 untuk klien tanpa domain gambar (PRD §5.1 aturan 2).
import type { Env } from '../env';
import { UPLOAD_KEY_PREFIX, parseUploadFileName } from '../../shared';
import { jsonResponse } from '../lib/http';
import { UPLOAD_CACHE_CONTROL } from './upload';

/** Path URL foto unggahan; key R2 = path ini tanpa slash depan. */
export const UPLOAD_PATH_PREFIX = `/${UPLOAD_KEY_PREFIX}`;

const CONTENT_TYPES = { webp: 'image/webp', jpg: 'image/jpeg' } as const;
/** Content-Type tersimpan hanya dipakai bila berupa jenis gambar ini; selain itu menurut ekstensi. */
const SERVABLE_TYPES: ReadonlySet<string> = new Set(Object.values(CONTENT_TYPES));
/**
 * Etag yang aman diteruskan ke `onlyIf` R2 (etag R2 berupa hex, atau `hex-n` untuk multipart). workerd melempar
 * TypeError untuk etag bersyarat yang masih diapit tanda kutip (misalnya header `""x""`), jadi nilai lain hanya
 * dibandingkan di sini.
 */
const SAFE_ETAG_RE = /^[0-9A-Za-z-]+$/;

/** Nama file dari path, sudah di-decode; `null` bila decode gagal. Validasi nama dilakukan `parseUploadFileName`. */
function fileNameFrom(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname.slice(UPLOAD_PATH_PREFIX.length));
  } catch {
    return null;
  }
}

/** Isi `If-None-Match`: daftar etag tanpa `W/` dan tanda kutip, `any` untuk `*`, atau `null` bila tidak ada. */
function ifNoneMatch(request: Request): { any: boolean; etags: string[] } | null {
  const header = request.headers.get('If-None-Match');
  if (header === null) return null;
  const tags = header
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
  if (tags.length === 0) return null;
  if (tags.includes('*')) return { any: true, etags: [] };
  return { any: false, etags: tags.map((tag) => tag.replace(/^W\//, '').replace(/^"(.*)"$/, '$1')) };
}

/** `get` dengan `onlyIf` yang tidak terpenuhi mengembalikan objek tanpa body. */
function hasBody(object: R2Object | R2ObjectBody): object is R2ObjectBody {
  return 'body' in object;
}

function matches(wanted: { any: boolean; etags: string[] } | null, object: R2Object): boolean {
  return wanted !== null && (wanted.any || wanted.etags.includes(object.etag));
}

function imageHeaders(object: R2Object, ext: keyof typeof CONTENT_TYPES): Headers {
  const stored = object.httpMetadata?.contentType?.toLowerCase().split(';')[0].trim();
  return new Headers({
    'Content-Type': stored !== undefined && SERVABLE_TYPES.has(stored) ? stored : CONTENT_TYPES[ext],
    'Cache-Control': UPLOAD_CACHE_CONTROL,
    ETag: object.httpEtag,
    'X-Content-Type-Options': 'nosniff',
  });
}

function notModified(object: R2Object, ext: keyof typeof CONTENT_TYPES): Response {
  const headers = imageHeaders(object, ext);
  headers.delete('Content-Type');
  return new Response(null, { status: 304, headers });
}

function notFound(isHead: boolean): Response {
  const response = jsonResponse({ error: 'Foto tidak ditemukan.' }, 404);
  return isHead ? new Response(null, { status: 404, headers: response.headers }) : response;
}

/**
 * Nama file harus lolos `parseUploadFileName` (juga setelah decode, jadi `..%2F`, `%5C`, dan path bersarang
 * ditolak); key R2 disusun dari hasil parse, bukan dari input. Path lain di bawah `/images/uploads/` → 404 JSON,
 * tidak pernah fallback SPA. GET mengalirkan `object.body`; HEAD (dan GET dengan `If-None-Match: *`) memakai
 * `head()`. `If-None-Match` yang cocok (lemah, daftar, atau `*`) → 304 tanpa body. Satu subrequest R2 per request.
 */
export async function handleUploadedImage(request: Request, env: Env, pathname: string): Promise<Response> {
  const isHead = request.method === 'HEAD';
  if (!isHead && request.method !== 'GET') {
    return jsonResponse({ error: 'Metode tidak didukung untuk endpoint ini.' }, 405, { Allow: 'GET, HEAD' });
  }
  const name = fileNameFrom(pathname);
  const file = name === null ? null : parseUploadFileName(name);
  if (!file) return notFound(isHead);
  const key = `${UPLOAD_KEY_PREFIX}${file.id}-${file.variant}.${file.ext}`;
  const wanted = ifNoneMatch(request);

  // HEAD, dan GET dengan `If-None-Match: *` (cocok untuk objek apa pun yang ada): cukup `head()`, tanpa body.
  if (isHead || wanted?.any === true) {
    const object = await env.CMS_BUCKET.head(key);
    if (!object) return notFound(isHead);
    if (matches(wanted, object)) return notModified(object, file.ext);
    return new Response(null, { status: 200, headers: imageHeaders(object, file.ext) });
  }

  // Etag pertama yang aman diperiksa R2 sendiri (cocok → objek tanpa body, tidak ada byte yang dikirim). Etag
  // lain dalam daftar diperiksa di sini; bila cocok, stream dibatalkan.
  const conditional = wanted?.etags[0];
  const object =
    conditional !== undefined && SAFE_ETAG_RE.test(conditional)
      ? await env.CMS_BUCKET.get(key, { onlyIf: { etagDoesNotMatch: conditional } })
      : await env.CMS_BUCKET.get(key);
  if (!object) return notFound(false);
  if (!hasBody(object)) return notModified(object, file.ext);
  if (matches(wanted, object)) {
    await object.body.cancel();
    return notModified(object, file.ext);
  }
  return new Response(object.body, { status: 200, headers: imageHeaders(object, file.ext) });
}
