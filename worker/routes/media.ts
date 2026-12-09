// GET /api/cms/media dan POST /api/cms/media/delete: daftar foto unggahan dan pembersihan (PRD §10.8).
import type { Env } from '../env';
import { UPLOAD_ID_RE, UPLOAD_KEY_PREFIX, collectPhotoIds, parseUploadFileName, type Variant } from '../../shared';
import { isRecord, jsonResponse, readBoundedText, requireAuth, requireJsonContentType } from '../lib/http';
import { maxPhotosFrom, readContent, readHistoryIndex, readStarter, type StoredContent } from '../lib/store';
import { UPLOAD_QUOTA_MAX_PAGES } from './upload';

/**
 * Batas halaman `list` (1000 key per halaman), sama dengan kuota upload supaya `count` di layar media dan 409
 * upload selalu sepakat. Bila daftar masih berlanjut setelah batas ini, respons membawa `truncated: true`.
 *
 * Subrequest kasus terburuk (paket Free: 50 per invocation), dengan fetch seed ke ASSETS ikut dihitung:
 * - daftar: `readContent` 3 (get konten + get starter + seed) + get starter 1 + `readHistoryIndex` 32 (indeks
 *   hilang: get + 5 list + 20 get + put + 5 delete) + 10 list = 46.
 * - hapus: sama dengan daftar + 1 `delete(keys[])` = 47.
 * Jalur biasa (indeks riwayat utuh, satu halaman foto): 4 untuk daftar, 5 untuk hapus.
 */
export const MEDIA_LIST_MAX_PAGES = UPLOAD_QUOTA_MAX_PAGES;
/** Maksimal id per permintaan hapus. Tiap id paling banyak 6 file (3 varian × 2 ekstensi): ≤ 600 key, satu batch. */
export const MEDIA_DELETE_MAX_IDS = 100;
/** 100 id × 18 byte + kerangka JSON ≈ 2 KB; sisanya ruang untuk spasi. */
const DELETE_BODY_MAX_BYTES = 8 * 1024;

const INVALID_IDS = 'Daftar foto yang akan dihapus tidak valid.';
const CONTENT_UNREADABLE = 'Konten situs tidak terbaca. Pulihkan dari riwayat dulu sebelum menghapus foto.';

interface UploadFile {
  key: string;
  name: string;
  id: string;
  variant: Variant;
  size: number;
}

/**
 * File foto unggahan dari `list` berhalaman. Key yang namanya tidak lolos `parseUploadFileName` diabaikan (tidak
 * bisa disajikan maupun dihapus lewat API).
 */
async function listUploads(env: Env): Promise<{ files: UploadFile[]; truncated: boolean }> {
  const files: UploadFile[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MEDIA_LIST_MAX_PAGES; page++) {
    const listing = await env.CMS_BUCKET.list({ prefix: UPLOAD_KEY_PREFIX, cursor, limit: 1000 });
    for (const object of listing.objects) {
      const name = object.key.slice(UPLOAD_KEY_PREFIX.length);
      const parsed = parseUploadFileName(name);
      if (parsed) files.push({ key: object.key, name, id: parsed.id, variant: parsed.variant, size: object.size });
    }
    if (!listing.truncated) return { files, truncated: false };
    cursor = listing.cursor;
  }
  console.warn(JSON.stringify({ message: 'cms media listing hit page cap', pages: MEDIA_LIST_MAX_PAGES, files: files.length }));
  return { files, truncated: true };
}

/** `live`: id di konten aktif atau starter. `history`: id di `photoIds` salah satu versi riwayat. */
interface References {
  live: Set<string>;
  history: Set<string>;
}

async function readReferences(env: Env, stored: StoredContent): Promise<References> {
  const live = collectPhotoIds(stored.content);
  // Starter yang sedang disajikan sudah tercakup konten aktif; selain itu dibaca sendiri. Starter yang rusak tetap
  // melindungi id yang bisa dibaca dari teksnya.
  if (stored.source !== 'starter') {
    const starter = await readStarter(env);
    const ids = starter.state === 'valid' ? collectPhotoIds(starter.content) : starter.state === 'invalid' ? starter.photoIds : [];
    for (const id of ids) live.add(id);
  }
  const history = new Set<string>();
  for (const entry of await readHistoryIndex(env)) for (const id of entry.photoIds) history.add(id);
  return { live, history };
}

interface MediaItem {
  id: string;
  files: string[];
  bytes: number;
  referenced: boolean;
  historyOnly: boolean;
}

/**
 * GET /api/cms/media. `items` mencakup setiap id yang punya file unggahan, termasuk upload setengah jadi (tanpa
 * `lg`). `count` = jumlah id dengan file `lg` (aturan kuota upload). `referenced` = dirujuk konten aktif, starter,
 * atau riwayat; `historyOnly` = hanya lewat riwayat (CMS menjelaskan kenapa belum bisa dihapus).
 */
export async function handleMediaList(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  const stored = await readContent(env, new URL(request.url).origin);
  const refs = await readReferences(env, stored);
  const { files, truncated } = await listUploads(env);

  const byId = new Map<string, MediaItem>();
  let count = 0;
  let totalBytes = 0;
  for (const file of files) {
    let item = byId.get(file.id);
    if (!item) {
      const live = refs.live.has(file.id);
      const inHistory = refs.history.has(file.id);
      item = { id: file.id, files: [], bytes: 0, referenced: live || inHistory, historyOnly: !live && inHistory };
      byId.set(file.id, item);
    }
    item.files.push(file.name);
    item.bytes += file.size;
    totalBytes += file.size;
    if (file.variant === 'lg') count++;
  }
  return jsonResponse({ items: [...byId.values()], count, totalBytes, maxPhotos: maxPhotosFrom(env), truncated });
}

/** `{ ids }` berisi 1–100 id `ph-<12 hex>`; duplikat dibuang (urutan pertama dipertahankan). Selain itu `null`. */
function parseIds(text: string): string[] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !Array.isArray(raw.ids)) return null;
  const input: unknown[] = raw.ids;
  if (input.length < 1 || input.length > MEDIA_DELETE_MAX_IDS) return null;
  const ids: string[] = [];
  for (const id of input) {
    if (typeof id !== 'string' || !UPLOAD_ID_RE.test(id)) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * POST /api/cms/media/delete. Id yang dirujuk (konten aktif, starter, atau riwayat) masuk `skipped`. Key yang
 * dihapus diambil dari daftar R2 (nama yang lolos `parseUploadFileName` dengan id yang diminta), tidak pernah
 * disusun dari input, lalu dihapus dengan satu `delete(keys[])`. Id tanpa file sama sekali masuk `deleted`
 * (hapus idempoten: hasil akhirnya sama, tidak ada file), kecuali daftar terpotong di batas halaman: id yang
 * tidak terlihat masuk `skipped`, karena filenya mungkin ada di luar halaman yang dibaca. Kedua daftar mengikuti
 * urutan permintaan.
 */
export async function handleMediaDelete(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  if (!requireJsonContentType(request)) return jsonResponse({ error: 'Content-Type harus application/json.' }, 415);
  const body = await readBoundedText(request, DELETE_BODY_MAX_BYTES);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);
  const ids = parseIds(body.text);
  if (!ids) return jsonResponse({ error: INVALID_IDS }, 400);

  const stored = await readContent(env, new URL(request.url).origin);
  // Konten yang tidak terbaca membuat semua foto unggahan tampak tak terpakai.
  if (stored.r2Present && stored.source !== 'r2') return jsonResponse({ error: CONTENT_UNREADABLE }, 409);
  const refs = await readReferences(env, stored);
  const isReferenced = (id: string) => refs.live.has(id) || refs.history.has(id);
  const candidates = new Set(ids.filter((id) => !isReferenced(id)));

  let keys: string[] = [];
  const seen = new Set<string>();
  let truncated = false;
  if (candidates.size > 0) {
    const listing = await listUploads(env);
    truncated = listing.truncated;
    const matched = listing.files.filter((file) => candidates.has(file.id));
    keys = matched.map((file) => file.key);
    for (const file of matched) seen.add(file.id);
    if (keys.length > 0) await env.CMS_BUCKET.delete(keys);
  }

  const deleted: string[] = [];
  const skipped: string[] = [];
  for (const id of ids) {
    if (!candidates.has(id) || (truncated && !seen.has(id))) skipped.push(id);
    else deleted.push(id);
  }
  console.log(JSON.stringify({ message: 'cms media deleted', deleted: deleted.length, skipped: skipped.length, files: keys.length }));
  return jsonResponse({ deleted, skipped });
}
