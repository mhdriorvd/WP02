// Favicon dari konten: inisial nama pemilik dengan warna aksen, sebagai data URL SVG. Worker menyisipkannya ke
// `link[rel=icon]` (Task 12), dan layar Identitas & SEO memakainya untuk pratinjau.
import { ACCENT_PRESETS } from './accents';
import type { AccentId } from './schema/types';

const BACKGROUND = '#0E0E0E';

/** Huruf pertama kata pertama dan kata terakhir, huruf besar, maksimal 2. Nama kosong → `''`. */
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return '';
  const first = (w: string) => (w.match(/[\p{L}\p{N}]/u)?.[0] ?? '').toUpperCase();
  return words.length === 1 ? first(words[0]) : first(words[0]) + first(words[words.length - 1]);
}

const escapeXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] ?? c);

export function faviconSvg(fullName: string, accent: AccentId): string {
  const color = ACCENT_PRESETS[accent].hex;
  const letters = initials(fullName);
  const mark = letters
    ? `<text x="16" y="16" dy=".35em" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${letters.length > 1 ? 15 : 20}" fill="${color}">${escapeXml(letters)}</text>`
    : `<circle cx="16" cy="16" r="6" fill="${color}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${BACKGROUND}"/>${mark}</svg>`;
}

export function faviconDataUrl(fullName: string, accent: AccentId): string {
  return `data:image/svg+xml,${encodeURIComponent(faviconSvg(fullName, accent))}`;
}
