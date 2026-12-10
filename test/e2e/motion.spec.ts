import { test, expect, type Page } from '@playwright/test';
import { seedContent } from '../fixtures/content';
import { formatStat } from '../../src/lib/content';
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

test.describe('reveals', () => {
  test('a section heading rises once, then is plain text again, even after a resize', async ({ page }) => {
    await openPage(page, 1440);
    const heading = page.locator('#about h2');
    await heading.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1500);
    const read = () =>
      heading.evaluate((el) => ({ splitParts: el.querySelectorAll('div').length, opacity: getComputedStyle(el).opacity }));
    expect(await read()).toEqual({ splitParts: 0, opacity: '1' });
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.waitForTimeout(400);
    expect(await read()).toEqual({ splitParts: 0, opacity: '1' });
  });

  test('chapter numbers roll to their digit and service rows end fully drawn', async ({ page }) => {
    await openPage(page, 1440);
    const services = page.locator('#services');
    await services.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(1800);
    const digits = await page.locator('#services [data-odometer]').evaluateAll((cols) =>
      cols.map((c) => {
        const frame = c.parentElement!.getBoundingClientRect();
        const shown = [...c.children].find((d) => Math.abs(d.getBoundingClientRect().top - frame.top) < 1);
        return shown?.textContent;
      }),
    );
    expect(digits.join('')).toBe('05');
    const rules = await page.locator('#services [data-rule]').evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    for (const t of rules) expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(t);
  });
});

test.describe('about', () => {
  test('the stats count up to exactly their written values', async ({ page }) => {
    await openPage(page, 1440);
    await page.locator('#about ul').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2000);
    const expected = seedContent().about.stats.map((stat) => formatStat(stat, 'id'));
    await expect(page.locator('#about [data-stat-value]')).toHaveText(expected);
  });

  test('the portrait curtain opens and leaves no panel behind', async ({ page }) => {
    await openPage(page, 1440);
    await page.locator('#about figure').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1800);
    await expect(page.locator('#about [data-curtain]')).toHaveCount(0);
  });
});
