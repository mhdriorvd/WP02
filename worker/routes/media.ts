// GET /api/cms/media dan POST /api/cms/media/delete: daftar foto unggahan dan pembersihan (PRD §10.8).
import type { Env } from '../env';
import { UPLOAD_ID_RE, UPLOAD_KEY_PREFIX, collectPhotoIds, parseUploadFileName, type Variant } from '../../shared';
import { isRecord, jsonResponse, readBoundedText, requireAuth, requireJsonContentType } from '../lib/http';
import { maxPhotosFrom, readContent, readHistoryIndex, readStarter, type StarterContent, type StoredContent } from '../lib/store';
import { UPLOAD_QUOTA_MAX_PAGES } from './upload';

/**
 * Batas halaman `list` (1000 key per halaman), sama dengan kuota upload supaya `count` di layar media dan 409
 * upload selalu sepakat. Bila daftar masih berlanjut setelah batas ini, respons membawa `truncated: true`.
 *
 * Subrequest kasus terburuk (paket Free: 50 per invocation), dengan fetch seed ke ASSETS ikut dihitung; diuji di
 * `test/worker/media.test.ts` ("subrequest budget"):
 * - daftar: `readContent` 3 (get konten + get starter + seed; starter dipakai ulang) + `readHistoryIndex` 28
 *   (indeks hilang: get + 5 list + 20 get + put + 1 delete) + 10 list = 41.
 * - hapus: sama dengan daftar + 1 `delete(keys[])` = 42.
 * Jalur biasa (konten valid, indeks riwayat utuh, satu halaman foto): 4 untuk daftar, 5 untuk hapus.
 */
export const MEDIA_LIST_MAX_PAGES = UPLOAD_QUOTA_MAX_PAGES;
/** Maksimal id per permintaan hapus. Tiap id paling banyak 6 file (3 varian × 2 ekstensi): ≤ 600 key, satu batch. */
export const MEDIA_DELETE_MAX_IDS = 100;
/** 100 id × 18 byte + kerangka JSON ≈ 2 KB; sisanya ruang untuk spasi. */
const DELETE_BODY_MAX_BYTES = 8 * 1024;

const INVALID_IDS = 'The list of photos to delete is not valid.';
const CONTENT_UNREADABLE = 'The site content cannot be read. Restore it from history before deleting photos.';
const STARTER_UNREADABLE = 'The starter content cannot be read. Fix it before deleting photos.';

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
 *
 * Bila daftar terpotong di batas halaman, file id terakhir yang terlihat ikut dibuang: key terurut leksikografis,
 * jadi varian satu id selalu berdampingan, dan batas halaman bisa jatuh di antara varian itu. Id tersebut
 * diperlakukan seperti belum terlihat (tidak dihitung, tidak dihapus sebagian).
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
  const lastId = files.at(-1)?.id;
  return { files: files.filter((file) => file.id !== lastId), truncated: true };
}

/** `live`: id di konten aktif atau starter. `history`: id di `photoIds` salah satu versi riwayat. */
interface References {
  live: Set<string>;
  history: Set<string>;
}

/** Starter yang ada tetapi bukan JSON: tidak ada id foto yang bisa dilindungi. */
function starterUnparseable(starter: StarterContent): boolean {
  return starter.state === 'invalid' && !starter.parseable;
}

/** Konten aktif + starter + riwayat. `starter` sudah dibaca pemanggil (dari `readContent` bila tersedia). */
async function readReferences(env: Env, stored: StoredContent, starter: StarterContent): Promise<References> {
  const live = collectPhotoIds(stored.content);
  // Starter yang tidak lolos validasi tetap melindungi id yang bisa dibaca dari JSON-nya.
  const starterIds = starter.state === 'valid' ? collectPhotoIds(starter.content) : starter.state === 'invalid' ? starter.photoIds : [];
  for (const id of starterIds) live.add(id);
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
 * `contentReadable`/`starterReadable` = false bila hapus akan ditolak 409, supaya CMS bisa memberi peringatan.
 */
export async function handleMediaList(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  const stored = await readContent(env, new URL(request.url).origin);
  const starter = stored.starter ?? (await readStarter(env));
  const refs = await readReferences(env, stored, starter);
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
  return jsonResponse({
    items: [...byId.values()],
    count,
    totalBytes,
    maxPhotos: maxPhotosFrom(env),
    truncated,
    contentReadable: !(stored.r2Present && stored.source !== 'r2'),
    starterReadable: !starterUnparseable(starter),
  });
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
 * POST /api/cms/media/delete. Ditolak 409 bila `cms/content.json` ada tetapi tidak terbaca, atau `cms/starter.json`
 * ada tetapi bukan JSON: foto yang dirujuknya akan tampak tak terpakai. Id yang dirujuk (konten aktif, starter,
 * atau riwayat) masuk `skipped`. Key yang dihapus diambil dari daftar R2 (nama yang lolos `parseUploadFileName`
 * dengan id yang diminta), tidak pernah disusun dari input, lalu dihapus dengan satu `delete(keys[])`. Id tanpa
 * file sama sekali masuk `deleted` (hapus idempoten: hasil akhirnya sama, tidak ada file), kecuali daftar
 * terpotong di batas halaman: id yang tidak terlihat masuk `skipped`, karena filenya mungkin ada di luar halaman
 * yang dibaca. Kedua daftar mengikuti urutan permintaan.
 */
export async function handleMediaDelete(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  if (!requireJsonContentType(request)) return jsonResponse({ error: 'Content-Type must be application/json.' }, 415);
  const body = await readBoundedText(request, DELETE_BODY_MAX_BYTES);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);
  const ids = parseIds(body.text);
  if (!ids) return jsonResponse({ error: INVALID_IDS }, 400);

  const stored = await readContent(env, new URL(request.url).origin);
  if (stored.r2Present && stored.source !== 'r2') return jsonResponse({ error: CONTENT_UNREADABLE }, 409);
  const starter = stored.starter ?? (await readStarter(env));
  if (starterUnparseable(starter)) return jsonResponse({ error: STARTER_UNREADABLE }, 409);
  const refs = await readReferences(env, stored, starter);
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
