// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { HeroLanyardSlot } from '../../src/components/HeroLanyardSlot';
import { LANYARD_QUERY, lanyardCard } from '../../src/lib/lanyard';
import { composeLanyardArt } from '../../src/lib/lanyardArt';
import { resetIntroForTests } from '../../src/motion/introState';
import { templateContent } from '../fixtures/content';

vi.mock('../../src/components/HeroLanyard', () => ({ default: () => null }));
vi.mock('../../src/lib/lanyardArt', () => ({
  composeLanyardArt: vi.fn(async () => ({ face: 'blob:face', strap: undefined })),
  releaseLanyardArt: vi.fn(),
}));

beforeEach(() => {
  resetIntroForTests();
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === LANYARD_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.mocked(composeLanyardArt).mockClear();
});

describe('HeroLanyardSlot', () => {
  // Terukur 2026-12-11: melukis kartu selama preloader menaikkan TBT Lighthouse desktop dari 15 ke 119 ms.
  it('paints the card art only once the intro is over, not while it plays', async () => {
    const card = lanyardCard(templateContent());
    expect(card).not.toBeNull();
    render(<HeroLanyardSlot card={card} introEnabled imageBaseUrl="" brand="Portfolio" className="" />);
    // jsdom tanpa dukungan gerak: intro langsung `done`, kartu menunggu reveal nama (800 ms).
    await act(async () => {
      vi.advanceTimersByTime(799);
    });
    expect(composeLanyardArt).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(composeLanyardArt).toHaveBeenCalledTimes(1);
  });
});
