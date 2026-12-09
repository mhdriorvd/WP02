// Konten situs di R2: baca (dengan konten awal klien dan seed sebagai cadangan), simpan dengan ETag, riwayat
// versi, dan reset.
import type { Env } from '../env';
import { LIMITS, collectPhotoIds, migrateContent, validateContent, type PortfolioContent } from '../../shared';
import { isRecord } from './http';

export const CONTENT_KEY = 'cms/content.json';
/**
 * Konten awal klien, ditulis `client:new` bersama `cms/content.json` (PRD §12.4 langkah 7). Cadangan baca sebelum
 * seed bawaan dan tujuan reset, supaya persona demo tidak pernah muncul di situs klien.
 */
export const STARTER_KEY = 'cms/starter.json';
export const HISTORY_PREFIX = 'cms/history/';
export const HISTORY_INDEX_KEY = 'cms/history/index.json';
/**
 * ETag konten saat `cms/content.json` tidak ada atau tidak terbaca (yang disajikan starter atau seed bawaan).
 * Editor yang memegang etag ini menyimpan ke `cms/content.json` (lihat `writeContent`).
 */
export const SEED_ETAG = '"seed"';
/** Dipakai bila `MAX_HISTORY` kosong atau bukan bilangan bulat (nilai paket Free). */
export const DEFAULT_MAX_HISTORY = 10;
/**
 * Batas atas `MAX_HISTORY` (nilai paket Paid, PRD §10.8). Pemulihan indeks membaca satu file per versi, jadi
 * tanpa batas ini nilai besar bisa melewati 50 subrequest per request di paket Free.
 */
export const MAX_HISTORY_CAP = 20;
/**
 * Batas foto saat membaca konten yang sudah tersimpan (R2, seed, perbandingan etag). Kuota `MAX_PHOTOS` hanya
 * berlaku saat menyimpan dan upload: menurunkan kuota tidak boleh membuat situs live jatuh ke seed atau 500.
 */
const READ_MAX_PHOTOS = Number.MAX_SAFE_INTEGER;
/** Batas halaman `list` saat indeks riwayat dibangun ulang (1000 key per halaman). */
const HISTORY_LIST_MAX_PAGES = 5;
/** Batas key per `delete(keys[])` di R2. */
const R2_DELETE_BATCH = 1000;

/**
 * `id` = waktu pengarsipan (unik, menentukan urutan). `savedAt` = kapan versi itu semula disimpan (`uploaded`
 * objek `cms/content.json` saat diarsipkan), yaitu waktu yang ditampilkan CMS di daftar riwayat.
 */
export interface HistoryEntry {
  id: string;
  savedAt: string;
  photoIds: string[];
}

/** `r2`: `cms/content.json`; `starter`: `cms/starter.json`; `seed`: `public/content.json` dari aset statis. */
export type ContentSource = 'r2' | 'starter' | 'seed';
/**
 * `r2Present`: `cms/content.json` ada di R2, walau isinya rusak (`source` bukan `r2`). Hapus media memakainya
 * untuk 409. `starter`: isi `cms/starter.json` bila sudah dibaca di jalur cadangan (tidak ada bila `source: 'r2'`),
 * supaya pemanggil tidak membacanya lagi.
 */
export type StoredContent = {
  content: PortfolioContent;
  etag: string;
  source: ContentSource;
  r2Present: boolean;
  starter?: StarterContent;
};
export type WriteResult = { ok: true; etag: string } | { ok: false; status: 409 };
/**
 * Isi `cms/starter.json`. `invalid` membawa id foto yang bisa dibaca dari teksnya (toleran), supaya hapus media
 * tetap melindungi foto yang dirujuk starter yang tidak lolos validasi. `parseable: false` berarti teksnya bukan
 * JSON sama sekali, jadi tidak ada id yang bisa dilindungi (hapus media menolak 409).
 */
export type StarterContent =
  | { state: 'absent' }
  | { state: 'invalid'; reason: string; parseable: boolean; photoIds: string[] }
  | { state: 'valid'; content: PortfolioContent };
/** `starter-unreadable`: starter ada tetapi rusak. `conflict`: `cms/content.json` berubah di tengah reset. */
export type ResetResult =
  | { ok: true; etag: string; source: 'starter' | 'seed' }
  | { ok: false; reason: 'starter-unreadable'; detail: string }
  | { ok: false; reason: 'conflict' };

/** Id riwayat: ISO timestamp dengan `:` diganti `-`, plus `-<n>` bila id yang sama sudah ada. */
const HISTORY_ID_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})\.(\d{3})Z(?:-(\d{1,4}))?$/;

/** Format id riwayat yang ditulis store ini. Rute `GET /api/cms/history/<id>` memakainya sebelum menyentuh R2. */
export function isHistoryId(value: string): boolean {
  return HISTORY_ID_RE.test(value);
}

export const JSON_METADATA: R2HTTPMetadata = { contentType: 'application/json; charset=utf-8', cacheControl: 'no-store' };

function wholeNumberFrom(raw: string | undefined): number | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return /^\d+$/.test(value) ? Number(value) : null;
}

/** Batas foto untuk validasi konten dan kuota upload: `MAX_PHOTOS` bila berupa angka, selain itu default. */
export function maxPhotosFrom(env: Env): number {
  return wholeNumberFrom(env.MAX_PHOTOS) ?? LIMITS.photosDefault;
}

/** Jumlah versi riwayat yang disimpan: `MAX_HISTORY` bila berupa angka (maksimal 20), selain itu 10. */
export function maxHistoryFrom(env: Env): number {
  return Math.min(wholeNumberFrom(env.MAX_HISTORY) ?? DEFAULT_MAX_HISTORY, MAX_HISTORY_CAP);
}

type ParsedContent = { ok: true; content: PortfolioContent } | { ok: false; error: string };
const NOT_JSON = 'JSON tidak valid';

/** JSON mentah, atau `{ ok: false }` bila teks bukan JSON. */
function parseJson(text: string): { ok: true; raw: unknown } | { ok: false } {
  try {
    return { ok: true, raw: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/** Migrasi + validasi data yang sudah di-parse. */
function checkContent(raw: unknown, maxPhotos: number): ParsedContent {
  const migrated = migrateContent(raw);
  if (!migrated.ok) return migrated;
  return validateContent(migrated.content, { maxPhotos });
}

/** Parse + migrasi + validasi. Tidak pernah melempar error untuk teks apa pun. */
function parseContent(text: string, maxPhotos: number): ParsedContent {
  const parsed = parseJson(text);
  return parsed.ok ? checkContent(parsed.raw, maxPhotos) : { ok: false, error: NOT_JSON };
}

async function readSeed(env: Env, origin: string, r2Present: boolean, starter: StarterContent): Promise<StoredContent> {
  const response = await env.ASSETS.fetch(origin + '/content.json');
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Seed content.json tidak tersedia (HTTP ${response.status})`);
  }
  const parsed = parseContent(await response.text(), READ_MAX_PHOTOS);
  // Seed adalah bagian dari build; bila rusak, itu kesalahan rilis dan memang harus jadi 500.
  if (!parsed.ok) throw new Error(`Seed content.json tidak valid: ${parsed.error}`);
  return { content: parsed.content, etag: SEED_ETAG, source: 'seed', r2Present, starter };
}

/** `cms/starter.json`: tidak ada, tidak terbaca, atau konten yang sudah dimigrasi dan lolos validasi. */
export async function readStarter(env: Env): Promise<StarterContent> {
  const object = await env.CMS_BUCKET.get(STARTER_KEY);
  if (!object) return { state: 'absent' };
  const json = parseJson(await object.text());
  if (!json.ok) return { state: 'invalid', reason: NOT_JSON, parseable: false, photoIds: [] };
  const checked = checkContent(json.raw, READ_MAX_PHOTOS);
  if (checked.ok) return { state: 'valid', content: checked.content };
  return { state: 'invalid', reason: checked.error, parseable: true, photoIds: photoIdsFromRaw(json.raw) };
}

/**
 * Konten aktif, dengan urutan cadangan: `cms/content.json` (lolos parse, migrasi, dan validasi) → `cms/starter.json`
 * (sama) → seed dari aset statis. Starter dan seed dilaporkan dengan etag `"seed"`. Isi R2 yang rusak tidak
 * menghasilkan error (dicatat sebagai peringatan). Bila `cms/content.json` valid, hanya ada satu `get` R2.
 */
export async function readContent(env: Env, origin: string): Promise<StoredContent> {
  const object = await env.CMS_BUCKET.get(CONTENT_KEY);
  const r2Present = object !== null;
  if (object) {
    const parsed = parseContent(await object.text(), READ_MAX_PHOTOS);
    if (parsed.ok) return { content: parsed.content, etag: object.httpEtag, source: 'r2', r2Present };
    console.warn(JSON.stringify({ message: 'cms content in R2 unreadable, using fallback', key: CONTENT_KEY, reason: parsed.error }));
  }
  const starter = await readStarter(env);
  if (starter.state === 'valid') return { content: starter.content, etag: SEED_ETAG, source: 'starter', r2Present, starter };
  if (starter.state === 'invalid') {
    console.warn(JSON.stringify({ message: 'cms starter in R2 unreadable, serving bundled seed', key: STARTER_KEY, reason: starter.reason }));
  }
  return readSeed(env, origin, r2Present, starter);
}

function historyKey(id: string): string {
  return `${HISTORY_PREFIX}${id}.json`;
}

/** Isi satu versi riwayat apa adanya (bisa teks yang tidak valid), atau `null` bila id salah format atau tidak ada. */
export async function readHistoryVersion(env: Env, id: string): Promise<R2ObjectBody | null> {
  if (!isHistoryId(id)) return null;
  return env.CMS_BUCKET.get(historyKey(id));
}

const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && ISO_UTC_RE.test(value) && !Number.isNaN(Date.parse(value));
}

/** Waktu pengarsipan dari id riwayat, atau `null` bila id tidak berformat riwayat. */
function archivedAtFromId(id: string): string | null {
  const m = HISTORY_ID_RE.exec(id);
  return m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z` : null;
}

function idSuffix(id: string): number {
  const m = HISTORY_ID_RE.exec(id);
  return m && m[6] !== undefined ? Number(m[6]) : 0;
}

/** Id foto dari JSON mentah; toleran terhadap bentuk yang tidak dikenal. */
function photoIdsFromRaw(raw: unknown): string[] {
  if (!isRecord(raw) || !Array.isArray(raw.photos)) return [];
  return [...collectPhotoIds({ photos: raw.photos })];
}

/** Id foto dari teks konten mentah; toleran terhadap JSON rusak atau bentuk yang tidak dikenal. */
function photoIdsOf(text: string): string[] {
  const parsed = parseJson(text);
  return parsed.ok ? photoIdsFromRaw(parsed.raw) : [];
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    HISTORY_ID_RE.test(value.id) &&
    typeof value.savedAt === 'string' &&
    Array.isArray(value.photoIds) &&
    value.photoIds.every((p) => typeof p === 'string')
  );
}

/** Isi indeks, atau `null` bila bukan JSON atau ada entri yang tidak berbentuk `HistoryEntry`. */
function parseHistoryIndex(text: string): HistoryEntry[] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !Array.isArray(raw.versions)) return null;
  const entries: unknown[] = raw.versions;
  const versions: HistoryEntry[] = [];
  for (const entry of entries) {
    if (!isHistoryEntry(entry)) return null;
    versions.push(entry);
  }
  return versions;
}

async function writeHistoryIndex(env: Env, versions: HistoryEntry[]): Promise<void> {
  await env.CMS_BUCKET.put(HISTORY_INDEX_KEY, JSON.stringify({ versions }), { httpMetadata: JSON_METADATA });
}

async function deleteKeys(env: Env, keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += R2_DELETE_BATCH) {
    await env.CMS_BUCKET.delete(keys.slice(i, i + R2_DELETE_BATCH));
  }
}

/**
 * Pemulihan: bangun indeks dari daftar file riwayat. Hanya `MAX_HISTORY` versi terbaru yang dibaca (satu `get`
 * per versi, agar jumlah subrequest terbatas); file riwayat lain yang lebih lama dihapus, sama seperti pemangkasan,
 * dengan paling banyak satu `delete(keys[])` (1000 key). Sisa di atas 1000 tidak tercatat di indeks, jadi baru
 * terhapus pada pemulihan berikutnya; ini hanya terjadi bila riwayat pernah rusak dengan ribuan file.
 *
 * Subrequest kasus terburuk: 1 get indeks (di `readHistoryIndex`) + 5 list + 20 get + 1 put indeks + 1 delete = 28.
 */
async function rebuildHistoryIndex(env: Env, reason: 'missing' | 'corrupt'): Promise<HistoryEntry[]> {
  const found: Array<{ id: string; archivedAt: string }> = [];
  let cursor: string | undefined;
  for (let page = 0; page < HISTORY_LIST_MAX_PAGES; page++) {
    const listing = await env.CMS_BUCKET.list({ prefix: HISTORY_PREFIX, cursor });
    for (const object of listing.objects) {
      if (!object.key.endsWith('.json')) continue;
      const id = object.key.slice(HISTORY_PREFIX.length, -'.json'.length);
      const archivedAt = archivedAtFromId(id);
      if (archivedAt) found.push({ id, archivedAt });
    }
    if (!listing.truncated) break;
    cursor = listing.cursor;
  }
  // Terbaru di depan; id dengan akhiran `-n` yang lebih besar ditulis belakangan dalam milidetik yang sama.
  found.sort((a, b) =>
    a.archivedAt === b.archivedAt ? idSuffix(b.id) - idSuffix(a.id) : a.archivedAt < b.archivedAt ? 1 : -1,
  );

  const max = maxHistoryFrom(env);
  const versions: HistoryEntry[] = [];
  for (const { id, archivedAt } of found.slice(0, max)) {
    const object = await env.CMS_BUCKET.get(historyKey(id));
    if (!object) continue; // terhapus di tengah pemulihan
    // File riwayat lama (tanpa metadata) memakai waktu pengarsipan sebagai perkiraan.
    const stored = object.customMetadata?.savedAt;
    versions.push({ id, savedAt: isIsoTimestamp(stored) ? stored : archivedAt, photoIds: photoIdsOf(await object.text()) });
  }
  await writeHistoryIndex(env, versions);
  const strays = found.slice(max, max + R2_DELETE_BATCH).map((entry) => historyKey(entry.id));
  if (strays.length > 0) await env.CMS_BUCKET.delete(strays);
  // Situs baru (belum ada riwayat sama sekali) juga lewat sini; itu bukan pemulihan, jadi tidak dicatat.
  if (reason === 'corrupt' || found.length > 0) {
    const pruned = Math.max(0, found.length - max);
    console.warn(JSON.stringify({ message: 'cms history index rebuilt', reason, versions: versions.length, pruned }));
  }
  return versions;
}

/** Daftar versi riwayat, terbaru di depan. Indeks yang hilang atau rusak dibangun ulang dari daftar objek. */
export async function readHistoryIndex(env: Env): Promise<HistoryEntry[]> {
  const object = await env.CMS_BUCKET.get(HISTORY_INDEX_KEY);
  if (!object) return rebuildHistoryIndex(env, 'missing');
  return parseHistoryIndex(await object.text()) ?? rebuildHistoryIndex(env, 'corrupt');
}

function uniqueHistoryId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 1; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * Salin `text` (konten yang akan diganti, semula disimpan pada `savedAt`) ke riwayat, catat di indeks, lalu
 * pangkas ke `MAX_HISTORY`.
 */
async function archiveText(env: Env, text: string, savedAt: string): Promise<void> {
  const index = await readHistoryIndex(env);
  const max = maxHistoryFrom(env);
  const id = uniqueHistoryId(new Date().toISOString().replace(/:/g, '-'), new Set(index.map((entry) => entry.id)));
  const all: HistoryEntry[] = [{ id, savedAt, photoIds: photoIdsOf(text) }, ...index];
  const kept = all.slice(0, max);
  const pruned = all.slice(max).filter((entry) => entry.id !== id);

  if (max > 0) {
    await env.CMS_BUCKET.put(historyKey(id), text, { httpMetadata: JSON_METADATA, customMetadata: { savedAt } });
  }
  await writeHistoryIndex(env, kept);
  await deleteKeys(env, pruned.map((entry) => historyKey(entry.id)));
}

/**
 * Bila `cms/content.json` ada, salin ke riwayat (dipakai reset). Mengembalikan etag R2 (tanpa tanda kutip) objek
 * yang diarsipkan, untuk tulis/hapus bersyarat sesudahnya, atau `null` bila `cms/content.json` tidak ada.
 */
export async function archiveCurrent(env: Env): Promise<string | null> {
  const current = await env.CMS_BUCKET.get(CONTENT_KEY);
  if (!current) return null;
  await archiveText(env, await current.text(), current.uploaded.toISOString());
  return current.etag;
}

/**
 * Simpan konten yang sudah divalidasi. `ifMatch` harus sama dengan etag yang akan dilaporkan `readContent`
 * (`"seed"` bila R2 kosong atau isinya rusak), selain itu 409. Versi lama masuk riwayat lebih dulu, lalu `put`
 * bersyarat etag objek yang dibaca, sehingga perubahan di antara baca dan tulis juga menghasilkan 409.
 *
 * Urutan arsip-lalu-tulis tidak pernah kehilangan versi. Harganya: bila `put` gagal (konflik atau error), versi
 * yang sama bisa tercatat dua kali di riwayat. Dapat diterima untuk CMS satu pemilik (review Task 6).
 * Simpan pertama di R2 kosong memakai `put` tanpa syarat: dua simpan pertama yang benar-benar bersamaan bisa
 * saling menimpa. Syarat create-only (`If-None-Match: *`) belum terbukti di R2 produksi; diuji di Plan 5.
 */
export async function writeContent(env: Env, content: PortfolioContent, ifMatch: string): Promise<WriteResult> {
  const current = await env.CMS_BUCKET.get(CONTENT_KEY);
  let currentText: string | null = null;
  let currentEtag = SEED_ETAG;
  if (current) {
    currentText = await current.text();
    // Konten R2 yang rusak disajikan sebagai seed, jadi editor memegang etag `"seed"` untuknya.
    if (parseContent(currentText, READ_MAX_PHOTOS).ok) currentEtag = current.httpEtag;
  }
  if (ifMatch !== currentEtag) return { ok: false, status: 409 };

  if (current && currentText !== null) await archiveText(env, currentText, current.uploaded.toISOString());
  const written = await env.CMS_BUCKET.put(CONTENT_KEY, JSON.stringify(content, null, 2), {
    httpMetadata: JSON_METADATA,
    ...(current ? { onlyIf: { etagMatches: current.etag } } : {}),
  });
  if (!written) return { ok: false, status: 409 };
  return { ok: true, etag: written.httpEtag };
}

/**
 * Reset ke konten awal (PRD §10.7, §12.4 langkah 7). Starter valid → versi aktif diarsipkan, lalu starter ditulis
 * sebagai `cms/content.json`. Tanpa starter → versi aktif diarsipkan, lalu `cms/content.json` dihapus sehingga seed
 * bawaan yang tampil (etag `"seed"`). Starter yang ada tetapi rusak → gagal tanpa mengubah apa pun: jatuh ke seed
 * bawaan di situs klien akan memunculkan persona demo. File foto unggahan tidak disentuh.
 *
 * Tulis dan hapus bersyarat etag versi yang diarsipkan: bila `cms/content.json` berubah di antara arsip dan langkah
 * akhir, hasilnya `conflict` dan perubahan itu tetap ada (entri arsipnya tetap di riwayat, sama dengan
 * `writeContent`).
 *
 * Subrequest kasus terburuk: 1 get starter + `archiveCurrent` (1 get konten + `readHistoryIndex` 28 saat indeks
 * dibangun ulang + 1 put arsip + 1 put indeks + 1 delete pangkasan) + head dan delete konten 2 = 35 (Free: 50).
 */
export async function resetContent(env: Env): Promise<ResetResult> {
  const starter = await readStarter(env);
  if (starter.state === 'invalid') return { ok: false, reason: 'starter-unreadable', detail: starter.reason };
  const archivedEtag = await archiveCurrent(env);

  if (starter.state === 'valid') {
    const text = JSON.stringify(starter.content, null, 2);
    if (archivedEtag === null) {
      // Belum ada konten: `put` tanpa syarat. Syarat create-only (`If-None-Match: *`) belum terbukti di R2
      // produksi (lihat `writeContent`), jadi reset yang bersamaan dengan simpan pertama bisa saling menimpa.
      const written = await env.CMS_BUCKET.put(CONTENT_KEY, text, { httpMetadata: JSON_METADATA });
      return { ok: true, etag: written.httpEtag, source: 'starter' };
    }
    const written = await env.CMS_BUCKET.put(CONTENT_KEY, text, { httpMetadata: JSON_METADATA, onlyIf: { etagMatches: archivedEtag } });
    if (!written) return { ok: false, reason: 'conflict' };
    return { ok: true, etag: written.httpEtag, source: 'starter' };
  }

  // Tanpa starter. Bila tidak ada yang diarsipkan, tidak ada yang dihapus: konten yang baru muncul sesudah arsip
  // (belum masuk riwayat) tidak boleh hilang.
  if (archivedEtag !== null) {
    // R2 `delete` tidak punya `onlyIf`: etag dicek dengan `head` tepat sebelum menghapus. Celah kecil di antara
    // keduanya tetap ada.
    const now = await env.CMS_BUCKET.head(CONTENT_KEY);
    if (now && now.etag !== archivedEtag) return { ok: false, reason: 'conflict' };
    if (now) await env.CMS_BUCKET.delete(CONTENT_KEY);
  }
  return { ok: true, etag: SEED_ETAG, source: 'seed' };
}
