import { describe, expect, it } from 'vitest';
import { introKind, introLimits, introTarget, stepCounter } from '../../../src/motion/intro';

describe('introKind', () => {
  it('plays the full intro on the first visit', () => {
    expect(introKind({ enabled: true, seen: false, mode: 'full' })).toBe('full');
    expect(introKind({ enabled: true, seen: false, mode: 'light' })).toBe('full');
  });

  it('plays only the short split on a repeat visit', () => {
    expect(introKind({ enabled: true, seen: true, mode: 'full' })).toBe('short');
  });

  it('skips the intro for reduced motion or when the owner turned it off', () => {
    expect(introKind({ enabled: true, seen: false, mode: 'reduced' })).toBe('none');
    expect(introKind({ enabled: false, seen: false, mode: 'full' })).toBe('none');
  });
});

describe('introTarget', () => {
  const limits = introLimits('full');

  it('rises no faster than the minimum duration allows', () => {
    expect(introTarget({ content: true, fonts: true, hero: true, elapsedMs: 400, limits })).toBe(40);
  });

  it('reaches 100 once every signal is ready and the minimum has passed', () => {
    expect(introTarget({ content: true, fonts: true, hero: true, elapsedMs: 1000, limits })).toBe(100);
  });

  it('finishes at the maximum even when nothing is ready', () => {
    expect(introTarget({ content: false, fonts: false, hero: false, elapsedMs: 2500, limits })).toBe(100);
  });

  it('follows the real signals', () => {
    expect(introTarget({ content: true, fonts: false, hero: false, elapsedMs: 1200, limits })).toBe(34);
  });

  it('is shorter on touch and small screens', () => {
    expect(introLimits('light')).toEqual({ minMs: 1000, maxMs: 2000 });
    expect(introTarget({ content: false, fonts: false, hero: false, elapsedMs: 2000, limits: introLimits('light') })).toBe(100);
  });
});

describe('stepCounter', () => {
  it('eases toward the target', () => {
    expect(stepCounter(0, 100)).toBe(12);
  });

  it('snaps when it is close enough', () => {
    expect(stepCounter(99.7, 100)).toBe(100);
  });
});
