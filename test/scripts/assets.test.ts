import { it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';

it('self-hosted woff2 fonts total ≤ 120 KB (PRD §13.1)', () => {
  const files = readdirSync('public/fonts').filter((f) => f.endsWith('.woff2'));
  expect(files.length).toBeGreaterThan(0);
  const total = files.reduce((sum, f) => sum + statSync(`public/fonts/${f}`).size, 0);
  expect(total).toBeLessThanOrEqual(120 * 1024);
});

it('fonts.css declares metric-adjusted fallback', () => {
  const css = readFileSync('src/styles/fonts.css', 'utf8');
  expect(css).toMatch(/size-adjust: \d/);
  expect(css).toContain("font-family: 'Archivo Fallback'");
});

it('grain tile exists and is ≤ 15 KB (PRD §9.11)', () => {
  expect(statSync('public/textures/grain.webp').size).toBeLessThanOrEqual(15 * 1024);
});
