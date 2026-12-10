// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import type { MotionMode } from '../../../src/motion/modes';

/** matchMedia palsu: `matching` berisi potongan query yang dianggap cocok. */
function fakeMatchMedia(matching: string[]) {
  return (query: string) => ({
    matches: matching.some((part) => query.includes(part)),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

/** Modul gerak membaca dukungan matchMedia saat diimpor, jadi setiap tes memuat ulang modulnya. */
async function renderWithMotion(setup: (mode: MotionMode) => void | (() => void)) {
  const { useMotion } = await import('../../../src/motion/useMotion');
  function Probe() {
    const ref = useRef<HTMLDivElement>(null);
    useMotion(ref, setup, []);
    return <div ref={ref} />;
  }
  return render(<Probe />);
}

beforeEach(() => vi.resetModules());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useMotion', () => {
  it('runs the light setup on a phone, where none of the base conditions match', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(['all']));
    const setup = vi.fn();
    await renderWithMotion(setup);
    expect(setup).toHaveBeenCalledWith('light', expect.anything());
  });

  it('runs the full setup on a wide screen with a fine pointer', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(['all', 'min-width: 1024px', 'hover: hover']));
    const setup = vi.fn();
    await renderWithMotion(setup);
    expect(setup).toHaveBeenCalledWith('full', expect.anything());
  });

  it('does nothing without matchMedia', async () => {
    const setup = vi.fn();
    await renderWithMotion(setup);
    expect(setup).not.toHaveBeenCalled();
  });
});
