import type { EducationEntry, ExperienceEntry, Photo, PortfolioContent, Series, ServicePackage, Stat } from './types';
import {
  ACCENT_IDS,
  CTA_TARGETS,
  EMAIL_RE,
  EXPERIENCE_KINDS,
  HEX_RE,
  INSTAGRAM_HANDLE_RE,
  ITEM_ID_RE,
  LANGS,
  LIMITS,
  PHOTO_ID_RE,
  PHOTO_SRC_RE,
  SERIES_ID_RE,
  SLUG_RE,
  WHATSAPP_RE,
  YEAR_MONTH_RE,
} from './limits';
import { CURRENT_SCHEMA_VERSION } from './migrate';

export type ValidationResult = { ok: true; content: PortfolioContent } | { ok: false; error: string };

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PHOTO_EXTS = ['webp', 'jpg'] as const;
const GALLERY_ROWS = [2, 3] as const;
const GALLERY_SPEEDS = ['slow', 'medium'] as const;
const IMAGE_SIZE_MAX = 2400;
const STAT_VALUE_MAX = 10_000_000;
const URL_MAX = 2048;
const EMAIL_MAX = 254;
const ITEM_ID_REASON = 'may only contain lowercase letters, digits, and hyphens.';
const YEAR_MONTH_REASON = 'must use the YYYY-MM format, for example 2024-12.';

type Obj = Record<string, unknown>;
type Reader<T> = (value: unknown, path: string) => T;

class ValidationError extends Error {
  constructor(path: string, reason: string) {
    super(`${path || '(root)'}: ${reason}`);
    this.name = 'ValidationError';
  }
}

function fail(path: string, reason: string): never {
  throw new ValidationError(path, reason);
}

/** Pemisah ribuan gaya Inggris untuk angka di pesan (admin berbahasa Inggris): 10000000 -> 10,000,000. */
function fmt(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Panjang dihitung per code point, jadi satu emoji dihitung satu karakter. */
function tooLong(s: string, max: number): boolean {
  return s.length > max && Array.from(s).length > max;
}

/** Iteratif (tanpa rekursi), supaya JSON yang sangat dalam tidak memicu stack overflow. */
function hasForbiddenKey(root: unknown): boolean {
  const stack: unknown[] = [root];
  const seen = new Set<object>();
  while (stack.length > 0) {
    const value = stack.pop();
    if (value === null || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) return true;
      stack.push((value as Obj)[key]);
    }
  }
  return false;
}

function isHttpUrl(s: string): boolean {
  try {
    const url = new URL(s);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '';
  } catch {
    return false;
  }
}

// ---------- pembaca nilai dasar ----------

function readRecord(value: unknown, path: string): Obj {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(path, 'must be an object.');
  return value as Obj;
}

function readString(value: unknown, path: string): string {
  if (typeof value !== 'string') fail(path, 'must be text.');
  return value.trim();
}

function readText(value: unknown, path: string, max: number, required = false): string {
  const s = readString(value, path);
  if (required && s === '') fail(path, 'is required.');
  if (tooLong(s, max)) fail(path, `must be at most ${fmt(max)} characters.`);
  return s;
}

interface MatchOptions {
  allowEmpty?: boolean;
  max?: number;
}

function readMatch(value: unknown, path: string, re: RegExp, reason: string, opts: MatchOptions = {}): string {
  const s = opts.max === undefined ? readString(value, path) : readText(value, path, opts.max);
  if (opts.allowEmpty && s === '') return s;
  if (!re.test(s)) fail(path, reason);
  return s;
}

function readUrl(value: unknown, path: string): string {
  const s = readText(value, path, URL_MAX);
  if (s === '') return s;
  if (!/^https?:\/\//i.test(s)) fail(path, 'URL must start with http:// or https://.');
  // new URL() diam-diam membuang tab/baris baru; tolak agar yang disimpan sama dengan yang divalidasi.
  if (/[\s\u0000-\u001f\u007f]/.test(s)) fail(path, 'URL is not valid.');
  if (!isHttpUrl(s)) fail(path, 'URL is not valid.');
  return s;
}

function readBool(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') fail(path, 'must be true or false.');
  return value;
}

function readNumber(value: unknown, path: string, min: number, max: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'must be a number.');
  if (integer && !Number.isInteger(value)) fail(path, 'must be a whole number.');
  if (value < min || value > max) fail(path, `must be between ${fmt(min)} and ${fmt(max)}.`);
  return value;
}

function readOneOf<T extends string | number>(value: unknown, path: string, options: readonly T[]): T {
  const v = typeof value === 'string' ? value.trim() : value;
  if (!(options as readonly unknown[]).includes(v)) fail(path, `must be one of: ${options.join(', ')}.`);
  return v as T;
}

function readList<T>(value: unknown, path: string, min: number, max: number, item: Reader<T>): T[] {
  if (!Array.isArray(value)) fail(path, 'must be a list.');
  if (value.length < min) fail(path, `needs at least ${fmt(min)} ${min === 1 ? 'item' : 'items'}.`);
  if (value.length > max) fail(path, `can have at most ${fmt(max)} ${max === 1 ? 'item' : 'items'}.`);
  // Array.from (bukan map) agar slot kosong di array jarang tetap diperiksa.
  return Array.from(value, (v, i) => item(v, `${path}[${i}]`));
}

function assertUnique<T>(items: readonly T[], path: string, key: keyof T & string): void {
  const seen = new Set<unknown>();
  items.forEach((item, i) => {
    if (seen.has(item[key])) fail(`${path}[${i}].${key}`, 'must be unique.');
    seen.add(item[key]);
  });
}

/** Pembaca field sebuah objek. Hanya kunci milik objek itu sendiri yang dibaca. */
function fields(value: unknown, path: string) {
  const o = readRecord(value, path);
  const at = (key: string) => (path ? `${path}.${key}` : key);
  const raw = (key: string): unknown => (Object.hasOwn(o, key) ? o[key] : undefined);
  return {
    at,
    raw,
    text: (key: string, max: number, required = false) => readText(raw(key), at(key), max, required),
    /** Id foto yang dirujuk; keberadaannya dicek di checkReferences. */
    ref: (key: string) => readString(raw(key), at(key)),
    match: (key: string, re: RegExp, reason: string, opts?: MatchOptions) => readMatch(raw(key), at(key), re, reason, opts),
    url: (key: string) => readUrl(raw(key), at(key)),
    bool: (key: string) => readBool(raw(key), at(key)),
    num: (key: string, min: number, max: number, integer = false) => readNumber(raw(key), at(key), min, max, integer),
    oneOf: <T extends string | number>(key: string, options: readonly T[]) => readOneOf(raw(key), at(key), options),
    list: <T>(key: string, min: number, max: number, item: Reader<T>) => readList(raw(key), at(key), min, max, item),
    sub: <T>(key: string, reader: Reader<T>) => reader(raw(key), at(key)),
  };
}

// ---------- pembaca per bagian ----------

function readMeta(value: unknown, path: string): PortfolioContent['meta'] {
  const f = fields(value, path);
  return {
    lang: f.oneOf('lang', LANGS),
    fullName: f.text('fullName', 60, true),
    brand: f.text('brand', 30),
    contactButton: f.text('contactButton', 16),
    location: f.text('location', 60),
    siteTitle: f.text('siteTitle', 70),
    siteDescription: f.text('siteDescription', 160),
    ogPhotoId: f.ref('ogPhotoId'),
    siteUrl: f.url('siteUrl'),
    footerText: f.text('footerText', 120),
    showFooterAdminLink: f.bool('showFooterAdminLink'),
    adminLinkLabel: f.text('adminLinkLabel', 24),
    cv: f.sub('cv', (v, p) => {
      const c = fields(v, p);
      return { visible: c.bool('visible'), url: c.url('url') };
    }),
  };
}

function readTheme(value: unknown, path: string): PortfolioContent['theme'] {
  const f = fields(value, path);
  return { accent: f.oneOf('accent', ACCENT_IDS), grain: f.bool('grain') };
}

function readIntro(value: unknown, path: string): PortfolioContent['intro'] {
  return { enabled: fields(value, path).bool('enabled') };
}

function readHero(value: unknown, path: string): PortfolioContent['hero'] {
  const f = fields(value, path);
  return {
    photoId: f.ref('photoId'),
    eyebrow: f.text('eyebrow', 60),
    nameLine1: f.text('nameLine1', 16, true),
    nameLine2: f.text('nameLine2', 16),
    tagline: f.text('tagline', 140),
    primaryCta: f.sub('primaryCta', (v, p) => {
      const c = fields(v, p);
      return { label: c.text('label', 24, true), target: c.oneOf('target', CTA_TARGETS) };
    }),
    secondaryCta: f.sub('secondaryCta', (v, p) => {
      const c = fields(v, p);
      return { label: c.text('label', 24, true), target: c.oneOf('target', CTA_TARGETS), visible: c.bool('visible') };
    }),
    cornerLabel: f.text('cornerLabel', 24),
    socials: f.bool('socials'),
    cardRole: f.text('cardRole', 40),
  };
}

function readStat(value: unknown, path: string): Stat {
  const f = fields(value, path);
  return {
    id: f.match('id', ITEM_ID_RE, ITEM_ID_REASON),
    value: f.num('value', 0, STAT_VALUE_MAX),
    suffix: f.text('suffix', 4),
    label: f.text('label', 24),
  };
}

function readStats(value: unknown, path: string): Stat[] {
  const stats = readList(value, path, 0, LIMITS.stats, readStat);
  assertUnique(stats, path, 'id');
  return stats;
}

function readAbout(value: unknown, path: string): PortfolioContent['about'] {
  const f = fields(value, path);
  return {
    visible: f.bool('visible'),
    label: f.text('label', 24),
    heading: f.text('heading', 70),
    paragraphs: f.list('paragraphs', 1, LIMITS.paragraphs, (v, p) => readText(v, p, 600, true)),
    portraitPhotoId: f.ref('portraitPhotoId'),
    stats: f.sub('stats', readStats),
  };
}

/** Tanggal mulai wajib dan selesai opsional (`''` = masih berjalan); selesai tidak boleh sebelum mulai. */
function readPeriod(f: ReturnType<typeof fields>): { start: string; end: string } {
  const start = f.match('start', YEAR_MONTH_RE, YEAR_MONTH_REASON);
  const end = f.match('end', YEAR_MONTH_RE, YEAR_MONTH_REASON, { allowEmpty: true });
  // `YYYY-MM` dengan angka nol di depan bisa dibandingkan sebagai teks.
  if (end !== '' && end < start) fail(f.at('end'), 'cannot be before the start date.');
  return { start, end };
}

function readExperienceEntry(value: unknown, path: string): ExperienceEntry {
  const f = fields(value, path);
  return {
    id: f.match('id', ITEM_ID_RE, ITEM_ID_REASON),
    kind: f.oneOf('kind', EXPERIENCE_KINDS),
    organization: f.text('organization', 60, true),
    location: f.text('location', 40),
    role: f.text('role', 60, true),
    ...readPeriod(f),
    duties: f.list('duties', 0, LIMITS.duties, (v, p) => readText(v, p, 200, true)),
    workLink: f.bool('workLink'),
    logoPhotoId: f.ref('logoPhotoId'),
  };
}

function readEducationEntry(value: unknown, path: string): EducationEntry {
  const f = fields(value, path);
  return {
    id: f.match('id', ITEM_ID_RE, ITEM_ID_REASON),
    institution: f.text('institution', 70, true),
    location: f.text('location', 40),
    degree: f.text('degree', 70, true),
    ...readPeriod(f),
    milestone: f.text('milestone', 60),
    highlights: f.list('highlights', 0, LIMITS.highlights, (v, p) => readText(v, p, 100, true)),
    logoPhotoId: f.ref('logoPhotoId'),
  };
}

function readTimeline<T extends { id: string }>(max: number, item: Reader<T>) {
  return (value: unknown, path: string) => {
    const f = fields(value, path);
    const entries = f.list('entries', 0, max, item);
    assertUnique(entries, f.at('entries'), 'id');
    return { visible: f.bool('visible'), label: f.text('label', 24), heading: f.text('heading', 70), entries };
  };
}

function readSeries(value: unknown, path: string): Series {
  const f = fields(value, path);
  return {
    id: f.match('id', SERIES_ID_RE, 'must start with "se-", followed by lowercase letters, digits, or hyphens.'),
    slug: f.match('slug', SLUG_RE, 'may only contain lowercase letters, digits, and hyphens, up to 40 characters.'),
    title: f.text('title', 28, true),
    description: f.text('description', 160),
    meta: f.text('meta', 24),
    coverPhotoId: f.ref('coverPhotoId'),
  };
}

function readSeriesList(value: unknown, path: string): Series[] {
  const series = readList(value, path, 0, LIMITS.series, readSeries);
  assertUnique(series, path, 'id');
  assertUnique(series, path, 'slug');
  return series;
}

function readWork(value: unknown, path: string): PortfolioContent['work'] {
  const f = fields(value, path);
  return {
    visible: f.bool('visible'),
    label: f.text('label', 24),
    heading: f.text('heading', 70),
    intro: f.text('intro', 240),
    series: f.sub('series', readSeriesList),
  };
}

function readVariants(value: unknown, path: string): Photo['variants'] {
  const f = fields(value, path);
  const variants = {
    sm: f.num('sm', 1, IMAGE_SIZE_MAX, true),
    md: f.num('md', 1, IMAGE_SIZE_MAX, true),
    lg: f.num('lg', 1, IMAGE_SIZE_MAX, true),
  };
  if (variants.sm > variants.md || variants.md > variants.lg) fail(path, 'must satisfy sm ≤ md ≤ lg.');
  return variants;
}

function readSeriesRef(value: unknown, path: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') fail(path, 'must be null or a series id.');
  return value.trim();
}

function readPhoto(value: unknown, path: string): Photo {
  const f = fields(value, path);
  const photo: Photo = {
    id: f.match('id', PHOTO_ID_RE, 'must start with "ph-", followed by lowercase letters, digits, or hyphens.'),
    src: f.match('src', PHOTO_SRC_RE, 'must be a /images/demo/… or /images/uploads/… path without an extension.'),
    ext: f.oneOf('ext', PHOTO_EXTS),
    variants: f.sub('variants', readVariants),
    w: f.num('w', 1, IMAGE_SIZE_MAX, true),
    h: f.num('h', 1, IMAGE_SIZE_MAX, true),
    color: f.match('color', HEX_RE, 'must be a hex colour code, for example #1A1A1A.'),
    alt: f.text('alt', 160),
    caption: f.text('caption', 80),
    seriesId: f.sub('seriesId', readSeriesRef),
    inMarquee: f.bool('inMarquee'),
    focusX: f.num('focusX', 0, 100),
    focusY: f.num('focusY', 0, 100),
  };
  if (photo.variants.lg !== photo.w) fail(`${f.at('variants')}.lg`, 'must equal w.');
  // Nama file di R2 berasal dari src, sedangkan pembersihan media membaca id: keduanya harus sama.
  if (photo.src.slice(photo.src.lastIndexOf('/') + 1) !== photo.id) fail(f.at('src'), 'must end with this photo\'s id.');
  return photo;
}

function readPhotos(value: unknown, path: string, maxPhotos: number): Photo[] {
  const photos = readList(value, path, 0, maxPhotos, readPhoto);
  assertUnique(photos, path, 'id');
  if (photos.filter((p) => p.inMarquee).length > LIMITS.marquee) {
    fail(path, `can have at most ${fmt(LIMITS.marquee)} gallery photos.`);
  }
  return photos;
}

function readGallery(value: unknown, path: string): PortfolioContent['gallery'] {
  const f = fields(value, path);
  return {
    visible: f.bool('visible'),
    label: f.text('label', 24),
    heading: f.text('heading', 70),
    intro: f.text('intro', 240),
    rows: f.oneOf('rows', GALLERY_ROWS),
    speed: f.oneOf('speed', GALLERY_SPEEDS),
  };
}

function readPackage(value: unknown, path: string): ServicePackage {
  const f = fields(value, path);
  return {
    id: f.match('id', ITEM_ID_RE, ITEM_ID_REASON),
    name: f.text('name', 28, true),
    price: f.text('price', 32),
    description: f.text('description', 140),
    features: f.list('features', 0, LIMITS.features, (v, p) => readText(v, p, 60, true)),
    highlighted: f.bool('highlighted'),
    highlightLabel: f.text('highlightLabel', 24),
    ctaLabel: f.text('ctaLabel', 24),
  };
}

function readPackages(value: unknown, path: string): ServicePackage[] {
  const packages = readList(value, path, 0, LIMITS.packages, readPackage);
  assertUnique(packages, path, 'id');
  if (packages.filter((p) => p.highlighted).length > 1) fail(path, 'only one package can be highlighted.');
  return packages;
}

function readServices(value: unknown, path: string): PortfolioContent['services'] {
  const f = fields(value, path);
  return {
    visible: f.bool('visible'),
    label: f.text('label', 24),
    heading: f.text('heading', 70),
    intro: f.text('intro', 240),
    packages: f.sub('packages', readPackages),
    note: f.text('note', 200),
  };
}

function readContact(value: unknown, path: string): PortfolioContent['contact'] {
  const f = fields(value, path);
  return {
    visible: f.bool('visible'),
    label: f.text('label', 24),
    heading: f.text('heading', 50),
    intro: f.text('intro', 240),
    availability: f.text('availability', 40),
    email: f.match('email', EMAIL_RE, 'email format is not valid.', { allowEmpty: true, max: EMAIL_MAX }),
    whatsappNumber: f.match('whatsappNumber', WHATSAPP_RE, 'must be 8–15 digits starting with the country code, without a leading 0, for example 6281234567890.', {
      allowEmpty: true,
    }),
    whatsappMessage: f.text('whatsappMessage', 300),
    instagramHandle: f.match(
      'instagramHandle',
      INSTAGRAM_HANDLE_RE,
      'may only contain letters, digits, dots, and underscores (no @), up to 30 characters.',
    ),
    instagramUrl: f.url('instagramUrl'),
    linkedinUrl: f.url('linkedinUrl'),
    websiteUrl: f.url('websiteUrl'),
    websitePendingText: f.text('websitePendingText', 40),
    tiktokUrl: f.url('tiktokUrl'),
    youtubeUrl: f.url('youtubeUrl'),
    location: f.text('location', 60),
    quickForm: f.bool('quickForm'),
  };
}

// ---------- rujukan antarbagian ----------

function checkReferences(c: PortfolioContent): void {
  const photoById = new Map(c.photos.map((p) => [p.id, p]));
  const seriesIds = new Set(c.work.series.map((s) => s.id));

  const requirePhoto = (id: string, path: string, allowEmpty = false): Photo | null => {
    if (id === '') {
      if (allowEmpty) return null;
      fail(path, 'is required.');
    }
    const photo = photoById.get(id);
    if (!photo) fail(path, 'photo not found.');
    return photo;
  };

  requirePhoto(c.meta.ogPhotoId, 'meta.ogPhotoId', true);
  requirePhoto(c.hero.photoId, 'hero.photoId');
  requirePhoto(c.about.portraitPhotoId, 'about.portraitPhotoId');

  c.experience.entries.forEach((e, i) => requirePhoto(e.logoPhotoId, `experience.entries[${i}].logoPhotoId`, true));
  c.education.entries.forEach((e, i) => requirePhoto(e.logoPhotoId, `education.entries[${i}].logoPhotoId`, true));

  c.photos.forEach((p, i) => {
    if (p.seriesId !== null && !seriesIds.has(p.seriesId)) fail(`photos[${i}].seriesId`, 'series not found.');
  });

  c.work.series.forEach((s, i) => {
    const path = `work.series[${i}].coverPhotoId`;
    const cover = requirePhoto(s.coverPhotoId, path, true);
    if (cover && cover.seriesId !== s.id) fail(path, 'photo is not part of this series.');
  });
}

// ---------- API ----------

/**
 * Memvalidasi konten dan membangunnya ulang hanya dari field yang dikenal (kunci asing dibuang,
 * semua string di-trim). Error berformat `"<path>: <pesan>"`, misalnya `"hero.nameLine1: must be at most 16 characters."`.
 * `maxPhotos` yang bukan bilangan bulat positif diabaikan (dipakai `LIMITS.photosDefault`).
 */
export function validateContent(input: unknown, opts: { maxPhotos?: number } = {}): ValidationResult {
  try {
    if (hasForbiddenKey(input)) fail('', 'contains a forbidden property name.');
    const f = fields(input, '');
    if (f.raw('schemaVersion') !== CURRENT_SCHEMA_VERSION) fail('schemaVersion', `must be ${CURRENT_SCHEMA_VERSION}.`);

    const requested = opts.maxPhotos;
    const maxPhotos =
      typeof requested === 'number' && Number.isInteger(requested) && requested > 0 ? requested : LIMITS.photosDefault;

    const content: PortfolioContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      meta: f.sub('meta', readMeta),
      theme: f.sub('theme', readTheme),
      intro: f.sub('intro', readIntro),
      hero: f.sub('hero', readHero),
      about: f.sub('about', readAbout),
      experience: f.sub('experience', readTimeline(LIMITS.experience, readExperienceEntry)),
      education: f.sub('education', readTimeline(LIMITS.education, readEducationEntry)),
      work: f.sub('work', readWork),
      photos: f.sub('photos', (v, p) => readPhotos(v, p, maxPhotos)),
      gallery: f.sub('gallery', readGallery),
      services: f.sub('services', readServices),
      contact: f.sub('contact', readContact),
    };
    checkReferences(content);
    return { ok: true, content };
  } catch (err) {
    if (err instanceof ValidationError) return { ok: false, error: err.message };
    throw err;
  }
}
