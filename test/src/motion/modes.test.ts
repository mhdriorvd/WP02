import { describe, expect, it } from 'vitest';
import { currentMotionMode, motionModeFrom } from '../../../src/motion/modes';

describe('motionModeFrom', () => {
  it('is full only on a wide screen with a fine pointer', () => {
    expect(motionModeFrom({ wide: true, finePointer: true, reduced: false })).toBe('full');
  });

  it('is light on touch or narrow screens', () => {
    expect(motionModeFrom({ wide: true, finePointer: false, reduced: false })).toBe('light');
    expect(motionModeFrom({ wide: false, finePointer: true, reduced: false })).toBe('light');
    expect(motionModeFrom({ wide: false, finePointer: false, reduced: false })).toBe('light');
  });

  it('is reduced whenever the user asks for less motion', () => {
    expect(motionModeFrom({ wide: true, finePointer: true, reduced: true })).toBe('reduced');
    expect(motionModeFrom({ wide: false, finePointer: false, reduced: true })).toBe('reduced');
  });
});

describe('currentMotionMode', () => {
  it('is reduced without matchMedia', () => {
    expect(currentMotionMode({} as Window)).toBe('reduced');
  });

  it('reads the three media conditions', () => {
    const win = {
      matchMedia: (query: string) => ({ matches: !query.includes('prefers-reduced-motion') }),
    } as unknown as Window;
    expect(currentMotionMode(win)).toBe('full');
  });
});
