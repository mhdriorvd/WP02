// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { templateContent } from '../fixtures/content';

/** matchMedia palsu untuk desktop penuh: semua kondisi cocok kecuali reduced motion. */
function fullMotionMatchMedia(query: string) {
  return {
    matches: !query.includes('prefers-reduced-motion: reduce'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  };
}

/** Modul gerak membaca dukungan matchMedia saat diimpor, jadi setiap tes memuat ulang modulnya. */
async function renderPreloader() {
  const { Preloader } = await import('../../src/components/Preloader');
  const { SiteProvider } = await import('../../src/components/SiteContext');
  return render(
    <SiteProvider content={templateContent()} config={{ imageBaseUrl: '', templateVersion: 'test', supportContact: '' }}>
      <Preloader />
    </SiteProvider>,
  );
}

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
  delete document.documentElement.dataset.intro;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Preloader', () => {
  it('covers the page on the first visit, hidden from screen readers except one status line', async () => {
    vi.stubGlobal('matchMedia', fullMotionMatchMedia);
    const { container } = await renderPreloader();
    const overlay = container.querySelector('div.fixed');
    expect(overlay?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(document.documentElement.dataset.intro).toBe('running');
  });

  it('is not shown without motion support, and the page counts as ready', async () => {
    const { container } = await renderPreloader();
    expect(container.querySelector('div.fixed')).toBeNull();
    expect(document.documentElement.dataset.intro).toBe('done');
  });

  it('is not part of /admin', async () => {
    vi.stubGlobal('matchMedia', fullMotionMatchMedia);
    window.history.pushState(null, '', '/admin');
    try {
      const { App } = await import('../../src/App');
      const { container } = render(<App initialContent={templateContent()} />);
      expect(container.querySelector('div.fixed')).toBeNull();
    } finally {
      window.history.pushState(null, '', '/');
    }
  });
});
