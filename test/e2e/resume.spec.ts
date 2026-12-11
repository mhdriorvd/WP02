// Plan 4: bagian Experience dan Education di browser.
import { test, expect, type Page } from '@playwright/test';
import { maxContent } from '../fixtures/content';
import { uiText } from '../../src/lib/uiText';
import { openPage, scrollToY } from './helpers';

const text = uiText('id');

/** Awal dan akhir rentang scroll pin Work, dari pin-spacer ScrollTrigger. */
function workPinRange(page: Page) {
  return page.evaluate(() => {
    const spacer = document.getElementById('work')!.parentElement!;
    const top = spacer.getBoundingClientRect().top + window.scrollY;
    return { start: top, end: top + spacer.offsetHeight - window.innerHeight };
  });
}

function cardBox(page: Page, index: number) {
  return page.locator('#work [data-series-card]').nth(index).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right };
  });
}

test.describe('experience', () => {
  test('changing the filter and opening duties above the pinned track keeps the track working', async ({ page }) => {
    await openPage(page, 1440);
    await expect(page.locator('#work')).toHaveAttribute('data-pinned', 'true');
    const experience = page.locator('#experience');
    await experience.getByRole('button', { name: text.showAll(5) }).click();
    await experience.getByRole('button', { name: text.filterKind.work(4) }).click();
    await page.waitForTimeout(300);
    // Klik lewat elemen: navbar bisa sedang bergeser keluar layar.
    await page.locator(`nav[aria-label="${text.mainNav}"] a[href="#work"]`).first().evaluate((a) => (a as HTMLElement).click());
    await page.waitForTimeout(2000);
    let range = await workPinRange(page);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - range.start)).toBeLessThanOrEqual(2);
    const first = await cardBox(page, 0);
    expect(first.left).toBeGreaterThanOrEqual(0);
    range = await workPinRange(page);
    await scrollToY(page, range.end);
    await page.waitForTimeout(1500);
    const cards = await page.locator('#work [data-series-card]').count();
    const last = await cardBox(page, cards - 1);
    expect(last.left).toBeGreaterThanOrEqual(0);
    expect(last.right).toBeLessThanOrEqual(1440);
  });

  test('the duties toggle opens from the keyboard with the longest content on a phone', async ({ page }) => {
    await openPage(page, 360, maxContent());
    const first = page.locator('#experience').getByRole('button', { name: text.showAll(8) }).first();
    // Nama tombol berubah setelah dibuka, jadi pegang lewat aria-controls yang tetap.
    const toggle = page.locator(`#experience button[aria-controls="${await first.getAttribute('aria-controls')}"]`);
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const list = page.locator(`#${await toggle.getAttribute('aria-controls')}`);
    await expect(list.locator('li').nth(7)).toBeVisible();
  });

  test('the timeline line is fully drawn with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, 1440);
    const transform = await page.locator('[data-timeline-line]').evaluate((el) => getComputedStyle(el).transform);
    expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(transform);
  });
});

test.describe('education', () => {
  const boxes = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height };
      }),
    );

  test('cards sit side by side with level milestones on a wide screen', async ({ page }) => {
    await openPage(page, 1440);
    const [a, b] = await boxes(page, '#education ol > li');
    expect(Math.abs(a.top - b.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
    const [ma, mb] = await boxes(page, '#education [data-milestone]');
    expect(Math.abs(ma.bottom - mb.bottom)).toBeLessThanOrEqual(1);
  });

  test('cards stack on a phone', async ({ page }) => {
    await openPage(page, 390);
    const [a, b] = await boxes(page, '#education ol > li');
    expect(b.top).toBeGreaterThanOrEqual(a.bottom);
  });
});
