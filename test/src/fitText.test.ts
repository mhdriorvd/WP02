import { describe, it, expect } from 'vitest';
import { fitFontSize } from '../../src/lib/fitText';

describe('fitFontSize', () => {
  it('scales the reference size so the widest line fills the space', () => {
    expect(fitFontSize(800, 100, 400, 40, 320)).toBe(50);
  });

  it('stays within the minimum and maximum', () => {
    expect(fitFontSize(2000, 100, 360, 40, 320)).toBe(40);
    expect(fitFontSize(200, 100, 1400, 40, 320)).toBe(320);
  });

  it('rounds down to half a pixel so the line never overflows', () => {
    expect(fitFontSize(300, 100, 400, 40, 320)).toBe(133);
    expect(fitFontSize(300, 100, 401, 40, 320)).toBe(133.5);
  });

  it('falls back to the maximum when nothing could be measured', () => {
    expect(fitFontSize(0, 100, 400, 40, 320)).toBe(320);
  });
});
