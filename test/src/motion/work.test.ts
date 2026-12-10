import { describe, expect, it } from 'vitest';
import { scrollYForCard, shouldPinWork, tiltFor } from '../../../src/motion/work';

describe('shouldPinWork', () => {
  it('pins three or more series whose track is clearly wider than the screen', () => {
    expect(shouldPinWork(4, 2400, 1440)).toBe(true);
  });

  it('keeps the grid for one or two series', () => {
    expect(shouldPinWork(2, 3000, 1440)).toBe(false);
  });

  it('keeps the grid when the track barely overflows', () => {
    expect(shouldPinWork(4, 2000, 1440)).toBe(false);
  });
});

describe('scrollYForCard', () => {
  const base = { cardWidth: 400, trackWidth: 3000, viewportWidth: 1440, start: 1000, end: 2560 };

  it('stays at the start for the first card', () => {
    expect(scrollYForCard({ ...base, cardLeft: 0 })).toBe(1000);
  });

  it('stops at the end for the last card', () => {
    expect(scrollYForCard({ ...base, cardLeft: 2600 })).toBe(2560);
  });

  it('centres a card in the middle of the track', () => {
    expect(scrollYForCard({ ...base, cardLeft: 1300 })).toBe(1780);
  });
});

describe('tiltFor', () => {
  it('turns toward the pointer up to the maximum', () => {
    expect(tiltFor(0.5, 0, 5)).toEqual({ rotateX: 0, rotateY: 5 });
    expect(tiltFor(0, 0.5, 5)).toEqual({ rotateX: -5, rotateY: 0 });
  });

  it('rests flat with the pointer in the centre', () => {
    const flat = tiltFor(0, 0, 5);
    expect(flat.rotateX).toBeCloseTo(0);
    expect(flat.rotateY).toBeCloseTo(0);
  });
});
