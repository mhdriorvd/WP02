// POST /api/cms/upload: satu foto dalam tiga varian (lg, md, sm) yang sudah diperkecil di browser.
import type { Env } from '../env';
import { HEX_RE, UPLOAD_KEY_PREFIX, parseUploadFileName, type Photo, type Variant } from '../../shared';
import { detectImageMimeFromBytes, jsonResponse, readBoundedBytes, requireAuth } from '../lib/http';
import { maxPhotosFrom } from '../lib/store';

/** Batas seluruh body multipart: tiga varian maksimal (± 5,8 MB) plus field teks. */
export const UPLOAD_MAX_BODY_BYTES = 6 * 1024 * 1024;
/** Batas per varian (PRD §10.4). */
export const UPLOAD_VARIANT_MAX_BYTES: Readonly<Record<Variant, number>> = { lg: 4_194_304, md: 1_572_864, sm: 307_200 };
/**
 * Batas halaman `list` (1000 key per halaman) saat menghitung kuota: 10 halaman = 10.000 objek ≈ 3.333 foto.
 * Paket Free mengizinkan 50 subrequest per invocation; kasus terburuk satu upload = 10 list + 3 put + 1 delete
 * (rollback) = 14. Bila daftar masih berlanjut setelah batas ini, kuota dianggap tercapai (gagal tertutup).
 */
export const UPLOAD_QUOTA_MAX_PAGES = 10;
export const UPLOAD_CACHE_CONTROL = 'public, max-age=31536000, immutable';
/** Lebar/tinggi maksimal varian lg (sama dengan batas validator konten). */
const MAX_DIMENSION = 2400;
/** Urutan cek ukuran dan magic byte (sesuai PRD §10.4). */
const CHECK_ORDER: readonly Variant[] = ['lg', 'md', 'sm'];
/** Urutan tulis: lg terakhir, karena kuota menghitung file lg; upload yang terputus tanpa rollback tidak memakan kuota. */
const WRITE_ORDER: readonly Variant[] = ['sm', 'md', 'lg'];
const CONTENT_TYPES = { webp: 'image/webp', jpg: 'image/jpeg' } as const;
type Ext = keyof typeof CONTENT_TYPES;

const INCOMPLETE = 'The upload is incomplete.';

interface UploadFields {
  files: Record<Variant, File>;
  ext: Ext;
  w: number;
  h: number;
  mdWidth: number;
  smWidth: number;
  color: string;
}

function isMultipart(request: Request): boolean {
  const contentType = request.headers.get('Content-Type') ?? '';
  return contentType.toLowerCase().split(';')[0].trim() === 'multipart/form-data';
}

/** Bilangan bulat 1…2400 dari field teks; selain itu `null`. */
function dimension(form: FormData, name: string): number | null {
  const raw = form.get(name);
  if (typeof raw !== 'string' || !/^\d{1,4}$/.test(raw)) return null;
  const value = Number(raw);
  return value >= 1 && value <= MAX_DIMENSION ? value : null;
}

function isExt(value: string): value is Ext {
  return Object.hasOwn(CONTENT_TYPES, value);
}

/** Semua field ada dan valid (file harus berupa File, bukan teks), atau `null`. */
function readFields(form: FormData): UploadFields | null {
  const lg = form.get('lg');
  const md = form.get('md');
  const sm = form.get('sm');
  if (!(lg instanceof Blob) || !(md instanceof Blob) || !(sm instanceof Blob)) return null;

  const ext = form.get('ext');
  const color = form.get('color');
  if (typeof ext !== 'string' || !isExt(ext)) return null;
  if (typeof color !== 'string' || !HEX_RE.test(color)) return null;

  const w = dimension(form, 'w');
  const h = dimension(form, 'h');
  const mdWidth = dimension(form, 'mdWidth');
  const smWidth = dimension(form, 'smWidth');
  if (w === null || h === null || mdWidth === null || smWidth === null) return null;
  if (smWidth > mdWidth || mdWidth > w) return null;

  return { files: { lg, md, sm }, ext, w, h, mdWidth, smWidth, color };
}

/** Hanya 16 byte pertama yang dibaca, agar file tidak disalin ke memori JS. */
async function matchesExt(file: Blob, ext: Ext): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return detectImageMimeFromBytes(head) === CONTENT_TYPES[ext];
}

/**
 * Jumlah foto unggahan = jumlah file `-lg` di bawah `images/uploads/`. Berhenti begitu kuota tercapai.
 * Cek ini tidak atomik: upload yang berjalan paralel (PRD §10.4 langkah 7: 2 file sekaligus di desktop) bisa
 * sama-sama lolos di batas kuota, jadi kuota bisa terlampaui sebanyak jumlah upload paralel. Editor Plan 4
 * mengunggah satu per satu bila sisa kuota (dari `/api/cms/media`) lebih kecil dari jumlah antrean.
 */
async function quotaReached(env: Env, maxPhotos: number): Promise<boolean> {
  let count = 0;
  let cursor: string | undefined;
  for (let page = 0; page < UPLOAD_QUOTA_MAX_PAGES; page++) {
    if (count >= maxPhotos) return true;
    const listing = await env.CMS_BUCKET.list({ prefix: UPLOAD_KEY_PREFIX, cursor, limit: 1000 });
    for (const object of listing.objects) {
      if (parseUploadFileName(object.key.slice(UPLOAD_KEY_PREFIX.length))?.variant === 'lg') count++;
    }
    if (!listing.truncated) return count >= maxPhotos;
    cursor = listing.cursor;
  }
  if (count >= maxPhotos) return true;
  console.warn(JSON.stringify({ message: 'cms upload quota scan hit page cap, refusing upload', pages: UPLOAD_QUOTA_MAX_PAGES, counted: count }));
  return true;
}

/** Id `ph-` + 12 hex dari `crypto.getRandomValues` (48 bit; tabrakan diabaikan untuk ribuan foto). */
function newPhotoId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'ph-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'Non-Error value thrown';
}

/**
 * Tulis ketiga varian. Bila satu `put` gagal, ketiga key dihapus dengan satu `delete(keys[])` (key yang belum
 * ditulis diabaikan R2), sehingga tidak ada upload setengah jadi. Mengembalikan `false` bila gagal.
 */
async function writeVariants(env: Env, id: string, fields: UploadFields): Promise<boolean> {
  const keys = WRITE_ORDER.map((v) => `${UPLOAD_KEY_PREFIX}${id}-${v}.${fields.ext}`);
  const httpMetadata: R2HTTPMetadata = { contentType: CONTENT_TYPES[fields.ext], cacheControl: UPLOAD_CACHE_CONTROL };
  try {
    for (const [i, v] of WRITE_ORDER.entries()) {
      await env.CMS_BUCKET.put(keys[i], fields.files[v], { httpMetadata });
    }
    return true;
  } catch (error) {
    let rolledBack = true;
    try {
      await env.CMS_BUCKET.delete(keys);
    } catch {
      rolledBack = false;
    }
    console.error(JSON.stringify({ message: 'cms upload write failed, rolled back', id, rolledBack, error: describeError(error) }));
    return false;
  }
}

/**
 * Urutan cek: auth → multipart → body terbatas (6 MB, juga tanpa `Content-Length`) → field → ukuran tiap varian →
 * magic byte tiap varian → kuota → tulis. Semua cek selesai sebelum `put` pertama.
 */
export async function handleUpload(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  if (!isMultipart(request)) return jsonResponse({ error: 'Uploads must be multipart/form-data.' }, 415);

  const body = await readBoundedBytes(request, UPLOAD_MAX_BODY_BYTES);
  if (!body.ok) {
    return jsonResponse({ error: body.status === 413 ? 'The upload is too large.' : INCOMPLETE }, body.status);
  }
  let form: FormData;
  try {
    // Parse multipart native di workerd dari byte yang sudah dibatasi; header asli membawa boundary.
    form = await new Response(body.bytes, { headers: { 'Content-Type': request.headers.get('Content-Type') ?? '' } }).formData();
  } catch {
    return jsonResponse({ error: INCOMPLETE }, 400);
  }

  const fields = readFields(form);
  if (!fields) return jsonResponse({ error: INCOMPLETE }, 400);
  for (const v of CHECK_ORDER) {
    if (fields.files[v].size > UPLOAD_VARIANT_MAX_BYTES[v]) {
      return jsonResponse({ error: `File ${v} is too large.` }, 413);
    }
  }
  for (const v of CHECK_ORDER) {
    if (!(await matchesExt(fields.files[v], fields.ext))) {
      return jsonResponse({ error: `File ${v} does not match the ${fields.ext} format.` }, 422);
    }
  }
  const maxPhotos = maxPhotosFrom(env);
  if (await quotaReached(env, maxPhotos)) {
    return jsonResponse({ error: `The limit of ${maxPhotos} photos has been reached. Delete old photos first.` }, 409);
  }

  const id = newPhotoId();
  if (!(await writeVariants(env, id, fields))) {
    return jsonResponse({ error: 'The upload could not be saved. Try again.' }, 500);
  }
  const photo: Photo = {
    id,
    src: `/${UPLOAD_KEY_PREFIX}${id}`,
    ext: fields.ext,
    variants: { sm: fields.smWidth, md: fields.mdWidth, lg: fields.w },
    w: fields.w,
    h: fields.h,
    color: fields.color,
    alt: '',
    caption: '',
    seriesId: null,
    inMarquee: false,
    focusX: 50,
    focusY: 50,
  };
  console.log(JSON.stringify({ message: 'cms photo uploaded', id }));
  return jsonResponse({ ok: true, photo });
}
