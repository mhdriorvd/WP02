import type { Page } from '@playwright/test';
import type { PortfolioContent } from '../../shared';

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
