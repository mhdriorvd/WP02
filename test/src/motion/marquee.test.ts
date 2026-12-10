import { describe, expect, it } from 'vitest';
import { MARQUEE_SPEED, MOBILE_SPEED_FACTOR, copiesNeeded, skewFor, velocityBoost, wrapOffset } from '../../../src/motion/marquee';

describe('marquee', () => {
  it('has the documented speeds', () => {
    expect(MARQUEE_SPEED).toEqual({ slow: 34, medium: 52 });
    expect(MOBILE_SPEED_FACTOR).toBe(0.7);
  });

  it('makes enough copies to cover twice the viewport, and none for an empty set', () => {
    expect(copiesNeeded(3000, 1440)).toBe(2);
    expect(copiesNeeded(1000, 1440)).toBe(3);
    expect(copiesNeeded(0, 1440)).toBe(0);
  });

  it('wraps the offset into (-setWidth, 0]', () => {
    expect(wrapOffset(-3100, 3000)).toBe(-100);
    expect(wrapOffset(50, 3000)).toBe(-2950);
    expect(wrapOffset(-3000, 3000)).toBe(0);
    expect(wrapOffset(0, 3000)).toBe(0);
  });

  it('boosts the speed with scroll velocity, up to six times', () => {
    expect(velocityBoost(0)).toBe(1);
    expect(velocityBoost(3500)).toBe(6);
    expect(velocityBoost(-350)).toBe(2);
  });

  it('skews against the scroll direction within the limit', () => {
    expect(skewFor(-2000, 6)).toBe(6);
    expect(skewFor(500, 6)).toBe(-2);
    expect(skewFor(5000, 3)).toBe(-3);
  });
});
