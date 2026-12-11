// Aturan konten murni untuk halaman publik (Plan 2 Task 4). Tidak menyentuh DOM, diuji di Node.
import {
  instagramProfileUrl,
  LIMITS,
  socialProfiles,
  type SocialId,
  WHATSAPP_RE,
  type CtaTarget,
  type Lang,
  type Photo,
  type PortfolioContent,
  type Series,
  type Stat,
} from '../../shared';
import { sanitizeEmail, sanitizeHttpUrl, sanitizeWhatsappDigits } from '../utils/url';

/** Bagian yang bisa tampil atau tersembunyi. */
export type SectionId = 'about' | 'education' | 'experience' | 'work' | 'gallery' | 'services' | 'contact';

/** Urutan halaman, keputusan owner 2026-12-11 (Plan 4). Menu memakai urutan yang sama. */
const PAGE_ORDER: readonly SectionId[] = ['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact'];

type Content = PortfolioContent;

export function findPhoto(content: Pick<Content, 'photos'>, id: string): Photo | undefined {
  return id ? content.photos.find((p) => p.id === id) : undefined;
}

export interface SeriesEntry {
  series: Series;
  photos: Photo[];
  cover: Photo;
}

/** Seri yang punya foto (Review Focus 3); cover = `coverPhotoId` bila foto itu milik seri, selain itu foto pertama. */
export function seriesWithPhotos(content: Pick<Content, 'work' | 'photos'>): SeriesEntry[] {
  const out: SeriesEntry[] = [];
  for (const series of content.work.series) {
    const photos = content.photos.filter((p) => p.seriesId === series.id);
    if (photos.length === 0) continue;
    const cover = photos.find((p) => p.id === series.coverPhotoId) ?? photos[0];
    out.push({ series, photos, cover });
  }
  return out;
}

export function marqueePhotos(content: Pick<Content, 'photos'>): Photo[] {
  return content.photos.filter((p) => p.inMarquee).slice(0, LIMITS.marquee);
}

export function visibleSections(content: Content): SectionId[] {
  const shown: Record<SectionId, boolean> = {
    about: content.about.visible,
    education: content.education.visible && content.education.entries.length > 0,
    experience: content.experience.visible && content.experience.entries.length > 0,
    work: content.work.visible && seriesWithPhotos(content).length > 0,
    gallery: content.gallery.visible && marqueePhotos(content).length > 0,
    services: content.services.visible && content.services.packages.length > 0,
    contact: content.contact.visible,
  };
  return PAGE_ORDER.filter((id) => shown[id]);
}

const two = (n: number) => String(n).padStart(2, '0');

/** Nomor bab mono, misalnya `"04 / 06"`. Hero selalu 01; total = hero + bagian yang tampil. */
export function sectionNumber(content: Content, id: SectionId | 'home'): string {
  const visible = visibleSections(content);
  const index = id === 'home' ? 1 : visible.indexOf(id) + 2;
  return `${two(index)} / ${two(visible.length + 1)}`;
}

export interface NavItem {
  id: SectionId;
  href: string;
  label: string;
}

/**
 * Tautan menu untuk bagian yang tampil, urutan halaman. Nama tautan = label bagian di konten (bisa diubah dari CMS,
 * misalnya Work → Skills); `fallback` (teks UI) dipakai bila label itu kosong.
 */
export function navItems(content: Content, fallback: Record<SectionId, string>): NavItem[] {
  return visibleSections(content).map((id) => ({ id, href: `#${id}`, label: content[id].label.trim() || fallback[id] }));
}

export function firstName(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  // Inisial di depan ("M. Rio Rivalda") bukan nama panggilan; dilewati selama masih ada kata lain sesudahnya.
  const name = words.find((word) => !/^\p{L}\.$/u.test(word));
  return name ?? words[0] ?? '';
}

/** Ganti `{year}` dan `{name}`; token lain dibiarkan apa adanya. */
export function fillTokens(text: string, values: { year: number; name: string }): string {
  return text.replace(/\{(year|name)\}/g, (_, key: 'year' | 'name') => String(values[key]));
}

export function tokenValues(content: Content, now: Date = new Date()): { year: number; name: string } {
  return { year: now.getFullYear(), name: firstName(content.meta.fullName) };
}

/** `https://wa.me/<digit>?text=…`, atau `''` bila nomor tidak valid (Review Focus 4). */
export function whatsappUrl(number: string, message: string): string {
  const digits = sanitizeWhatsappDigits(number);
  if (!WHATSAPP_RE.test(digits)) return '';
  const text = message.trim();
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}

export interface ContactActions {
  whatsapp: string;
  email: string;
  instagram: string;
}

/** Tautan kontak siap pakai; `''` untuk saluran yang kosong atau tidak valid. */
export function contactActions(content: Content, message?: string): ContactActions {
  const { contact } = content;
  const text = message ?? fillTokens(contact.whatsappMessage, tokenValues(content));
  const email = sanitizeEmail(contact.email);
  return {
    whatsapp: whatsappUrl(contact.whatsappNumber, text),
    email: email ? `mailto:${email}` : '',
    instagram: sanitizeHttpUrl(instagramProfileUrl(contact)),
  };
}

export interface SocialLink {
  id: SocialId;
  label: string;
  href: string;
}

/** Sosmed yang terisi dan aman (http/https), dengan nama tampil; `website` memakai teks UI sesuai bahasa. */
export function socialLinks(content: Content, websiteLabel: string): SocialLink[] {
  const labels: Record<SocialId, string> = {
    instagram: 'Instagram',
    linkedin: 'LinkedIn',
    website: websiteLabel,
    tiktok: 'TikTok',
    youtube: 'YouTube',
  };
  return socialProfiles(content.contact)
    .map((profile) => ({ id: profile.id, label: labels[profile.id], href: sanitizeHttpUrl(profile.href) }))
    .filter((link) => link.href !== '');
}

const SERVICE_NAMES: Record<SocialId, string> = {
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  website: 'Website',
  tiktok: 'TikTok',
  youtube: 'YouTube',
};

/**
 * Nama profil yang terbaca dari tautan, untuk daftar kanal di Kontak: LinkedIn `/in/<nama>` → nama, situs → domain
 * tanpa `www.`, TikTok/YouTube → `@handle`. Tanpa nama yang terbaca → nama layanannya.
 */
export function socialDisplayName(id: SocialId, href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return SERVICE_NAMES[id];
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (id === 'website') return url.hostname.replace(/^www\./, '');
  if (id === 'linkedin' && parts[0] === 'in' && parts[1]) return decodeURIComponent(parts[1]);
  if ((id === 'tiktok' || id === 'youtube') && parts[0]?.startsWith('@') && parts[0].length > 1) return decodeURIComponent(parts[0]);
  return SERVICE_NAMES[id];
}

/** Salah satu tombol hero yang tampil menuju CV; tautan "Unduh CV" lain tidak perlu diulang. */
export function heroOpensCv(content: Content): boolean {
  const { primaryCta, secondaryCta } = content.hero;
  return primaryCta.target === 'cv' || (secondaryCta.visible && secondaryCta.target === 'cv');
}

export interface ResolvedLink {
  href: string;
  external: boolean;
}

/**
 * Tujuan CTA, atau `null` bila tidak ada tujuan yang hidup (CTA disembunyikan, DESIGN §5).
 * `work` → `#work`; `contact` → `#contact` → WhatsApp → email; `whatsapp` → WhatsApp → email → `#contact`.
 */
export function resolveCta(target: CtaTarget, content: Content, message?: string): ResolvedLink | null {
  const visible = new Set(visibleSections(content));
  const actions = contactActions(content, message);
  const anchor = (id: SectionId): ResolvedLink | null => (visible.has(id) ? { href: `#${id}`, external: false } : null);
  const wa: ResolvedLink | null = actions.whatsapp ? { href: actions.whatsapp, external: true } : null;
  const mail: ResolvedLink | null = actions.email ? { href: actions.email, external: false } : null;
  switch (target) {
    case 'work':
      return anchor('work');
    case 'contact':
      return anchor('contact') ?? wa ?? mail;
    case 'whatsapp':
      return wa ?? mail ?? anchor('contact');
    case 'instagram':
      return (actions.instagram ? { href: actions.instagram, external: true } : null) ?? anchor('contact') ?? wa ?? mail;
    case 'cv': {
      const url = content.meta.cv.visible ? sanitizeHttpUrl(content.meta.cv.url) : '';
      return url ? { href: url, external: true } : null;
    }
  }
}

/** Jumlah baris galeri: 0 foto → 0; < 6 foto → 1; HP maksimal 2 (PRD §9.6). */
export function rowCount(rows: 2 | 3, photoCount: number, mobile: boolean): number {
  if (photoCount <= 0) return 0;
  if (photoCount < 6) return 1;
  return mobile ? Math.min(rows, 2) : rows;
}

/** Bagi foto ke baris secara round-robin. */
export function splitRows<T>(photos: readonly T[], count: number): T[][] {
  const rows: T[][] = Array.from({ length: Math.max(0, count) }, () => []);
  if (rows.length === 0) return rows;
  photos.forEach((p, i) => rows[i % rows.length].push(p));
  return rows;
}

/** `sizes` foto galeri: tinggi baris maksimum (HP 170 px, lainnya 320 px) × rasio foto. */
export function gallerySizes(photo: Pick<Photo, 'w' | 'h'>): string {
  const ratio = photo.w / photo.h;
  return `(max-width: 767px) ${Math.round(170 * ratio)}px, ${Math.round(320 * ratio)}px`;
}

/** Angka stat dengan pemisah ribuan sesuai bahasa; sufiks berawalan huruf disambung spasi tak terputus. */
export function formatStat(stat: Pick<Stat, 'value' | 'suffix'>, lang: Lang): string {
  const number = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'id-ID').format(stat.value);
  const suffix = stat.suffix;
  if (!suffix) return number;
  return /^\p{L}/u.test(suffix) ? `${number} ${suffix}` : `${number}${suffix}`;
}

/** Penghitung viewer, misalnya `"07 / 24"` (index mulai 0). */
export function formatCounter(index: number, total: number): string {
  return `${two(index + 1)} / ${two(total)}`;
}

export interface QuickFormFields {
  name: string;
  eventType: string;
  date: string;
  location: string;
}

const QUICK_FORM_LABELS: Record<Lang, Record<keyof QuickFormFields, string>> = {
  id: { name: 'Nama', eventType: 'Jenis acara', date: 'Tanggal', location: 'Lokasi' },
  en: { name: 'Name', eventType: 'Type of event', date: 'Date', location: 'Location' },
};

const QUICK_FORM_GREETING: Record<Lang, (name: string) => string> = {
  id: (name) => `Halo ${name}, saya mau tanya jadwal.`,
  en: (name) => `Hi ${name}, I would like to ask about your availability.`,
};

/**
 * Pesan WhatsApp dari form singkat: sapaan pendek, lalu satu baris per field yang terisi. Template
 * `contact.whatsappMessage` tidak dipakai di sini karena biasanya sudah berisi kerangka "Tanggal: … Lokasi: …".
 */
export function quickFormMessage(fields: QuickFormFields, content: Content, lang: Lang): string {
  const greeting = (QUICK_FORM_GREETING[lang] ?? QUICK_FORM_GREETING.id)(firstName(content.meta.fullName));
  const labels = QUICK_FORM_LABELS[lang] ?? QUICK_FORM_LABELS.id;
  const lines = (Object.keys(labels) as Array<keyof QuickFormFields>)
    .filter((key) => fields[key].trim() !== '')
    .map((key) => `${labels[key]}: ${fields[key].trim()}`);
  return [greeting, ...lines].filter(Boolean).join('\n');
}
