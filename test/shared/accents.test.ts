// test/shared/accents.test.ts
import { it, expect } from 'vitest';
import { ACCENT_PRESETS, ACCENT_IDS, HEX_RE, contrastRatio } from '../../shared';
for (const [id, p] of Object.entries(ACCENT_PRESETS)) {
  it(`${id} contrast >= 4.5 on #0E0E0E and #151515`, () => {
    expect(contrastRatio(p.hex, '#0E0E0E')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.hex, '#151515')).toBeGreaterThanOrEqual(4.5);
  });
}
it('dark red fails on both backgrounds (guards the test itself)', () => {
  expect(contrastRatio('#C0392B', '#0E0E0E')).toBeLessThan(4.5); // 3,55
  expect(contrastRatio('#C0392B', '#151515')).toBeLessThan(4.5); // 3,36
});

// Tes tambahan: urutan preset mengikuti ACCENT_IDS (urutan kartu di CMS), format hex, dan rumus WCAG.
it('has one #RRGGBB preset per accent id, in ACCENT_IDS order', () => {
  expect(Object.keys(ACCENT_PRESETS)).toEqual(ACCENT_IDS);
  for (const p of Object.values(ACCENT_PRESETS)) expect(p.hex).toMatch(HEX_RE);
});
// Nilai acuan di sekitar ambang 4,5 menangkap rumus yang salah (linear atau gamma 2.2), bukan hanya titik ujung.
it('pins WCAG reference values around the 4.5 threshold', () => {
  expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 10);
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 10);
  expect(contrastRatio('#777777', '#777777')).toBe(1);
});
