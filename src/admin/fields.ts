// Registri field CMS: setiap jalur konten punya satu layar utama (spec CMS §5 "Aturan cakupan", §9 no. 3), plus
// batas karakter dan tanda wajib yang sama dengan `shared/schema/validate.ts`. Tes `fields.test.ts` memastikan
// tidak ada field konten yang terlewat dan angka batasnya sama dengan validator.
import { parseErrorPath } from './paths';

export type ScreenId =
  | 'home'
  | 'identity'
  | 'appearance'
  | 'hero'
  | 'about'
  | 'experience'
  | 'education'
  | 'work'
  | 'photos'
  | 'gallery'
  | 'services'
  | 'contact'
  | 'navFooter'
  | 'backup'
  | 'guide';

export type ScreenGroup = 'Halaman' | 'Foto' | 'Situs' | 'Bantuan & Sistem';

export interface ScreenInfo {
  id: ScreenId;
  label: string;
  group: ScreenGroup | null;
}

/** Urutan navigasi. Beranda berdiri sendiri di atas. */
export const SCREENS: readonly ScreenInfo[] = [
  { id: 'home', label: 'Beranda', group: null },
  { id: 'hero', label: 'Hero', group: 'Halaman' },
  { id: 'about', label: 'Tentang', group: 'Halaman' },
  { id: 'experience', label: 'Experience', group: 'Halaman' },
  { id: 'education', label: 'Education', group: 'Halaman' },
  { id: 'work', label: 'Karya', group: 'Halaman' },
  { id: 'gallery', label: 'Galeri', group: 'Halaman' },
  { id: 'services', label: 'Layanan', group: 'Halaman' },
  { id: 'contact', label: 'Kontak', group: 'Halaman' },
  { id: 'navFooter', label: 'Navbar & Footer', group: 'Halaman' },
  { id: 'photos', label: 'Foto', group: 'Foto' },
  { id: 'identity', label: 'Identitas & SEO', group: 'Situs' },
  { id: 'appearance', label: 'Tampilan', group: 'Situs' },
  { id: 'guide', label: 'Panduan', group: 'Bantuan & Sistem' },
  { id: 'backup', label: 'Cadangan & Reset', group: 'Bantuan & Sistem' },
];

export interface FieldSpec {
  screen: ScreenId;
  /** Batas karakter (sama dengan validator); tampil sebagai penghitung. */
  max?: number;
  /** Teks yang wajib diisi. */
  required?: true;
  /** Diisi sistem (id, data teknis foto), bukan diketik pengguna. */
  auto?: true;
}

const at = (screen: ScreenId, max?: number, required?: true): FieldSpec =>
  max === undefined ? { screen } : required ? { screen, max, required } : { screen, max };
const auto = (screen: ScreenId): FieldSpec => ({ screen, auto: true });

/** Bagian halaman yang punya label menu dan judul. */
function sectionHead(section: string, screen: ScreenId, headingMax = 70): Record<string, FieldSpec> {
  return {
    [`${section}.visible`]: at('appearance'),
    [`${section}.label`]: at(screen, 24),
    [`${section}.heading`]: at(screen, headingMax),
  };
}

export const FIELDS: Readonly<Record<string, FieldSpec>> = {
  schemaVersion: auto('backup'),

  'meta.lang': at('identity'),
  'meta.fullName': at('identity', 60, true),
  'meta.brand': at('identity', 30),
  'meta.location': at('identity', 60),
  'meta.siteTitle': at('identity', 70),
  'meta.siteDescription': at('identity', 160),
  'meta.ogPhotoId': at('identity'),
  'meta.siteUrl': at('identity'),
  'meta.contactButton': at('navFooter', 16),
  'meta.footerText': at('navFooter', 120),
  'meta.showFooterAdminLink': at('navFooter'),
  'meta.adminLinkLabel': at('navFooter', 24),
  'meta.cv.visible': at('hero'),
  'meta.cv.url': at('hero'),

  'theme.accent': at('appearance'),
  'theme.grain': at('appearance'),
  'intro.enabled': at('appearance'),

  'hero.photoId': at('hero'),
  'hero.eyebrow': at('hero', 60),
  'hero.nameLine1': at('hero', 16, true),
  'hero.nameLine2': at('hero', 16),
  'hero.tagline': at('hero', 140),
  'hero.primaryCta.label': at('hero', 24, true),
  'hero.primaryCta.target': at('hero'),
  'hero.secondaryCta.label': at('hero', 24, true),
  'hero.secondaryCta.target': at('hero'),
  'hero.secondaryCta.visible': at('hero'),
  'hero.cornerLabel': at('hero', 24),
  'hero.socials': at('hero'),
  'hero.cardRole': at('hero', 40),

  ...sectionHead('about', 'about'),
  'about.paragraphs[]': at('about', 600, true),
  'about.portraitPhotoId': at('about'),
  'about.stats[].id': auto('about'),
  'about.stats[].value': at('about'),
  'about.stats[].suffix': at('about', 4),
  'about.stats[].label': at('about', 24),

  ...sectionHead('experience', 'experience'),
  'experience.entries[].id': auto('experience'),
  'experience.entries[].kind': at('experience'),
  'experience.entries[].organization': at('experience', 60, true),
  'experience.entries[].location': at('experience', 40),
  'experience.entries[].role': at('experience', 60, true),
  'experience.entries[].start': at('experience'),
  'experience.entries[].end': at('experience'),
  'experience.entries[].duties[]': at('experience', 200, true),
  'experience.entries[].workLink': at('experience'),
  'experience.entries[].logoPhotoId': at('experience'),

  ...sectionHead('education', 'education'),
  'education.entries[].id': auto('education'),
  'education.entries[].institution': at('education', 70, true),
  'education.entries[].location': at('education', 40),
  'education.entries[].degree': at('education', 70, true),
  'education.entries[].start': at('education'),
  'education.entries[].end': at('education'),
  'education.entries[].milestone': at('education', 60),
  'education.entries[].highlights[]': at('education', 100, true),
  'education.entries[].logoPhotoId': at('education'),

  ...sectionHead('work', 'work'),
  'work.intro': at('work', 240),
  'work.series[].id': auto('work'),
  'work.series[].slug': auto('work'),
  'work.series[].title': at('work', 28, true),
  'work.series[].description': at('work', 160),
  'work.series[].meta': at('work', 24),
  'work.series[].coverPhotoId': at('work'),

  'photos[].id': auto('photos'),
  'photos[].src': auto('photos'),
  'photos[].ext': auto('photos'),
  'photos[].variants.sm': auto('photos'),
  'photos[].variants.md': auto('photos'),
  'photos[].variants.lg': auto('photos'),
  'photos[].w': auto('photos'),
  'photos[].h': auto('photos'),
  'photos[].color': auto('photos'),
  'photos[].alt': at('photos', 160),
  'photos[].caption': at('photos', 80),
  'photos[].seriesId': at('work'),
  'photos[].inMarquee': at('gallery'),
  'photos[].focusX': at('photos'),
  'photos[].focusY': at('photos'),

  ...sectionHead('gallery', 'gallery'),
  'gallery.intro': at('gallery', 240),
  'gallery.rows': at('gallery'),
  'gallery.speed': at('gallery'),

  ...sectionHead('services', 'services'),
  'services.intro': at('services', 240),
  'services.note': at('services', 200),
  'services.packages[].id': auto('services'),
  'services.packages[].name': at('services', 28, true),
  'services.packages[].price': at('services', 32),
  'services.packages[].description': at('services', 140),
  'services.packages[].features[]': at('services', 60, true),
  'services.packages[].highlighted': at('services'),
  'services.packages[].highlightLabel': at('services', 24),
  'services.packages[].ctaLabel': at('services', 24),

  ...sectionHead('contact', 'contact', 50),
  'contact.intro': at('contact', 240),
  'contact.availability': at('contact', 40),
  'contact.email': at('contact', 254),
  'contact.whatsappNumber': at('contact'),
  'contact.whatsappMessage': at('contact', 300),
  'contact.instagramHandle': at('contact', 30),
  'contact.instagramUrl': at('contact'),
  'contact.linkedinUrl': at('contact'),
  'contact.websiteUrl': at('contact'),
  'contact.websitePendingText': at('contact', 40),
  'contact.tiktokUrl': at('contact'),
  'contact.youtubeUrl': at('contact'),
  'contact.location': at('contact', 60),
  'contact.quickForm': at('contact'),
};

/**
 * Layar tempat error validator bisa diperbaiki. Error pada seluruh larik (misalnya `photos: maksimal 36 foto di
 * marquee.`) dipetakan lewat field pertama yang berawalan jalur itu.
 */
export function screenOfError(error: string): ScreenId | null {
  const parsed = parseErrorPath(error);
  if (!parsed) return null;
  const exact = FIELDS[parsed.key];
  if (exact) return exact.screen;
  const prefix = Object.keys(FIELDS).find((key) => key.startsWith(`${parsed.key}.`) || key.startsWith(`${parsed.key}[]`));
  return prefix ? FIELDS[prefix].screen : null;
}
