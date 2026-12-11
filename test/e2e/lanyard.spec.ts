import { type Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { horizontalOverflow, openPage } from './helpers';

// Permintaan owner 2026-12-11: kartu lanyard berfoto potret About yang bisa digerakkan, di sisi kanan hero (desktop).

/**
 * Titik di kanvas tempat kursor berubah menjadi `grab`, yaitu di atas kartu; null bila kartunya tidak ada.
 * Tanpa GPU satu titik makan lebih dari satu detik, jadi titik dicoba dari tempat kartu biasanya tergantung
 * (sedikit kiri dari tengah, dua pertiga ke bawah) lalu melebar keluar.
 */
async function findCard(page: Page): Promise<{ x: number; y: number } | null> {
  const slot = page.getByTestId('lanyard');
  const box = await slot.boundingBox();
  if (!box) return null;
  const points: { x: number; y: number; d: number }[] = [];
  for (const fx of [0.25, 0.33, 0.41, 0.5, 0.58, 0.66]) {
    for (const fy of [0.45, 0.55, 0.65, 0.75]) points.push({ x: fx, y: fy, d: Math.hypot(fx - 0.43, fy - 0.62) });
  }
  points.sort((a, b) => a.d - b.d);
  for (const point of points) {
    const x = box.x + box.width * point.x;
    const y = box.y + box.height * point.y;
    await page.mouse.move(x, y);
    // Chromium mengirim pointermove bersama frame animasi; tunggu dua frame sebelum membaca kursor.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    if ((await slot.locator('canvas').evaluate((c: HTMLCanvasElement) => c.style.cursor)) === 'grab') return { x, y };
  }
  return null;
}

/** Teks tautan paling atas di tengah sebuah elemen: memastikan tidak ada lapisan (kanvas) yang menutupinya. */
function linkAtCenter(page: Page, name: string) {
  return page.getByRole('link', { name, exact: true }).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('a')?.textContent ?? null;
  });
}

test.describe('hero lanyard', () => {
  // Tanpa GPU dan tanpa cache, three.js di server dev plus kompilasi shader bisa makan ±20 s setelah intro.
  test.describe.configure({ timeout: 120_000 });
  // Kartu sungguhan (three.js + WebGL), bukan komponen kosong dari fixtures.ts.
  test.use({ realLanyard: true });

  test('hangs the photo card on the right of the hero, clear of the name and the hero links', async ({ page }) => {
    await openPage(page, 1440);
    const slot = page.getByTestId('lanyard');
    await expect(slot.locator('canvas')).toBeAttached({ timeout: 45_000 });
    const card = (await slot.boundingBox())!;
    const name = (await page.locator('#home h1').boundingBox())!;
    expect(name.x + name.width).toBeLessThanOrEqual(card.x);
    // Kanvas menangkap pointer di seluruh kotaknya: CV ATS dan sosmed hero tetap yang paling atas di titiknya.
    for (const label of ['CV ATS', 'Instagram', 'LinkedIn']) expect(await linkAtCenter(page, label)).toBe(label);
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test('the card can be grabbed and dragged', async ({ page }) => {
    await openPage(page, 1440);
    const slot = page.getByTestId('lanyard');
    await expect(slot.locator('canvas')).toBeAttached({ timeout: 45_000 });
    // Kartu jatuh dan berayun dulu; tunggu sampai kursor di atasnya menjadi `grab`.
    const found: { at?: { x: number; y: number } | null } = {};
    await expect.poll(async () => (found.at = await findCard(page)), { timeout: 45_000 }).not.toBeNull();
    const at = found.at!;
    const before = await slot.screenshot();
    await page.mouse.down();
    await expect(slot.locator('canvas')).toHaveCSS('cursor', 'grabbing');
    await page.mouse.move(at.x - 120, at.y + 60, { steps: 8 });
    const during = await slot.screenshot();
    await page.mouse.up();
    expect(Buffer.compare(before, during)).not.toBe(0);
  });

  test('a phone gets no lanyard and never downloads three.js', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await openPage(page, 390);
    await expect(page.getByTestId('lanyard')).toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(requests.filter((url) => /\/three|HeroLanyard\.tsx|react-bits/.test(url))).toEqual([]);
    expect(await horizontalOverflow(page)).toBe(0);
  });
});
