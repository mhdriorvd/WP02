// test/shared/accents.test.ts
import { it, expect } from 'vitest';
import { ACCENT_PRESETS, contrastRatio } from '../../shared';
for (const [id, p] of Object.entries(ACCENT_PRESETS)) {
  it(`${id} contrast >= 4.5 on #0E0E0E and #151515`, () => {
    expect(contrastRatio(p.hex, '#0E0E0E')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.hex, '#151515')).toBeGreaterThanOrEqual(4.5);
  });
}
it('dark red fails (guards the test itself)', () => expect(contrastRatio('#E0482F', '#151515')).toBeLessThan(4.5));

// Tes tambahan: urutan preset mengikuti ACCENT_IDS (urutan kartu di CMS), format hex, dan rumus WCAG.
import { ACCENT_IDS, HEX_RE } from '../../shared';
it('has one #RRGGBB preset per accent id, in ACCENT_IDS order', () => {
  expect(Object.keys(ACCENT_PRESETS)).toEqual(ACCENT_IDS);
  for (const p of Object.values(ACCENT_PRESETS)) expect(p.hex).toMatch(HEX_RE);
});
it('contrastRatio follows the WCAG formula and is symmetric', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 10);
  expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 10);
  expect(contrastRatio('#777777', '#777777')).toBe(1);
});
