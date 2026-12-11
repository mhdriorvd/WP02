// Fixture konten untuk tes unit dan e2e (Plan 2 Task 4). Semuanya lolos `validateContent`.
import { readFileSync } from 'node:fs';
import type { PortfolioContent } from '../../shared';
import type { SectionId } from '../../src/lib/content';
import { UI_TEXT } from '../../src/lib/uiText';

/** Seed `public/content.json`, salinan baru setiap dipanggil. */
export function seedContent(): PortfolioContent {
  return JSON.parse(readFileSync('public/content.json', 'utf8')) as PortfolioContent;
}

/**
 * Konten untuk menguji perilaku template: seed dengan UI bahasa Indonesia (bahasa bawaan template) dan semua bagian
 * tampil. Seed sendiri memakai persona owner (UI bahasa Inggris, Layanan disembunyikan), jadi bukan dasar yang
 * lengkap untuk tes template. Tes yang memeriksa seed itu sendiri memakai `seedContent()`.
 */
export function templateContent(): PortfolioContent {
  const c = seedContent();
  c.meta.lang = 'id';
  // Label bagian = nama menu bahasa Indonesia, agar tes menu tetap memakai teks UI template (seed: Skills, About, …).
  for (const id of Object.keys(UI_TEXT.id.nav) as SectionId[]) c[id].label = UI_TEXT.id.nav[id];
  c.services.visible = true;
  // Label CTA per paket agar tes bisa menemukan tautan paket tertentu (seed mengosongkannya).
  for (const pkg of c.services.packages) pkg.ctaLabel = `Tanya ${pkg.name.toLowerCase()}`;
  return c;
}

/** Teks tepat `max` karakter, diawali satu token tanpa spasi (maks 30 karakter) untuk menguji patah kata. */
export function longText(max: number, word = 'kata'): string {
  const head = 'W'.repeat(Math.min(30, max));
  let out = head;
  while (out.length < max) out += ` ${word}`;
  return out.slice(0, max).trimEnd().padEnd(max, 'x');
}

/** Setiap field teks di batas validator, 8 seri, 4 stat, 4 paket × 8 fitur, semua saluran kontak terisi. */
export function maxContent(): PortfolioContent {
  const c = templateContent();
  c.meta.fullName = longText(60);
  c.meta.location = longText(60);
  c.meta.footerText = `© {year} ${longText(100)}`;
  c.meta.showFooterAdminLink = true;
  c.meta.cv = { visible: true, url: 'https://contoh.com/cv.pdf' };
  c.hero.eyebrow = longText(60);
  c.hero.nameLine1 = 'W'.repeat(16);
  c.hero.nameLine2 = 'M'.repeat(16);
  c.hero.tagline = longText(140);
  c.hero.cornerLabel = longText(24);
  c.hero.cardRole = longText(40);
  c.hero.primaryCta.label = longText(24);
  // Tombol pertama seed membuka CV (link CV sudah diisi di atas), jadi label terpanjang ikut diuji.
  c.meta.brand = longText(30);
  c.meta.contactButton = longText(16);
  c.meta.adminLinkLabel = longText(24);
  c.hero.secondaryCta.label = longText(24);
  c.about.label = longText(24);
  c.about.heading = longText(70);
  c.about.paragraphs = [longText(600), longText(600), longText(600)];
  c.about.stats = [
    { id: 'st1', value: 1250, suffix: '+', label: longText(24) },
    { id: 'st2', value: 12, suffix: 'th', label: longText(24) },
    { id: 'st3', value: 99999, suffix: 'rb', label: longText(24) },
    { id: 'st4', value: 7, suffix: '', label: longText(24) },
  ];
  // Seed tanpa logo; potret About dipakai sebagai logo agar tata letak dengan logo tetap teruji.
  const logo = 'ph-demo-about01';
  c.experience.label = longText(24);
  c.experience.heading = longText(70);
  c.experience.entries = Array.from({ length: 12 }, (_, i) => ({
    id: `ex-${i}`,
    kind: i < 6 ? ('work' as const) : ('organization' as const),
    organization: longText(60),
    location: longText(40),
    role: longText(60),
    start: '2001-01',
    end: i === 0 ? '' : '2001-02',
    duties: Array.from({ length: 8 }, () => longText(200)),
    workLink: true,
    logoPhotoId: logo,
  }));
  c.education.label = longText(24);
  c.education.heading = longText(70);
  c.education.entries = Array.from({ length: 6 }, (_, i) => ({
    id: `ed-${i}`,
    institution: longText(70),
    location: longText(40),
    degree: longText(70),
    start: '2001-01',
    end: i === 0 ? '' : '2004-06',
    milestone: longText(60),
    highlights: Array.from({ length: 6 }, () => longText(100)),
    logoPhotoId: logo,
  }));
  c.work.label = longText(24);
  c.work.heading = longText(70);
  c.work.intro = longText(240);
  const extra = [5, 6, 7, 8].map((n) => ({
    id: `se-extra-${n}`,
    slug: `extra-${n}`,
    title: '',
    description: '',
    meta: '',
    coverPhotoId: '',
  }));
  c.work.series = [...c.work.series, ...extra].map((s) => ({
    ...s,
    title: longText(28),
    description: longText(160),
    meta: longText(24),
    coverPhotoId: '',
  }));
  const seriesPhotos = c.photos.filter((p) => p.seriesId !== null);
  seriesPhotos.forEach((p, i) => {
    p.seriesId = c.work.series[i % c.work.series.length].id;
    p.caption = longText(80);
    p.alt = longText(160);
  });
  c.gallery.label = longText(24);
  c.gallery.heading = longText(70);
  c.gallery.intro = longText(240);
  c.services.label = longText(24);
  c.services.heading = longText(70);
  c.services.intro = longText(240);
  c.services.note = longText(200);
  const base = c.services.packages[0];
  c.services.packages = [1, 2, 3, 4].map((n) => ({
    ...base,
    id: `pk${n}`,
    name: longText(28),
    price: longText(32),
    description: longText(140),
    features: Array.from({ length: 8 }, () => longText(60)),
    highlighted: n === 2,
    highlightLabel: n === 2 ? longText(24) : '',
    ctaLabel: longText(24),
  }));
  c.contact.label = longText(24);
  c.contact.heading = longText(50);
  c.contact.intro = longText(240);
  c.contact.availability = longText(40);
  c.contact.email = 'nama.panjang.sekali.untuk.pengujian@contoh-domain-yang-panjang.com';
  c.contact.instagramHandle = 'a'.repeat(30);
  c.contact.instagramUrl = '';
  c.contact.linkedinUrl = 'https://www.linkedin.com/in/contohakunpanjang';
  c.contact.websiteUrl = 'https://contoh-domain-yang-panjang.com';
  c.contact.websitePendingText = longText(40);
  c.contact.tiktokUrl = 'https://www.tiktok.com/@contohakunpanjang';
  c.contact.youtubeUrl = 'https://www.youtube.com/@contohakunpanjang';
  c.contact.location = longText(60);
  c.contact.quickForm = true;
  return c;
}

/** Hanya hero dan kontak (dengan email saja); bagian lain disembunyikan. */
export function minContent(): PortfolioContent {
  const c = templateContent();
  c.about.visible = false;
  c.experience.visible = false;
  c.education.visible = false;
  c.work.visible = false;
  c.gallery.visible = false;
  c.services.visible = false;
  c.contact.whatsappNumber = '';
  c.contact.instagramHandle = '';
  c.contact.instagramUrl = '';
  c.contact.linkedinUrl = '';
  c.contact.websiteUrl = '';
  c.contact.websitePendingText = '';
  c.contact.email = 'halo@contoh.com';
  // Konten minimum: tanpa link CV (seed kini berisi link CV ATS milik owner).
  c.meta.cv = { visible: false, url: '' };
  c.hero.secondaryCta.visible = false;
  return c;
}
