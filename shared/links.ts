import type { PortfolioContent } from './schema/types';
import { INSTAGRAM_HANDLE_RE } from './schema/limits';

/**
 * URL profil Instagram: `instagramUrl` bila diisi, selain itu `https://www.instagram.com/<handle>/` bila handle tidak
 * kosong dan bukan titik semua, selain itu `''`. Dipakai JSON-LD Worker dan tautan Instagram di halaman publik.
 * Handle di luar charset skema (`INSTAGRAM_HANDLE_RE`) tidak pernah dijadikan URL, walau datanya belum divalidasi.
 */
export function instagramProfileUrl(contact: Pick<PortfolioContent['contact'], 'instagramUrl' | 'instagramHandle'>): string {
  const url = contact.instagramUrl.trim();
  if (url) return url;
  const handle = contact.instagramHandle.trim();
  if (!handle || /^\.+$/.test(handle) || !INSTAGRAM_HANDLE_RE.test(handle)) return '';
  return `https://www.instagram.com/${handle}/`;
}
