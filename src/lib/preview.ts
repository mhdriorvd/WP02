// Pratinjau draft CMS di halaman publik (`/?preview=1`). Admin menulis draft ke localStorage, tab pratinjau membacanya
// sebelum render pertama. localStorage dipakai, bukan sessionStorage, karena tab baru dari `window.open` tidak selalu
// membawa sessionStorage tab asalnya.
import type { PortfolioContent } from '../../shared';

export const PREVIEW_KEY = 'wp02-cms-preview';

/** Batas jumlah foto ditegakkan server saat menyimpan, jadi pratinjau tidak memakai batas bawaan validator. */
const PREVIEW_MAX_PHOTOS = 100_000;

export function isPreviewSearch(search: string): boolean {
  return new URLSearchParams(search).get('preview') === '1';
}

function storageOf(storage?: Storage): Storage | null {
  try {
    return storage ?? window.localStorage;
  } catch {
    return null;
  }
}

export function writePreview(content: PortfolioContent, storage?: Storage): void {
  try {
    storageOf(storage)?.setItem(PREVIEW_KEY, JSON.stringify({ at: new Date().toISOString(), content }));
  } catch {
    // Penyimpanan penuh atau diblokir: tab pratinjau akan menampilkan situs tanpa banner.
  }
}

/**
 * Draft pratinjau yang lolos validasi, dengan intro dimatikan (tanpa preloader, dan tanda "intro sudah dilihat" tidak
 * ditulis). `null` bila tidak ada, rusak, atau tidak valid. Validator di-import dinamis supaya bundle publik tidak
 * membesar untuk pengunjung biasa.
 */
export async function readPreviewContent(storage?: Storage): Promise<PortfolioContent | null> {
  try {
    const raw = storageOf(storage)?.getItem(PREVIEW_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const [{ migrateContent }, { validateContent }] = await Promise.all([
      import('../../shared/schema/migrate'),
      import('../../shared/schema/validate'),
    ]);
    const migrated = migrateContent((parsed as { content?: unknown }).content);
    if (!migrated.ok) return null;
    const valid = validateContent(migrated.content, { maxPhotos: PREVIEW_MAX_PHOTOS });
    if (!valid.ok) return null;
    return { ...valid.content, intro: { ...valid.content.intro, enabled: false } };
  } catch {
    return null;
  }
}
