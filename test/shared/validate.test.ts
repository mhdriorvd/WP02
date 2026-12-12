// test/shared/validate.test.ts
import { describe, it, expect } from 'vitest';
import { validateContent } from '../../shared';
import { validContent } from './fixtures';

const bad = (mutate: (c: any) => void) => { const c: any = validContent(); mutate(c); return validateContent(c); };

describe('validateContent', () => {
  it('accepts the fixture', () => expect(validateContent(validContent()).ok).toBe(true));
  it('drops unknown keys and trims strings', () => {
    const r = validateContent({ ...validContent(), extra: 1, hero: { ...validContent().hero, tagline: '  hai  ' } });
    expect(r.ok && 'extra' in r.content).toBe(false);
    expect(r.ok && r.content.hero.tagline).toBe('hai');
  });
  it('rejects prototype keys', () => {
    const r = validateContent(JSON.parse('{"__proto__":{"x":1}}'));
    expect(r).toEqual({ ok: false, error: '(root): contains a forbidden property name.' });
  });
  it('enforces nameLine1 max 16', () => expect(bad(c => { c.hero.nameLine1 = 'A'.repeat(17); })).toEqual({ ok: false, error: 'hero.nameLine1: must be at most 16 characters.' }));
  it('rejects unknown accent', () => expect(bad(c => { c.theme.accent = 'pink'; }).ok).toBe(false));
  it('rejects hero photo that does not exist', () => expect(bad(c => { c.hero.photoId = 'ph-zzz'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^hero\.photoId:/) }));
  it('rejects foreign image path', () => expect(bad(c => { c.photos[0].src = '/images/../secret'; }).ok).toBe(false));
  it('rejects https image src', () => expect(bad(c => { c.photos[0].src = 'https://evil.test/x'; }).ok).toBe(false));
  it('rejects 37 marquee photos', () => expect(bad(c => {
    c.photos = Array.from({ length: 37 }, (_, i) => ({ ...c.photos[1], id: `ph-m${i}`, src: `/images/demo/ph-m${i}`, inMarquee: true, seriesId: null }));
    c.hero.photoId = 'ph-m0'; c.about.portraitPhotoId = 'ph-m0'; c.work.series = [];
  }).ok).toBe(false));
  it('rejects photos above maxPhotos', () => expect(validateContent(validContent(), { maxPhotos: 1 }).ok).toBe(false));
  it('rejects two highlighted packages', () => expect(bad(c => { c.services.packages = [c.services.packages[0], { ...c.services.packages[0], id: 'pk2' }]; c.services.packages.forEach((p: any) => p.highlighted = true); }).ok).toBe(false));
  it('rejects cover photo from another series', () => expect(bad(c => { c.photos[0].seriesId = null; }).ok).toBe(false));
  it('rejects variants where sm > md', () => expect(bad(c => { c.photos[0].variants = { sm: 900, md: 800, lg: c.photos[0].w }; }).ok).toBe(false));
  it('rejects whatsapp with letters', () => expect(bad(c => { c.contact.whatsappNumber = '0812abc'; }).ok).toBe(false));
  it('accepts empty series list (section auto-hides)', () => expect(bad(c => { c.work.series = []; c.photos.forEach((p: any) => p.seriesId = null); }).ok).toBe(true));
});

// Tes tambahan: memastikan tes di atas gagal karena aturan yang dimaksud, dan mengunci format pesan.
describe('validateContent (detail)', () => {
  const marquee = (n: number) => (c: any) => {
    c.photos = Array.from({ length: n }, (_, i) => ({ ...c.photos[1], id: `ph-m${i}`, src: `/images/demo/ph-m${i}`, inMarquee: true, seriesId: null }));
    c.hero.photoId = 'ph-m0'; c.about.portraitPhotoId = 'ph-m0'; c.work.series = [];
    c.experience.entries[0].logoPhotoId = 'ph-m0';
  };

  it('accepts exactly 36 marquee photos', () => expect(bad(marquee(36)).ok).toBe(true));
  it('names the marquee limit', () => expect(bad(marquee(37))).toEqual({ ok: false, error: 'photos: can have at most 36 gallery photos.' }));
  it('names the photo count limit', () => expect(validateContent(validContent(), { maxPhotos: 1 })).toEqual({ ok: false, error: 'photos: can have at most 1 item.' }));
  it('falls back to the default limit for an invalid maxPhotos', () => expect(validateContent(validContent(), { maxPhotos: Number('x') }).ok).toBe(true));

  it('rejects forbidden keys at any depth, even inside unknown keys', () => {
    expect(bad(c => { c.extra = JSON.parse('{"a":[{"constructor":1}]}'); })).toEqual({ ok: false, error: '(root): contains a forbidden property name.' });
    expect(bad(c => { c.photos[1].prototype = 1; })).toEqual({ ok: false, error: '(root): contains a forbidden property name.' });
  });
  it('rejects non-object input', () => {
    expect(validateContent(null)).toEqual({ ok: false, error: '(root): must be an object.' });
    expect(validateContent([])).toEqual({ ok: false, error: '(root): must be an object.' });
  });
  it('rejects another schemaVersion', () => expect(bad(c => { c.schemaVersion = 1; })).toEqual({ ok: false, error: 'schemaVersion: must be 2.' }));

  it('accepts LinkedIn and website links, rejects unsafe ones', () => {
    expect(bad(c => { c.contact.linkedinUrl = 'https://www.linkedin.com/in/raka'; c.contact.websiteUrl = 'https://raka.my.id'; }).ok).toBe(true);
    expect(bad(c => { c.contact.linkedinUrl = 'javascript:alert(1)'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^contact\.linkedinUrl:/) });
    expect(bad(c => { c.contact.websiteUrl = 'ftp://raka.my.id'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^contact\.websiteUrl:/) });
  });
  it('requires hero.socials to be a boolean', () => expect(bad(c => { c.hero.socials = 'yes'; })).toEqual({ ok: false, error: 'hero.socials: must be true or false.' }));
  it('accepts the CV and Instagram CTA targets', () => {
    expect(bad(c => { c.hero.primaryCta.target = 'cv'; c.hero.secondaryCta.target = 'instagram'; }).ok).toBe(true);
  });
  it('caps the website display text at 40 characters', () => {
    expect(bad(c => { c.contact.websitePendingText = 'A'.repeat(40); }).ok).toBe(true);
    expect(bad(c => { c.contact.websitePendingText = 'A'.repeat(41); })).toEqual({ ok: false, error: 'contact.websitePendingText: must be at most 40 characters.' });
    // Teks jabatan di kartu lanyard hero (permintaan owner 2026-12-11).
    expect(bad(c => { c.hero.cardRole = 'A'.repeat(40); }).ok).toBe(true);
    expect(bad(c => { c.hero.cardRole = 'A'.repeat(41); })).toEqual({ ok: false, error: 'hero.cardRole: must be at most 40 characters.' });
  });
  it('caps the admin link label at 24 characters', () => {
    expect(bad(c => { c.meta.adminLinkLabel = 'A'.repeat(24); }).ok).toBe(true);
    expect(bad(c => { c.meta.adminLinkLabel = 'A'.repeat(25); })).toEqual({ ok: false, error: 'meta.adminLinkLabel: must be at most 24 characters.' });
  });
  it('caps the navbar contact button at 16 characters', () => {
    expect(bad(c => { c.meta.contactButton = 'A'.repeat(16); }).ok).toBe(true);
    expect(bad(c => { c.meta.contactButton = 'A'.repeat(17); })).toEqual({ ok: false, error: 'meta.contactButton: must be at most 16 characters.' });
  });
  it('caps the navbar brand at 30 characters', () => {
    expect(bad(c => { c.meta.brand = 'A'.repeat(30); }).ok).toBe(true);
    expect(bad(c => { c.meta.brand = 'A'.repeat(31); })).toEqual({ ok: false, error: 'meta.brand: must be at most 30 characters.' });
  });
  it('requires fullName after trim', () => expect(bad(c => { c.meta.fullName = '   '; })).toEqual({ ok: false, error: 'meta.fullName: is required.' }));
  it('rejects missing string fields', () => expect(bad(c => { delete c.hero.tagline; })).toEqual({ ok: false, error: 'hero.tagline: must be text.' }));
  it('requires src to end with the photo id', () => expect(bad(c => { c.photos[1].src = '/images/uploads/ph-0123456789ab'; })).toEqual({ ok: false, error: "photos[1].src: must end with this photo's id." }));
  it('returns hostile text unchanged', () => {
    const tagline = '</script><script>alert(1)</script> \n "kutip" \u{1F4F7}';
    const siteTitle = 'Raka "The" <Fotografer>';
    const r = bad(c => { c.hero.tagline = tagline; c.meta.siteTitle = siteTitle; });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.content.hero.tagline).toBe(tagline); expect(r.content.meta.siteTitle).toBe(siteTitle); }
  });
  it('rejects empty-string seriesId', () => expect(bad(c => { c.photos[1].seriesId = ''; }).ok).toBe(false));
  it('rejects duplicate stat ids', () => expect(bad(c => { c.about.stats = [c.about.stats[0], { ...c.about.stats[0] }]; })).toMatchObject({ ok: false, error: expect.stringMatching(/^about\.stats\[1\]\.id:/) }));
  it('rejects duplicate package ids', () => expect(bad(c => { c.services.packages = [c.services.packages[0], { ...c.services.packages[0], highlighted: false }]; })).toMatchObject({ ok: false, error: expect.stringMatching(/^services\.packages\[1\]\.id:/) }));
  it('caps URL length at 2048', () => {
    const url = (n: number) => 'https://x.test/' + 'a'.repeat(n - 15);
    expect(bad(c => { c.meta.siteUrl = url(2048); }).ok).toBe(true);
    expect(bad(c => { c.meta.siteUrl = url(2049); }).ok).toBe(false);
  });
  it('rejects URLs containing whitespace', () => expect(bad(c => { c.meta.siteUrl = 'https://x.te\tst/'; })).toEqual({ ok: false, error: 'meta.siteUrl: URL is not valid.' }));
  it('rejects whatsapp numbers starting with 0', () => expect(bad(c => { c.contact.whatsappNumber = '081234567890'; }).ok).toBe(false));
  it('counts emoji as one character', () => expect(bad(c => { c.hero.nameLine1 = '\u{1F600}'.repeat(16); }).ok).toBe(true));
  it('lists the allowed values', () => expect(bad(c => { c.theme.accent = 'pink'; })).toEqual({ ok: false, error: 'theme.accent: must be one of: tungsten, safelight, olive, steel, bone.' }));
  it('trims enum values', () => {
    const r = bad(c => { c.theme.accent = ' olive '; });
    expect(r.ok && r.content.theme.accent).toBe('olive');
  });
  it('rejects non-boolean flags', () => expect(bad(c => { c.gallery.visible = 'true'; })).toEqual({ ok: false, error: 'gallery.visible: must be true or false.' }));
  it('rejects string gallery rows', () => expect(bad(c => { c.gallery.rows = '3'; }).ok).toBe(false));

  it('rejects non-http URLs', () => {
    expect(bad(c => { c.contact.instagramUrl = 'javascript:alert(1)'; })).toEqual({ ok: false, error: 'contact.instagramUrl: URL must start with http:// or https://.' });
    expect(bad(c => { c.meta.cv.url = 'ftp://x.test/cv.pdf'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^meta\.cv\.url:/) });
  });
  it('accepts http(s) URLs and empty', () => expect(bad(c => { c.meta.siteUrl = 'https://raka.my.id'; c.contact.tiktokUrl = 'http://tiktok.com/@raka'; c.meta.cv.url = ''; }).ok).toBe(true));

  it('uses bracket paths for array items', () => expect(bad(c => { c.photos[1].color = 'red'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^photos\[1\]\.color:/) }));
  it('rejects duplicate photo ids', () => expect(bad(c => { c.photos[1].id = 'ph-a'; c.photos[1].src = '/images/uploads/ph-a'; })).toEqual({ ok: false, error: 'photos[1].id: must be unique.' }));
  it('rejects duplicate series slugs', () => expect(bad(c => { c.work.series.push({ ...c.work.series[0], id: 'se-y', coverPhotoId: '' }); })).toEqual({ ok: false, error: 'work.series[1].slug: must be unique.' }));
  it('rejects lg width different from w', () => expect(bad(c => { c.photos[0].w = 2000; })).toEqual({ ok: false, error: 'photos[0].variants.lg: must equal w.' }));
  it('rejects non-integer dimensions', () => expect(bad(c => { c.photos[0].h = 1600.5; }).ok).toBe(false));
  it('rejects unknown seriesId on a photo', () => expect(bad(c => { c.photos[1].seriesId = 'se-nope'; })).toEqual({ ok: false, error: 'photos[1].seriesId: series not found.' }));
  it('rejects cover photo outside the series with a clear message', () => expect(bad(c => { c.photos[0].seriesId = null; })).toEqual({ ok: false, error: 'work.series[0].coverPhotoId: photo is not part of this series.' }));
  it('accepts an empty cover photo', () => expect(bad(c => { c.work.series[0].coverPhotoId = ''; }).ok).toBe(true));
  it('rejects ogPhotoId that does not exist', () => expect(bad(c => { c.meta.ogPhotoId = 'ph-zzz'; })).toEqual({ ok: false, error: 'meta.ogPhotoId: photo not found.' }));
  it('rejects focus outside 0..100', () => expect(bad(c => { c.photos[0].focusY = 101; })).toEqual({ ok: false, error: 'photos[0].focusY: must be between 0 and 100.' }));

  it('rejects stat value above 10 million', () => expect(bad(c => { c.about.stats[0].value = 10_000_001; })).toEqual({ ok: false, error: 'about.stats[0].value: must be between 0 and 10,000,000.' }));
  it('rejects a fifth stat', () => expect(bad(c => { c.about.stats = Array.from({ length: 5 }, (_, i) => ({ ...c.about.stats[0], id: `st${i}` })); })).toEqual({ ok: false, error: 'about.stats: can have at most 4 items.' }));
  it('requires at least one paragraph', () => expect(bad(c => { c.about.paragraphs = []; })).toEqual({ ok: false, error: 'about.paragraphs: needs at least 1 item.' }));
  it('rejects a ninth package feature', () => expect(bad(c => { c.services.packages[0].features = Array.from({ length: 9 }, () => 'x'); })).toEqual({ ok: false, error: 'services.packages[0].features: can have at most 8 items.' }));
  it('names the highlighted rule', () => expect(bad(c => { c.services.packages = [c.services.packages[0], { ...c.services.packages[0], id: 'pk2' }]; })).toEqual({ ok: false, error: 'services.packages: only one package can be highlighted.' }));
  it('allows contact heading up to 50 only', () => expect(bad(c => { c.contact.heading = 'A'.repeat(51); })).toEqual({ ok: false, error: 'contact.heading: must be at most 50 characters.' }));

  it('validates email and instagram handle', () => {
    expect(bad(c => { c.contact.email = 'bukan email'; }).ok).toBe(false);
    expect(bad(c => { c.contact.email = ''; c.contact.instagramHandle = ''; c.contact.whatsappNumber = ''; }).ok).toBe(true);
    expect(bad(c => { c.contact.instagramHandle = '@raka'; }).ok).toBe(false);
  });

  describe('experience and education', () => {
    const ex = (c: any) => c.experience.entries;
    it('rejects a month outside 01..12', () => expect(bad(c => { ex(c)[0].start = '2024-13'; })).toEqual({ ok: false, error: 'experience.entries[0].start: must use the YYYY-MM format, for example 2024-12.' }));
    it('rejects an end before the start', () => expect(bad(c => { ex(c)[0].start = '2024-02'; ex(c)[0].end = '2024-01'; })).toEqual({ ok: false, error: 'experience.entries[0].end: cannot be before the start date.' }));
    it('accepts an empty end (still ongoing) and an end equal to the start', () => {
      expect(bad(c => { ex(c)[0].end = ''; }).ok).toBe(true);
      expect(bad(c => { ex(c)[0].start = '2024-02'; ex(c)[0].end = '2024-02'; }).ok).toBe(true);
    });
    it('rejects an unknown kind', () => expect(bad(c => { ex(c)[0].kind = 'hobby'; })).toEqual({ ok: false, error: 'experience.entries[0].kind: must be one of: work, organization.' }));
    it('rejects duplicate ids', () => expect(bad(c => { ex(c).push({ ...ex(c)[0] }); })).toEqual({ ok: false, error: 'experience.entries[1].id: must be unique.' }));
    it('rejects a thirteenth entry', () => expect(bad(c => { c.experience.entries = Array.from({ length: 13 }, (_, i) => ({ ...ex(c)[0], id: `e${i}` })); })).toEqual({ ok: false, error: 'experience.entries: can have at most 12 items.' }));
    it('rejects a ninth duty', () => expect(bad(c => { ex(c)[0].duties = Array.from({ length: 9 }, () => 'x'); })).toEqual({ ok: false, error: 'experience.entries[0].duties: can have at most 8 items.' }));
    it('requires a degree', () => expect(bad(c => { c.education.entries[0].degree = ''; })).toEqual({ ok: false, error: 'education.entries[0].degree: is required.' }));
    it('rejects a seventh education entry', () => expect(bad(c => { c.education.entries = Array.from({ length: 7 }, (_, i) => ({ ...c.education.entries[0], id: `k${i}` })); })).toEqual({ ok: false, error: 'education.entries: can have at most 6 items.' }));
    it('rejects a logo photo that does not exist and accepts an empty one', () => {
      expect(bad(c => { ex(c)[0].logoPhotoId = 'ph-tidak-ada'; })).toEqual({ ok: false, error: 'experience.entries[0].logoPhotoId: photo not found.' });
      expect(bad(c => { c.education.entries[0].logoPhotoId = 'ph-tidak-ada'; })).toEqual({ ok: false, error: 'education.entries[0].logoPhotoId: photo not found.' });
      expect(bad(c => { ex(c)[0].logoPhotoId = ''; }).ok).toBe(true);
    });
    it('rejects a missing education section', () => expect(bad(c => { delete c.education; })).toEqual({ ok: false, error: 'education: must be an object.' }));
  });
  it('returns a rebuilt object, not the input', () => {
    const input = validContent();
    const r = validateContent(input);
    expect(r.ok && r.content).toEqual(input);
    expect(r.ok && r.content !== input && r.content.photos[0] !== input.photos[0]).toBe(true);
  });
});
