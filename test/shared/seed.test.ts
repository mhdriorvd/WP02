// test/shared/seed.test.ts
import { it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { validateContent, photoVariantUrl } from '../../shared';
const seed = JSON.parse(readFileSync('public/content.json', 'utf8'));
it('seed is valid', () => expect(validateContent(seed)).toMatchObject({ ok: true }));
it('seed meets acceptance demo minimum (PRD §13)', () => {
  expect(seed.work.series.length).toBeGreaterThanOrEqual(4);
  expect(seed.photos.filter((p: any) => p.inMarquee).length).toBeGreaterThanOrEqual(24);
  expect(seed.services.packages.length).toBeGreaterThanOrEqual(3);
});
it('every variant file exists', () => {
  for (const p of seed.photos) for (const v of ['sm', 'md', 'lg'] as const)
    expect(existsSync('public' + photoVariantUrl(p, v, ''))).toBe(true);
});
it('seed has no passcode-like field', () => expect(JSON.stringify(seed)).not.toMatch(/passcode/i));

// Tes tambahan: kontrak id foto demo (Interfaces Task 4) dan keputusan owner, tidak ditetapkan tes plan.
it('demo photo ids, series and marquee flags match the plan interface', () => {
  const seriesByLetter: Record<string, string> = { w: 'se-wedding', p: 'se-portrait', s: 'se-street', c: 'se-commercial' };
  const expected = new Map<string, string | null>([['ph-demo-hero01', null], ['ph-demo-about01', null]]);
  for (const [letter, seriesId] of Object.entries(seriesByLetter))
    for (let i = 1; i <= 6; i++) expected.set(`ph-demo-${letter}0${i}`, seriesId);
  expect(seed.photos.map((p: any) => p.id).sort()).toEqual([...expected.keys()].sort());
  for (const p of seed.photos) {
    expect(p.src).toBe(`/images/demo/${p.id}`);
    expect(p.seriesId).toBe(expected.get(p.id));
    expect(p.inMarquee).toBe(p.seriesId !== null);
  }
});
it('demo has no highlighted package (owner decision 2026-12-09)', () =>
  expect(seed.services.packages.filter((p: any) => p.highlighted || p.highlightLabel !== '')).toEqual([]));
