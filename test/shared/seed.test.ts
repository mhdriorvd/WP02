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

// Plan 4 (keputusan owner 2026-12-11): di BRI hanya peran IT Support yang tampil; logo dari demo-source/logo-<id>.
it('seed never mentions the BRI marketing role', () => expect(JSON.stringify(seed)).not.toMatch(/marketing|stabat/i));
it('logos point at photos outside the gallery and the cards', () => {
  const entries = [...seed.experience.entries, ...seed.education.entries];
  const logo = (id: string) => entries.find((e: any) => e.id === id).logoPhotoId;
  for (const id of ['berca-it-support', 'bri-it-support', 'smbc-teller', 'btpn-back-office', 'potensi-utama']) {
    const photo = seed.photos.find((p: any) => p.id === logo(id));
    expect(photo, id).toMatchObject({ id: `ph-demo-logo-${id}`, seriesId: null, inMarquee: false });
  }
  for (const id of ['centra-mitra-remaja', 'pmr-070', 'smk-tritech']) expect(logo(id), id).toBe('');
});
