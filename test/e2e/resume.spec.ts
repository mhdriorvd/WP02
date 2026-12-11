// Plan 4: bagian Experience dan Education di browser.
import { type Page } from '@playwright/test';
import { test, expect } from './fixtures';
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
  // Laporan owner 2026-12-11: di desktop filter menempel di kolom kiri, jadi bisa diklik saat sudah jauh di bawah daftar.
  // Daftar menyusut (6 → 2 entri) dan posisi scroll yang sama sudah berada di Skills; halaman harus kembali ke timeline.
  test('picking a filter deep in the list keeps the timeline on screen, not the next section', async ({ page }) => {
    await openPage(page, 1440);
    const experience = page.locator('#experience');
    // Gulir sampai entri terakhir daftar penuh berada di tengah layar.
    const y = await experience.locator('article').last().evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 450);
    await scrollToY(page, y);
    await page.waitForTimeout(800);
    await experience.getByRole('button', { name: text.filterKind.organization(2) }).click();
    await page.waitForTimeout(1500);
    const view = await page.evaluate(() => {
      const list = document.querySelector('#experience ol')!.getBoundingClientRect();
      const mid = document.elementFromPoint(innerWidth * 0.75, innerHeight / 2)?.closest('section')?.id;
      return { listTop: list.top, listBottom: list.bottom, vh: innerHeight, mid };
    });
    // Awal timeline terlihat (di bawah navbar 64 px), dan tengah layar masih bagian Experience.
    expect(view.listTop).toBeGreaterThanOrEqual(0);
    expect(view.listTop).toBeLessThan(view.vh);
    expect(view.mid).toBe('experience');
  });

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
