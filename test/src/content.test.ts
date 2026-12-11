import { it, expect, describe } from 'vitest';
import { validateContent, type PortfolioContent } from '../../shared';
import {
  contactActions,
  fillTokens,
  firstName,
  formatCounter,
  formatStat,
  gallerySizes,
  marqueePhotos,
  navItems,
  quickFormMessage,
  resolveCta,
  rowCount,
  sectionNumber,
  socialDisplayName,
  seriesWithPhotos,
  splitRows,
  visibleSections,
  whatsappUrl,
} from '../../src/lib/content';
import { maxContent, minContent, seedContent, templateContent } from '../fixtures/content';
import { UI_TEXT } from '../../src/lib/uiText';

const NAV = UI_TEXT.id.nav;

function withContact(patch: Partial<PortfolioContent['contact']>, visible = true): PortfolioContent {
  const c = templateContent();
  c.contact = { ...c.contact, ...patch, visible };
  return c;
}

describe('fixtures', () => {
  it('max and min content pass the validator', () => {
    expect(validateContent(maxContent())).toMatchObject({ ok: true });
    expect(validateContent(minContent())).toMatchObject({ ok: true });
  });
});

describe('series and sections', () => {
  it('skips series without photos and ignores a cover from another series', () => {
    const c = templateContent();
    c.work.series[0].coverPhotoId = 'ph-demo-p01';
    for (const p of c.photos) if (p.seriesId === 'se-street') p.seriesId = null;
    const entries = seriesWithPhotos(c);
    const expected = c.work.series.map((s) => s.id).filter((id) => id !== 'se-street');
    expect(expected).toHaveLength(3);
    expect(entries.map((e) => e.series.id)).toEqual(expected);
    expect(entries[0].cover.id).toBe('ph-demo-w01');
  });

  it('shows every section for the seed and hides empty ones', () => {
    expect(visibleSections(templateContent())).toEqual(['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact']);
    const noEntries = templateContent();
    noEntries.experience.entries = [];
    expect(visibleSections(noEntries)).not.toContain('experience');
    expect(navItems(noEntries, NAV).map((n) => n.id)).not.toContain('experience');
    const noSeries = templateContent();
    for (const p of noSeries.photos) p.seriesId = null;
    expect(visibleSections(noSeries)).not.toContain('work');
    const noMarquee = templateContent();
    for (const p of noMarquee.photos) p.inMarquee = false;
    expect(marqueePhotos(noMarquee)).toEqual([]);
    expect(visibleSections(noMarquee)).not.toContain('gallery');
    expect(visibleSections(minContent())).toEqual(['contact']);
  });

  it('numbers chapters from the hero and orders the menu like the page (Plan 4)', () => {
    expect(sectionNumber(templateContent(), 'home')).toBe('01 / 08');
    expect(sectionNumber(templateContent(), 'gallery')).toBe('06 / 08');
    expect(sectionNumber(minContent(), 'contact')).toBe('02 / 02');
    expect(navItems(templateContent(), NAV).map((n) => n.id)).toEqual(['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact']);
    expect(navItems(minContent(), NAV)).toEqual([{ id: 'contact', href: '#contact', label: 'Kontak' }]);
  });

  it('takes menu labels from the section labels, falling back to the UI text', () => {
    const items = navItems(seedContent(), NAV);
    expect(items.find((n) => n.id === 'work')?.label).toBe('Skills');
    const blank = seedContent();
    blank.work.label = '  ';
    expect(navItems(blank, NAV).find((n) => n.id === 'work')?.label).toBe(NAV.work);
  });
});

describe('tokens and links', () => {
  it('fills {year} and {name} and leaves other tokens', () => {
    expect(fillTokens('© {year} {name} {x}', { year: 2027, name: 'Raka' })).toBe('© 2027 Raka {x}');
  });

  it('takes the first name, skipping leading initials', () => {
    expect(firstName('Raka Pradipta')).toBe('Raka');
    expect(firstName('M. Rio Rivalda')).toBe('Rio');
    expect(firstName('  A. B. Santoso ')).toBe('Santoso');
    expect(firstName('M.')).toBe('M.');
    expect(firstName('')).toBe('');
  });

  it('builds WhatsApp links only for valid numbers', () => {
    expect(whatsappUrl('6281234567890', 'Halo Raka')).toBe('https://wa.me/6281234567890?text=Halo%20Raka');
    expect(whatsappUrl('6281234567890', '')).toBe('https://wa.me/6281234567890');
    expect(whatsappUrl('', 'x')).toBe('');
    expect(whatsappUrl('081234', 'x')).toBe('');
  });

  it('contact actions never produce empty wa.me or mailto links', () => {
    const none = contactActions(withContact({ whatsappNumber: '', email: '', instagramHandle: '', instagramUrl: '' }));
    expect(none).toEqual({ whatsapp: '', email: '', instagram: '' });
    const seed = contactActions(seedContent());
    expect(seed.whatsapp).toMatch(/^https:\/\/wa\.me\/6281200000000\?text=Hi%20Rio/);
    // Permintaan owner 2026-12-11: tombol kedua hero langsung ke Instagram @mhdriorvd.
    expect(seed.instagram).toBe('https://www.instagram.com/mhdriorvd/');
    expect(contactActions(withContact({ instagramHandle: 'contoh.demo' })).instagram).toBe('https://www.instagram.com/contoh.demo/');
  });

  it('sends an Instagram CTA to the profile, else down the contact chain', () => {
    expect(resolveCta('instagram', withContact({ instagramHandle: 'contoh.demo' }))).toEqual({
      href: 'https://www.instagram.com/contoh.demo/',
      external: true,
    });
    expect(resolveCta('instagram', withContact({ instagramHandle: '', instagramUrl: '', whatsappNumber: '', email: '' }))).toEqual({
      href: '#contact',
      external: false,
    });
  });

  it('sends a CV CTA to a safe, visible CV link only', () => {
    const c = templateContent();
    c.meta.cv = { visible: true, url: 'https://contoh.com/cv.pdf' };
    expect(resolveCta('cv', c)).toEqual({ href: 'https://contoh.com/cv.pdf', external: true });
    c.meta.cv = { visible: false, url: 'https://contoh.com/cv.pdf' };
    expect(resolveCta('cv', c)).toBeNull();
    c.meta.cv = { visible: true, url: 'javascript:alert(1)' };
    expect(resolveCta('cv', c)).toBeNull();
  });

  it('resolves CTAs with the contact fallback chain', () => {
    const empty = { whatsappNumber: '', email: '' };
    expect(resolveCta('whatsapp', withContact(empty))).toEqual({ href: '#contact', external: false });
    expect(resolveCta('whatsapp', withContact(empty, false))).toBeNull();
    expect(resolveCta('contact', withContact({ whatsappNumber: '', email: 'a@b.co' }, false))).toEqual({
      href: 'mailto:a@b.co',
      external: false,
    });
    expect(resolveCta('contact', templateContent())).toEqual({ href: '#contact', external: false });
    expect(resolveCta('whatsapp', templateContent())?.external).toBe(true);
    const workHidden = templateContent();
    workHidden.work.visible = false;
    expect(resolveCta('work', workHidden)).toBeNull();
    for (const target of ['work', 'contact', 'whatsapp', 'instagram', 'cv'] as const)
      for (const c of [withContact(empty), withContact(empty, false), minContent()]) {
        const href = resolveCta(target, c)?.href ?? '';
        expect(href).not.toMatch(/^https:\/\/wa\.me\/(\?|$)/);
        expect(href).not.toBe('mailto:');
      }
  });
});

describe('gallery rows', () => {
  it('counts rows by photo count and device', () => {
    expect(rowCount(3, 24, false)).toBe(3);
    expect(rowCount(3, 24, true)).toBe(2);
    expect(rowCount(3, 5, false)).toBe(1);
    expect(rowCount(2, 0, false)).toBe(0);
  });

  it('splits photos round-robin', () => {
    const rows = splitRows([1, 2, 3, 4, 5, 6, 7], 3);
    expect(rows.map((r) => r.length)).toEqual([3, 2, 2]);
    expect(rows[0]).toEqual([1, 4, 7]);
    expect(splitRows([1, 2], 0)).toEqual([]);
  });

  it('sizes gallery images from the tallest row height', () => {
    expect(gallerySizes({ w: 2400, h: 1600 })).toBe('(max-width: 767px) 255px, 480px');
  });
});

describe('formatting', () => {
  it('formats stats per language with the suffix rule', () => {
    expect(formatStat({ value: 1200, suffix: '+' }, 'id')).toBe('1.200+');
    expect(formatStat({ value: 8, suffix: 'th' }, 'id')).toBe('8 th');
    expect(formatStat({ value: 1200, suffix: '+' }, 'en')).toBe('1,200+');
    expect(formatStat({ value: 7, suffix: '' }, 'id')).toBe('7');
  });

  it('formats viewer counters with two digits', () => {
    expect(formatCounter(6, 24)).toBe('07 / 24');
    expect(formatCounter(0, 3)).toBe('01 / 03');
  });

  it('composes the quick form message from filled fields only', () => {
    const msg = quickFormMessage({ name: 'Dimas', eventType: 'Prewedding', date: '', location: 'Bandung' }, templateContent(), 'id');
    expect(msg).toContain('Halo Rio');
    expect(msg).toContain('Nama: Dimas');
    expect(msg).toContain('Lokasi: Bandung');
    expect(msg).not.toContain('Tanggal:');
  });
});

// Permintaan owner 2026-12-11: semua kanal di Kontak tampil sama; nilainya nama profil yang terbaca, bukan URL.
describe('social display names', () => {
  it('reads a short profile name from each kind of link', () => {
    expect(socialDisplayName('linkedin', 'https://id.linkedin.com/in/mhdriorivalda')).toBe('mhdriorivalda');
    expect(socialDisplayName('linkedin', 'https://www.linkedin.com/in/raka-demo/')).toBe('raka-demo');
    expect(socialDisplayName('website', 'https://www.raka.my.id/portfolio')).toBe('raka.my.id');
    expect(socialDisplayName('tiktok', 'https://www.tiktok.com/@raka.demo')).toBe('@raka.demo');
    expect(socialDisplayName('youtube', 'https://www.youtube.com/@rakademo/videos')).toBe('@rakademo');
  });
  it('falls back to the service name when the link has no readable name', () => {
    expect(socialDisplayName('linkedin', 'https://www.linkedin.com/company/')).toBe('LinkedIn');
    expect(socialDisplayName('youtube', 'https://www.youtube.com/channel/UC123')).toBe('YouTube');
    expect(socialDisplayName('tiktok', 'not a url')).toBe('TikTok');
  });
});
