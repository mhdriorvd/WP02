import { test as base, expect } from '@playwright/test';

/** Modul kartu lanyard (three.js + WebGL) di server dev. */
const LANYARD_MODULE = /\/src\/components\/HeroLanyard\.tsx/;

/**
 * `test` untuk semua spec e2e. Chromium headless di sini merender WebGL tanpa GPU: memasang kartu lanyard (kompilasi
 * shader dan peta lingkungan) membekukan halaman ±9 s, dan di beberapa worker sekaligus membuat tes lain kehabisan
 * waktu. Kecuali spec yang memilih `realLanyard`, modul kartunya diganti komponen kosong. Slot dan tata letaknya
 * (kotak di kanan, nama yang menyempit) tetap sama.
 */
export const test = base.extend<{ realLanyard: boolean }>({
  realLanyard: [false, { option: true }],
  page: async ({ page, realLanyard }, use) => {
    if (!realLanyard) {
      await page.route(LANYARD_MODULE, (route) =>
        route.fulfill({ contentType: 'text/javascript', body: 'export default function HeroLanyard() { return null; }' }),
      );
    }
    await use(page);
  },
});

export { expect };
