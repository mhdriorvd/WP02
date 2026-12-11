import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { maxContent, minContent, templateContent } from '../fixtures/content';
import { marqueePhotos, seriesWithPhotos } from '../../src/lib/content';
import { uiText } from '../../src/lib/uiText';
import { T as adminText } from '../../src/admin/text';
import { mockCms } from './cms';
import { galleryPhoto, horizontalOverflow, waitForIntro, withContent } from './helpers';

const text = uiText('id');
const pad2 = (n: number) => String(n).padStart(2, '0');
/** Jumlah foto seri Network di konten uji (seed bisa berisi berapa saja foto asli). */
const networkCount = () => seriesWithPhotos(templateContent()).find((e) => e.series.title === 'Network')!.photos.length;
const fixtures = { seed: templateContent, max: maxContent, min: minContent };
const widths = [360, 768, 1440];

async function open(page: Page, width: number, content = templateContent()) {
  await page.setViewportSize({ width, height: width < 768 ? 780 : 900 });
  await withContent(page, content);
  await page.goto('/');
  await waitForIntro(page);
  await expect(page.locator('#home h1')).toBeVisible();
}

test.describe('layout', () => {
  for (const [name, make] of Object.entries(fixtures))
    for (const width of widths)
      test(`${name} content at ${width}px does not scroll sideways`, async ({ page }) => {
        await open(page, width, make());
        // Gambar lazy dan ukuran nama hero terpasang setelah font siap; ukur setelah semuanya tenang.
        await page.evaluate(() => document.fonts.ready);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      });

  test('the hero name never overflows at 360px, even without spaces', async ({ page }) => {
    await open(page, 360, maxContent());
    await page.evaluate(() => document.fonts.ready);
    const lines = await page.locator('#home h1 > span').evaluateAll((spans) =>
      spans.map((s) => ({ scroll: s.scrollWidth, client: s.clientWidth })),
    );
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.scroll).toBeLessThanOrEqual(line.client);
  });

  test('a line break in the hero tagline shows as a new line', async ({ page }) => {
    const c = templateContent();
    c.hero.tagline = 'First line\nSecond line';
    await open(page, 1440, c);
    const box = await page.locator('#home p', { hasText: 'First line' }).evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      line: parseFloat(getComputedStyle(el).lineHeight),
    }));
    expect(Math.round(box.height / box.line)).toBe(2);
  });

  // Plan 4: menu desktop kini 7 tautan (Education dan Experience); di lebar desktop terkecil semuanya masih muat.
  test('the desktop menu fits beside the contact button at 1024px', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await withContent(page, templateContent());
    await page.goto('/');
    await waitForIntro(page);
    const nav = page.getByRole('navigation', { name: text.mainNav });
    await expect(nav.getByRole('link')).toHaveCount(7);
    const fit = await nav.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    // Menu yang terlalu sempit tidak meluap tetapi memecah label jadi dua baris; itu juga dihitung tidak muat.
    const lines = await nav.getByRole('link').evaluateAll((links) =>
      links.map((a) => {
        const range = document.createRange();
        range.selectNodeContents(a);
        return [a.textContent, range.getClientRects().length] as const;
      }),
    );
    for (const [label, count] of lines) expect(count, `${label} satu baris`).toBe(1);
    const last = await nav.getByRole('link').last().boundingBox();
    const button = await page.getByRole('banner').locator('a.btn-accent').boundingBox();
    expect(last!.x + last!.width).toBeLessThanOrEqual(button!.x);
  });

  // Review akhir Plan 4: label menu datang dari CMS (≤ 24 karakter). Bila tidak muat satu baris, menu desktop berganti
  // tombol Menu, jadi navbar tetap 64 px dan tidak ada label yang pecah.
  test('long menu labels fold the desktop menu into the Menu button at 1024px', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const c = templateContent();
    for (const id of ['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact'] as const)
      c[id].label = 'Pengalaman dan organisasi'.slice(0, 24);
    await withContent(page, c);
    await page.goto('/');
    await waitForIntro(page);
    await expect(page.getByRole('navigation', { name: text.mainNav })).toBeHidden();
    const header = await page.locator('header > div').first().boundingBox();
    expect(header!.height).toBe(64);
    const button = page.getByRole('button', { name: text.menu });
    await expect(button).toBeVisible();
    await button.click();
    const menu = page.getByRole('dialog', { name: text.menu });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: c.experience.label }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    // Layar melebar sampai label muat lagi: menu desktop kembali dan tombol Menu hilang.
    await page.setViewportSize({ width: 2560, height: 900 });
    await expect(page.getByRole('navigation', { name: text.mainNav })).toBeVisible();
    await expect(button).toBeHidden();
  });

  for (const width of [1280, 1440]) {
    test(`the About text ends at the same right edge as the rightmost stat at ${width}px`, async ({ page }) => {
      await open(page, width);
      const edges = await page.locator('#about').evaluate((about) => {
        const text = about.querySelector('p')!.parentElement!.getBoundingClientRect();
        const stats = [...about.querySelectorAll('[data-stat-value]')].map((s) => s.closest('li')!.getBoundingClientRect());
        // Bila statistik turun ke baris kedua, ujung baris pertama tetap menjadi tepi kanannya.
        return { text: text.right, last: Math.max(...stats.map((s) => s.right)) };
      });
      expect(Math.abs(edges.text - edges.last)).toBeLessThanOrEqual(2);
    });
  }

  test('minimal content shows only the hero, contact and footer', async ({ page }) => {
    await open(page, 1440, minContent());
    // Bukan `main > section`: di desktop penuh hero dibungkus pin-spacer ScrollTrigger.
    const ids = await page.locator('main section[id]').evaluateAll((s) => s.map((el) => el.id));
    expect(ids).toEqual(['home', 'contact']);
    await expect(page.locator('footer')).toBeVisible();
    const menu = page.getByRole('navigation', { name: text.mainNav });
    await expect(menu.getByRole('link')).toHaveText([text.nav.contact]);
  });
});

test.describe('keyboard', () => {
  test('the skip link is the first thing Tab reaches', async ({ page }) => {
    await open(page, 1440);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
  });

  test('a series opens, steps and closes from the keyboard', async ({ page }) => {
    await open(page, 1440);
    const card = page.getByRole('button', { name: text.openSeries('Network') });
    await card.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Network' });
    await expect(dialog.getByTestId('viewer-counter')).toHaveText(`01 / ${pad2(networkCount())}`);
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByTestId('viewer-counter')).toHaveText(`02 / ${pad2(networkCount())}`);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(card).toBeFocused();
  });

  test('the mobile menu keeps focus inside and gives it back on Escape', async ({ page }) => {
    await open(page, 390);
    const toggle = page.getByRole('button', { name: text.menu });
    await toggle.click();
    const dialog = page.getByRole('dialog', { name: text.menu });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();
  });
});

test.describe('photos', () => {
  test('the gallery opens a lightbox over every marquee photo', async ({ page }) => {
    await open(page, 1440);
    await (await galleryPhoto(page)).click();
    await expect(page.getByRole('dialog').getByTestId('viewer-counter')).toHaveText(new RegExp(`/ ${pad2(marqueePhotos(templateContent()).length)}$`));
  });

  test('a photo that fails to load keeps its box and its alt text', async ({ page }) => {
    await page.route('**/images/demo/ph-demo-about01-*', (route) => route.abort());
    await open(page, 1440);
    const portrait = page.locator('#about img');
    await portrait.scrollIntoViewIfNeeded();
    await expect(portrait).toHaveAttribute('data-failed', '');
    const box = await portrait.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(0);
    expect(await portrait.getAttribute('alt')).toBeTruthy();
  });
});

test.describe('accessibility', () => {
  for (const width of [360, 1440])
    test(`no serious or critical axe violations at ${width}px`, async ({ page }) => {
      await open(page, width);
      const { violations } = await new AxeBuilder({ page }).analyze();
      const blocking = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(blocking).toEqual([]);
    });
});

test('/admin shows the admin app, not the public page', async ({ page }) => {
  await mockCms(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: adminText.loginTitle })).toBeVisible();
  await expect(page.locator('#home')).toHaveCount(0);
});
