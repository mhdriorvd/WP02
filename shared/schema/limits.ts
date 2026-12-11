import type { AccentId, CtaTarget, ExperienceKind, Lang } from './types';

export const LIMITS = {
  series: 8,
  stats: 4,
  packages: 4,
  marquee: 36,
  photosDefault: 200,
  paragraphs: 3,
  features: 8,
  experience: 12,
  education: 6,
  duties: 8,
  highlights: 6,
  contentBytes: 512 * 1024,
} as const;

export const LANGS: readonly Lang[] = ['id', 'en'];
export const ACCENT_IDS: readonly AccentId[] = ['tungsten', 'safelight', 'olive', 'steel', 'bone'];
export const CTA_TARGETS: readonly CtaTarget[] = ['work', 'contact', 'whatsapp', 'instagram', 'cv'];
export const EXPERIENCE_KINDS: readonly ExperienceKind[] = ['work', 'organization'];

export const PHOTO_ID_RE = /^ph-[a-z0-9-]{1,64}$/;
export const PHOTO_SRC_RE = /^\/images\/(demo|uploads)\/[a-z0-9-]{1,64}$/;
export const SERIES_ID_RE = /^se-[a-z0-9-]{1,40}$/;
export const SLUG_RE = /^[a-z0-9-]{1,40}$/;
export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
/** Id stat dan paket. Tidak disebut PRD; dibatasi agar aman dipakai sebagai key dan atribut. */
export const ITEM_ID_RE = /^[a-z0-9-]{1,40}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Format wa.me: kode negara tanpa 0 atau + di depan. */
export const WHATSAPP_RE = /^[1-9]\d{7,14}$/;
/** Bulan `YYYY-MM`, tahun 1950–2099. */
export const YEAR_MONTH_RE = /^(19[5-9]\d|20\d\d)-(0[1-9]|1[0-2])$/;
export const INSTAGRAM_HANDLE_RE = /^[A-Za-z0-9._]{0,30}$/;
