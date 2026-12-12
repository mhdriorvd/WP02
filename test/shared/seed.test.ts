// test/shared/seed.test.ts
import { it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { validateContent, photoVariantUrl } from '../../shared';
const seed = JSON.parse(readFileSync('public/content.json', 'utf8'));
it('seed is valid', () => expect(validateContent(seed)).toMatchObject({ ok: true }));
// Tes tambahan: seed tidak berubah saat melewati validator (tanpa spasi yang dipangkas dsb.).
it('seed is a validator fixed point', () => expect(validateContent(seed)).toEqual({ ok: true, content: seed }));
it('demo folder holds exactly the seed variants', () => {
  const expected = seed.photos.flatMap((p: any) => (['sm', 'md', 'lg'] as const).map((v) => photoVariantUrl(p, v, '').split('/').pop())).sort();
  expect(readdirSync('public/images/demo').sort()).toEqual(expected);
});
// PRD §14.2: foto asli menaikkan folder demo; batas lama 6 MB diganti ≤ 30 MB.
it('demo folder total ≤ 30 MB', () => {
  const total = readdirSync('public/images/demo').reduce((sum, f) => sum + statSync(`public/images/demo/${f}`).size, 0);
  expect(total).toBeLessThanOrEqual(30 * 1024 * 1024);
});
// Keputusan owner 2026-12-11: seed hanya berisi foto asli owner di kartu dan galeri (slot kosong dilewati), jadi
// minimum 24 foto marquee dari PRD §13 tidak berlaku lagi untuk seed ini.
it('seed meets the owner demo minimum: real photos in every card and no placeholder in the gallery', () => {
  expect(seed.work.series.length).toBeGreaterThanOrEqual(4);
  for (const s of seed.work.series) expect(seed.photos.filter((p: any) => p.seriesId === s.id).length).toBeGreaterThan(0);
  const marquee = seed.photos.filter((p: any) => p.inMarquee);
  expect(marquee.length).toBeGreaterThan(0);
  for (const p of marquee) expect(p.alt).not.toMatch(/^Placeholder/);
  expect(seed.services.packages.length).toBeGreaterThanOrEqual(3);
});
it('every variant file exists', () => {
  for (const p of seed.photos) for (const v of ['sm', 'md', 'lg'] as const)
    expect(existsSync('public' + photoVariantUrl(p, v, ''))).toBe(true);
});
it('seed has no passcode-like field', () => expect(JSON.stringify(seed)).not.toMatch(/passcode/i));

// Tes tambahan: kontrak id foto demo (Interfaces Task 4) dan keputusan owner, tidak ditetapkan tes plan.
it('demo photo ids, series and marquee flags match the plan interface', () => {
  // w/p/s/c = foto seri (nomor 01–06), g = foto galeri saja tanpa seri; hero, about, dan logo bukan bagian marquee.
  const seriesByLetter: Record<string, string | null> = { w: 'se-wedding', p: 'se-portrait', s: 'se-street', c: 'se-commercial', g: null };
  const ids = seed.photos.map((p: any) => p.id);
  expect(ids).toContain('ph-demo-hero01');
  expect(ids).toContain('ph-demo-about01');
  expect(new Set(ids).size).toBe(ids.length);
  for (const p of seed.photos) {
    expect(p.src).toBe(`/images/demo/${p.id}`);
    // Logo (Plan 4) juga bukan foto seri atau galeri; isinya diperiksa tes logo di bawah.
    if (p.id === 'ph-demo-hero01' || p.id === 'ph-demo-about01' || p.id.startsWith('ph-demo-logo-')) {
      expect(p.seriesId).toBeNull();
      expect(p.inMarquee).toBe(false);
      continue;
    }
    const match = /^ph-demo-([wpscg])(\d{2})$/.exec(p.id);
    expect(match, p.id).not.toBeNull();
    expect(p.seriesId).toBe(seriesByLetter[match![1]]);
    expect(p.inMarquee).toBe(true);
  }
});
it('demo has no highlighted package (owner decision 2026-12-09)', () =>
  expect(seed.services.packages.filter((p: any) => p.highlighted || p.highlightLabel !== '')).toEqual([]));

// Keputusan owner 2026-12-11 (hanya IT Support di BRI) diganti 2026-12-12: owner menambah Marketing Bisnis Mikro di BRI KC Stabat.
it('seed lists the BRI micro business marketing role, April to July 2026', () => {
  const entry = seed.experience.entries.find((e: any) => e.id === 'bri-marketing');
  expect(entry).toMatchObject({ kind: 'work', organization: 'PT Bank Rakyat Indonesia', location: 'Stabat branch', role: 'Micro Business Marketing', start: '2026-04', end: '2026-07' });
  expect(entry.duties).toHaveLength(4);
});
// Keputusan owner 2026-12-11: logo kampus dan kantor tidak ditampilkan (fitur logo tetap ada untuk CMS).
it('seed shows no logos', () => {
  for (const e of [...seed.experience.entries, ...seed.education.entries]) expect(e.logoPhotoId, e.id).toBe('');
  expect(seed.photos.filter((p: any) => p.id.startsWith('ph-demo-logo-'))).toEqual([]);
});
// Koreksi owner 2026-12-11: Teller SMBC "Medan Putri Hijau branch · Sept 2024 – Nov 2024 · 3 months".
it('seed SMBC teller runs Sep 2024 to Nov 2024, three months', async () => {
  const { formatDuration, formatPeriod, monthsInclusive } = await import('../../src/lib/timeline');
  const e = seed.experience.entries.find((x: any) => x.id === 'smbc-teller');
  expect(e.location).toBe('Medan Putri Hijau branch');
  expect(formatPeriod(e.start, e.end, 'en', 'Present')).toBe('Sep 2024 – Nov 2024');
  expect(formatDuration(monthsInclusive(e.start, e.end, new Date()), 'en')).toBe('3 months');
});
// Koreksi owner 2026-12-11: BTPN berakhir Agustus 2024, sebulan sebelum mulai di SMBC.
it('seed BTPN runs Mar 2020 to Aug 2024, four years six months', async () => {
  const { formatDuration, formatPeriod, monthsInclusive } = await import('../../src/lib/timeline');
  const e = seed.experience.entries.find((x: any) => x.id === 'btpn-back-office');
  expect(formatPeriod(e.start, e.end, 'en', 'Present')).toBe('Mar 2020 – Aug 2024');
  expect(formatDuration(monthsInclusive(e.start, e.end, new Date()), 'en')).toBe('4 years 6 months');
});
// Permintaan owner 2026-12-11: link CV ATS (Google Drive) dan LinkedIn diisi, About disamakan dengan Experience,
// footer tanpa kalimat "Photos on this site are placeholders".
it('seed links the CV ATS and LinkedIn the owner sent', () => {
  expect(seed.meta.cv).toEqual({ visible: true, url: 'https://drive.google.com/file/d/1mcgu220j6xip4lsxOJXRl4wTpvYOwCEk/view?usp=sharing' });
  expect(seed.contact.linkedinUrl).toBe('https://id.linkedin.com/in/mhdriorivalda');
});
it('seed About names the same employers and roles as Experience', () => {
  const about = seed.about.paragraphs[0];
  for (const e of seed.experience.entries.filter((x: any) => x.kind === 'work')) expect(about, e.id).toContain(e.organization);
  expect(about).not.toMatch(/Back Office Support|Bank BTPN|\bBRI\b/);
});
it('seed footer makes no claim about placeholder photos', () => expect(seed.meta.footerText).not.toMatch(/placeholder/i));
