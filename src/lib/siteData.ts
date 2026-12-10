// Pemuat data halaman. Worker menyisipkan konten aktif (`#cms-content`) dan konfigurasi situs (`#site-config`) di
// index.html (Task 9), jadi halaman pertama tidak menunggu fetch. Fetch hanya cadangan bila sisipan itu tidak ada
// atau rusak (misalnya penulisan ulang HTML gagal dan Worker mengirim index.html asli).
import { migrateContent, type PortfolioContent } from '../../shared';

/** Isi `#site-config` dari Worker. */
export interface SiteConfig {
  /** Origin foto unggahan (`IMAGE_BASE_URL`), `''` berarti origin situs. */
  imageBaseUrl: string;
  templateVersion: string;
  supportContact: string;
}

const DEFAULT_SITE_CONFIG: SiteConfig = { imageBaseUrl: '', templateVersion: 'dev', supportContact: '' };
const LOAD_ERROR = 'Konten tidak bisa dimuat.';

/** JSON dari teks elemen inline. `null` untuk null, teks kosong, atau JSON rusak; tidak pernah melempar error. */
export function parseInlineJson<T>(text: string | null | undefined): T | null {
  if (typeof text !== 'string' || text.trim() === '') return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function readInline(doc: Document, id: string): unknown {
  return parseInlineJson<unknown>(doc.getElementById(id)?.textContent);
}

/** Konfigurasi dari `#site-config`; field yang tidak ada atau bukan teks memakai nilai default. */
export function getSiteConfig(doc: Document = document): SiteConfig {
  const raw = readInline(doc, 'site-config');
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_SITE_CONFIG };
  const record = raw as Record<string, unknown>;
  const pick = (key: keyof SiteConfig): string => {
    const value = record[key];
    return typeof value === 'string' ? value : DEFAULT_SITE_CONFIG[key];
  };
  return { imageBaseUrl: pick('imageBaseUrl'), templateVersion: pick('templateVersion'), supportContact: pick('supportContact') };
}

/**
 * Konten yang sudah dibawa ke skema terkini, atau `null` bila `migrateContent` menolaknya. Validasi isi dilakukan
 * Worker untuk ketiga sumber (sisipan, API, dan `/content.json`).
 */
function migrated(raw: unknown): PortfolioContent | null {
  if (raw === null) return null;
  const result = migrateContent(raw);
  return result.ok ? (result.content as PortfolioContent) : null;
}

/** Hasil fetch yang bisa dipakai, atau `null` bila jaringan gagal, status bukan 2xx, atau isinya tidak lolos. */
async function fetchContent(fetchFn: typeof fetch, url: string, init?: RequestInit): Promise<PortfolioContent | null> {
  if (init?.signal?.aborted) return null;
  try {
    const response = init === undefined ? await fetchFn(url) : await fetchFn(url, init);
    if (!response.ok) return null;
    return migrated(parseInlineJson<unknown>(await response.text()));
  } catch {
    return null;
  }
}

const defaultFetch: typeof fetch = (input, init) => fetch(input, init);

/** Batas waktu total fetch cadangan, agar jaringan yang menggantung berakhir di layar error (Review Focus 5). */
export const LOAD_TIMEOUT_MS = 8000;

/** Konten dari sisipan `#cms-content`, sinkron, untuk render pertama tanpa state memuat. `null` bila tidak ada atau rusak. */
export function readInlineContent(doc: Document = document): PortfolioContent | null {
  return migrated(readInline(doc, 'cms-content'));
}

/**
 * Konten situs, dengan urutan: sisipan `#cms-content` → `GET /api/cms/content` (tanpa cache) → `GET /content.json`.
 * Setiap hasil dijalankan lewat `migrateContent`; sumber yang gagal dilewati. Kedua fetch berbagi satu batas
 * waktu `timeoutMs`. Bila semuanya gagal atau waktu habis, melempar `Error('Konten tidak bisa dimuat.')`.
 */
export async function loadContent(
  doc: Document = document,
  fetchFn: typeof fetch = defaultFetch,
  timeoutMs: number = LOAD_TIMEOUT_MS,
): Promise<PortfolioContent> {
  const inline = readInlineContent(doc);
  if (inline) return inline;
  const signal = AbortSignal.timeout(timeoutMs);
  const fromApi = await fetchContent(fetchFn, '/api/cms/content', { cache: 'no-store', signal });
  if (fromApi) return fromApi;
  const fromJson = await fetchContent(fetchFn, '/content.json', { signal });
  if (fromJson) return fromJson;
  throw new Error(LOAD_ERROR);
}
