import type { Photo, PortfolioContent } from './schema/types';

export type Variant = 'sm' | 'md' | 'lg';

/** Prefix key R2 foto unggahan. Key = path URL tanpa slash depan: `images/uploads/<id>-<v>.<ext>`. */
export const UPLOAD_KEY_PREFIX = 'images/uploads/';

const UPLOAD_SRC_PREFIX = `/${UPLOAD_KEY_PREFIX}`;
const ALL_VARIANTS: readonly Variant[] = ['sm', 'md', 'lg'];
/** Id foto unggahan: `ph-` + 12 hex. Dipakai juga oleh upload (Task 7) dan hapus media (Task 8). */
export const UPLOAD_ID_RE = /^ph-[0-9a-f]{12}$/;
const UPLOAD_FILE_RE = new RegExp(`^(${UPLOAD_ID_RE.source.slice(1, -1)})-(sm|md|lg)\\.(webp|jpg)$`);

/**
 * URL satu varian: `${src}-${v}.${ext}`. Hanya foto unggahan (`src` diawali `/images/uploads/`)
 * yang diberi prefix `imageBaseUrl` (slash di akhirnya dibuang, spasi di tepinya di-trim); foto demo selalu dari origin situs.
 * `imageBaseUrl` kosong menghasilkan path relatif ke origin.
 */
export function photoVariantUrl(photo: Pick<Photo, 'src' | 'ext'>, v: Variant, imageBaseUrl: string): string {
  const path = `${photo.src}-${v}.${photo.ext}`;
  return photo.src.startsWith(UPLOAD_SRC_PREFIX) ? imageBaseUrl.trim().replace(/\/+$/, '') + path : path;
}

/**
 * Nilai `srcset`: `"<url> <lebar>w, …"` dengan lebar aktual dari `photo.variants`. Varian yang
 * lebarnya sama dengan varian sebelumnya dilewati, karena deskriptor ganda membuat srcset tidak valid.
 */
export function photoSrcSet(
  photo: Pick<Photo, 'src' | 'ext' | 'variants'>,
  imageBaseUrl: string,
  vs: readonly Variant[] = ALL_VARIANTS,
): string {
  const seen = new Set<number>();
  const parts: string[] = [];
  for (const v of vs) {
    const width = photo.variants[v];
    if (seen.has(width)) continue;
    seen.add(width);
    parts.push(`${photoVariantUrl(photo, v, imageBaseUrl)} ${width}w`);
  }
  return parts.join(', ');
}

/**
 * Semua id foto di konten. Validator menjamin `src` diakhiri `id`, jadi id cukup untuk mencocokkan
 * file di R2. Toleran terhadap data yang belum divalidasi (misalnya file riwayat saat indeks
 * dibangun ulang): entri yang bukan objek atau tanpa `id` teks dilewati.
 */
export function collectPhotoIds(content: Pick<PortfolioContent, 'photos'>): Set<string> {
  const ids = new Set<string>();
  const photos: unknown = content?.photos;
  if (!Array.isArray(photos)) return ids;
  for (const photo of photos) {
    const id: unknown = photo !== null && typeof photo === 'object' ? (photo as { id?: unknown }).id : undefined;
    if (typeof id === 'string') ids.add(id);
  }
  return ids;
}

/** Mengurai nama file unggahan `ph-<12 hex>-<sm|md|lg>.<webp|jpg>`; selain itu `null`. */
export function parseUploadFileName(name: string): { id: string; variant: Variant; ext: 'webp' | 'jpg' } | null {
  const m = UPLOAD_FILE_RE.exec(name);
  return m ? { id: m[1], variant: m[2] as Variant, ext: m[3] as 'webp' | 'jpg' } : null;
}
