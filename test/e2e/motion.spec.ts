import { test, expect, type Page } from '@playwright/test';
import { seedContent } from '../fixtures/content';
import { openPage, scrollToY } from './helpers';

/** Bagian halaman yang terlihat di titik layar tertentu (elemen teratas di sana). */
function sectionAt(page: Page, x: number, y: number) {
  return page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('section')?.id ?? null, [x, y]);
}

test.describe('hero and navbar', () => {
  test('the navbar steps aside while scrolling down and returns on the way up', async ({ page }) => {
    await openPage(page, 1440);
    const header = page.locator('header');
    await scrollToY(page, 1400);
    await scrollToY(page, 1700);
    await expect(header).toHaveAttribute('data-hidden', 'true');
    await scrollToY(page, 1600);
    await expect(header).toHaveAttribute('data-hidden', 'false');
  });

  test('the next section rises over the pinned hero while its photo shrinks', async ({ page }) => {
    await openPage(page, 1440);
    await scrollToY(page, 450);
    const transform = await page.locator('[data-hero-frame]').evaluate((el) => getComputedStyle(el).transform);
    expect(transform).not.toBe('none');
    expect(await sectionAt(page, 720, 800)).toBe('about');
    expect(await sectionAt(page, 720, 200)).toBe('home');
  });

  test('the curtain still works when the about section is hidden', async ({ page }) => {
    const content = seedContent();
    content.about.visible = false;
    await openPage(page, 1440, content);
    await scrollToY(page, 450);
    expect(await sectionAt(page, 720, 800)).toBe('work');
  });
});
