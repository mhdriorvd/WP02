import { expect, type Locator, type Page } from '@playwright/test';
import type { PortfolioContent } from '../../shared';
import { templateContent } from '../fixtures/content';

/**
 * Ganti konten inline halaman `/` dengan `content`: HTML asli diambil dari Worker dev, lalu isi
 * `<script id="cms-content">` ditukar. Escaping `<` sama dengan `safeJson` di Worker.
 */
export async function withContent(page: Page, content: PortfolioContent): Promise<void> {
  await page.route(
    (url) => url.pathname === '/',
    async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      const json = JSON.stringify(content).replace(/</g, '\\u003c');
      const body = html.replace(
        /(<script type="application\/json" id="cms-content">)[\s\S]*?(<\/script>)/,
        (_, open: string, close: string) => `${open}${json}${close}`,
      );
      if (body === html) throw new Error('cms-content tidak ditemukan di HTML');
      await route.fulfill({ response, body });
    },
  );
}

/**
 * Pesan konsol milik server dev, bukan halaman: koneksi HMR Vite, dan sejak 2026-12-11 juga "Failed to send error
 * to Vite server". Chromium kini memblokir WebSocket HMR pada halaman yang HTML-nya diganti `withContent`
 * (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS), lalu klien Vite gagal meneruskan log ke server. Terbukti juga
 * terjadi di commit d435c64 sebelum lanyard.
 */
export function isDevServerNoise(text: string): boolean {
  return /WebSocket|ws:\/\/|Vite server/.test(text);
}

/** Lebar dokumen melebihi viewport (geser ke samping), dalam px. */
export function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/**
 * Preloader selesai (atau tidak ada): `html[data-intro="done"]`. Intro maksimal 2,5 s ditambah sekitar 1,5 s panel
 * keluar (terukur 4,4 s). Dev server yang melayani beberapa worker sekaligus, ditambah kartu lanyard WebGL tanpa GPU
 * di worker lain (lanyard.spec.ts), bisa menundanya lebih dari 10 s.
 */
export async function waitForIntro(page: Page): Promise<void> {
  await expect(page.locator('html[data-intro="done"]')).toBeAttached({ timeout: 20_000 });
}

/** Buka `/` di lebar tertentu dengan konten tertentu, lalu tunggu intro selesai. */
export async function openPage(page: Page, width: number, content: PortfolioContent = templateContent()): Promise<void> {
  await page.setViewportSize({ width, height: width < 768 ? 780 : 900 });
  await withContent(page, content);
  await page.goto('/');
  await waitForIntro(page);
}

/** Gulir ke posisi halaman lalu beri waktu satu-dua frame untuk scrub dan observer. */
export async function scrollToY(page: Page, y: number): Promise<void> {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(150);
}

/**
 * Foto Galeri yang bisa diklik: marquee dijeda dulu (elemen yang terus bergerak tidak pernah "stabil" bagi
 * Playwright), lalu dipilih tombol foto ke-`nth` yang utuh di layar. Tanpa marquee (reduced motion) ini tombol ke-`nth`.
 */
export async function galleryPhoto(page: Page, nth = 0): Promise<Locator> {
  const gallery = page.locator('#gallery');
  await gallery.locator('[data-gallery-row]').first().scrollIntoViewIfNeeded();
  const pause = gallery.locator('button[aria-pressed]');
  if ((await pause.count()) > 0 && (await pause.getAttribute('aria-pressed')) === 'false') await pause.click();
  await page.evaluate((n) => {
    const inView = [...document.querySelectorAll<HTMLElement>('#gallery li button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
    });
    document.querySelector('[data-test-photo]')?.removeAttribute('data-test-photo');
    inView[Math.min(n, inView.length - 1)]?.setAttribute('data-test-photo', '');
  }, nth);
  return page.locator('[data-test-photo]');
}
