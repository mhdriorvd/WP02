// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const lenisInstances: { stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[] = [];
vi.mock('lenis', () => ({
  default: class {
    stop = vi.fn();
    start = vi.fn();
    on = vi.fn();
    off = vi.fn();
    raf = vi.fn();
    destroy = vi.fn();
    scrollTo = vi.fn();
    constructor() {
      lenisInstances.push(this);
    }
  },
}));

import { initSmoothScroll, isScrollPaused, pauseScroll } from '../../../src/motion/smoothScroll';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pauseScroll', () => {
  it('stays paused until every lock is released', () => {
    const releaseA = pauseScroll();
    const releaseB = pauseScroll();
    releaseA();
    expect(isScrollPaused()).toBe(true);
    releaseB();
    expect(isScrollPaused()).toBe(false);
  });

  it('ignores a second call to the same release', () => {
    const releaseA = pauseScroll();
    releaseA();
    releaseA();
    const releaseB = pauseScroll();
    expect(isScrollPaused()).toBe(true);
    releaseB();
    expect(isScrollPaused()).toBe(false);
  });
});

describe('initSmoothScroll', () => {
  it('creates nothing without matchMedia (reduced motion)', () => {
    const before = lenisInstances.length;
    initSmoothScroll()();
    expect(lenisInstances.length).toBe(before);
  });

  it('stops and restarts Lenis with the lock', () => {
    vi.stubGlobal('ResizeObserver', class {});
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const destroy = initSmoothScroll();
    const lenis = lenisInstances.at(-1)!;
    const release = pauseScroll();
    expect(lenis.stop).toHaveBeenCalledTimes(1);
    release();
    expect(lenis.start).toHaveBeenCalledTimes(1);
    destroy();
  });
});
