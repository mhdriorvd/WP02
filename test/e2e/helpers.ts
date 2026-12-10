import { expect, type Page } from '@playwright/test';
import type { PortfolioContent } from '../../shared';
import { seedContent } from '../fixtures/content';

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

/** Lebar dokumen melebihi viewport (geser ke samping), dalam px. */
export function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/**
 * Preloader selesai (atau tidak ada): `html[data-intro="done"]`. Intro maksimal 2,5 s ditambah sekitar 1,5 s panel
 * keluar; dev server yang melayani beberapa worker sekaligus bisa menunda mulainya beberapa detik.
 */
export async function waitForIntro(page: Page): Promise<void> {
  await expect(page.locator('html[data-intro="done"]')).toBeAttached({ timeout: 10_000 });
}

/** Buka `/` di lebar tertentu dengan konten tertentu, lalu tunggu intro selesai. */
export async function openPage(page: Page, width: number, content: PortfolioContent = seedContent()): Promise<void> {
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
