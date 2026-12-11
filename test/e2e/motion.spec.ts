import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { maxContent, minContent, templateContent } from '../fixtures/content';
import { formatStat, marqueePhotos, seriesWithPhotos } from '../../src/lib/content';
import {
  galleryPhoto,
  horizontalOverflow,
  isDevServerNoise,
  openPage,
  scrollToY,
  waitForIntro,
  withContent,
} from './helpers';
import { uiText } from '../../src/lib/uiText';

const text = uiText('id');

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
    const content = templateContent();
    content.about.visible = false;
    // Plan 4: Education dan Experience juga disembunyikan supaya Karya (yang di-pin) tetap langsung menyusul hero.
    content.education.visible = false;
    content.experience.visible = false;
    await openPage(page, 1440, content);
    await scrollToY(page, 450);
    expect(await sectionAt(page, 720, 800)).toBe('work');
    // Karya juga di-pin, jadi dibungkus pin-spacer: tirainya tetap harus berlatar penuh, bukan transparan di atas hero.
    expect(await page.locator('#work').evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    // Begitu Karya menutup navbar, navbar padat (patokannya bagian setelah hero, bukan Galeri).
    await scrollToY(page, 1200);
    await expect(page.locator('header')).toHaveAttribute('data-solid', 'true');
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

  test('package links stay reachable by keyboard and screen readers before their rows are revealed', async ({ page }) => {
    await openPage(page, 1440);
    // Halaman masih di atas: baris paket belum muncul, tapi tautannya tidak boleh visibility: hidden.
    const hidden = await page
      .locator('#services [data-package]')
      .evaluateAll((rows) => rows.filter((row) => getComputedStyle(row).visibility === 'hidden').length);
    expect(hidden).toBe(0);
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
    // Plan 4: Education dan Experience masuk sebelum Karya, jadi Layanan menjadi bab 07.
    expect(digits.join('')).toBe('07');
    const rules = await page.locator('#services [data-rule]').evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    for (const t of rules) expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(t);
  });
});

test.describe('about', () => {
  test('the stats count up to exactly their written values', async ({ page }) => {
    await openPage(page, 1440);
    await page.locator('#about ul').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2000);
    const expected = templateContent().about.stats.map((stat) => formatStat(stat, 'id'));
    await expect(page.locator('#about [data-stat-value]')).toHaveText(expected);
  });

  test('the portrait curtain opens and leaves no panel behind', async ({ page }) => {
    await openPage(page, 1440);
    await page.locator('#about figure').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1800);
    await expect(page.locator('#about [data-curtain]')).toHaveCount(0);
  });
});

/** Awal dan akhir rentang scroll pin Karya, dari pin-spacer ScrollTrigger. */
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

test.describe('work track', () => {
  test('pins on a wide screen and slides the track sideways', async ({ page }) => {
    await openPage(page, 1440);
    await expect(page.locator('#work')).toHaveAttribute('data-pinned', 'true');
    const { start, end } = await workPinRange(page);
    await scrollToY(page, (start + end) / 2);
    await page.waitForTimeout(1300);
    const transform = await page.locator('#work .work-track').evaluate((el) => getComputedStyle(el).transform);
    expect(transform).not.toBe('none');
    await expect(page.locator('#work').getByRole('link', { name: text.toGallery })).toHaveCount(1);
  });

  test('tabbing to a card off to the right brings it into view', async ({ page }) => {
    await openPage(page, 1440);
    const buttons = page.locator('#work [data-series-card] h3 button');
    await buttons.first().focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    await expect(buttons.nth(3)).toBeFocused();
    await page.waitForTimeout(1600);
    const box = await cardBox(page, 3);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(1440);
  });

  test('the last card is still reachable after a resize in the middle of the track', async ({ page }) => {
    await openPage(page, 1440);
    let range = await workPinRange(page);
    await scrollToY(page, (range.start + range.end) / 2);
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.waitForTimeout(600);
    range = await workPinRange(page);
    await scrollToY(page, range.end);
    await page.waitForTimeout(1500);
    const last = await cardBox(page, 3);
    expect(last.left).toBeGreaterThanOrEqual(0);
    expect(last.right).toBeLessThanOrEqual(1100);
  });

  for (const id of ['contact', 'services'] as const) {
    test(`the menu link to ${id} lands on its heading below the pinned track`, async ({ page }) => {
      await openPage(page, 1440);
      await page.getByRole('navigation', { name: text.mainNav }).getByRole('link', { name: text.nav[id] }).click();
      await page.waitForTimeout(1500);
      const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(200);
    });
  }

  // Klik lewat elemen (bukan pointer): navbar bisa sedang bergeser keluar layar saat menggulir ke bawah.
  const clickLink = (page: Page, selector: string) => page.locator(selector).first().evaluate((a) => (a as HTMLElement).click());
  const navLink = (id: string) => `nav[aria-label="${text.mainNav}"] a[href="#${id}"]`;

  test('links to the top land at the very top, from below the hero and from inside its pin', async ({ page }) => {
    await openPage(page, 1440);
    const contactTop = await page.locator('#contact').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    await scrollToY(page, contactTop);
    await clickLink(page, 'footer a[href="#home"]');
    await page.waitForTimeout(2000);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(2);
    await scrollToY(page, 470);
    await clickLink(page, 'header a[href="#home"]');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(2);
  });

  for (const from of ['contact', 'track'] as const) {
    test(`the menu link to the pinned work track lands at its first card, from ${from}`, async ({ page }) => {
      await openPage(page, 1440);
      const range = await workPinRange(page);
      const y =
        from === 'contact'
          ? await page.locator('#contact').evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
          : (range.start + range.end) / 2;
      await scrollToY(page, y);
      await clickLink(page, navLink('work'));
      await page.waitForTimeout(2000);
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - range.start)).toBeLessThanOrEqual(2);
      const first = await cardBox(page, 0);
      expect(first.left).toBeGreaterThanOrEqual(0);
      expect(first.right).toBeLessThanOrEqual(1440);
    });
  }

  for (const [name, make] of [['max', maxContent], ['min', minContent]] as const) {
    test(`${name} content keeps the page whole without console errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      // Koneksi HMR Vite bukan bagian dari halaman; abaikan (lihat isDevServerNoise).
      page.on('console', (m) => m.type() === 'error' && !isDevServerNoise(m.text()) && errors.push(m.text()));
      await openPage(page, 1440, make());
      // Konten min tidak punya Karya; konten max punya 8 seri (trek panjang).
      const range = (await page.locator('#work').count()) ? await workPinRange(page) : { start: 0, end: 0 };
      await scrollToY(page, range.end);
      await page.waitForTimeout(800);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }

  test('a phone keeps the swipe carousel with one gallery link', async ({ page }) => {
    await openPage(page, 390);
    await expect(page.locator('#work')).not.toHaveAttribute('data-pinned', 'true');
    await expect(page.locator('#work').getByRole('link', { name: text.toGallery })).toHaveCount(1);
  });
});

test.describe('work cards', () => {
  test.describe('on a touch phone', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('the carousel keeps snapping and its photos drift as it moves', async ({ page }) => {
      await openPage(page, 390);
      const track = page.locator('#work .work-track');
      expect(await track.evaluate((el) => getComputedStyle(el).scrollSnapType)).toContain('x');
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await track.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const img = page.locator('#work [data-series-card] img').first();
      const before = await img.evaluate((el) => getComputedStyle(el).transform);
      await track.evaluate((el) => el.scrollTo({ left: 300 }));
      await page.waitForTimeout(400);
      const after = await img.evaluate((el) => getComputedStyle(el).transform);
      expect(after).not.toBe(before);
    });
  });

  test('the swipe button on a phone slides the carousel one card at a time, then back to the first', async ({ page }) => {
    await openPage(page, 390);
    const track = page.locator('#work .work-track');
    const cards = page.locator('#work [data-series-card]');
    const button = page.getByRole('button', { name: text.swipeNext });
    await button.scrollIntoViewIfNeeded();
    const offset = (i: number) =>
      cards.nth(i).evaluate((el) => {
        const t = el.parentElement!;
        return el.getBoundingClientRect().left - t.getBoundingClientRect().left - parseFloat(getComputedStyle(t).paddingLeft || '0');
      });
    await button.click();
    await expect.poll(() => offset(1)).toBeLessThanOrEqual(1);
    expect(await offset(1)).toBeGreaterThanOrEqual(-1);
    const count = await cards.count();
    for (let i = 2; i <= count; i++) await button.click(), await page.waitForTimeout(600);
    await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeLessThanOrEqual(1);
  });

  test('a card tilts and shows the view label under the pointer', async ({ page }) => {
    await openPage(page, 1440);
    const { start } = await workPinRange(page);
    await scrollToY(page, start);
    await page.waitForTimeout(800);
    const card = page.locator('#work [data-series-card]').first();
    const box = (await card.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3);
    await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.25, { steps: 5 });
    await page.waitForTimeout(700);
    expect(await card.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');
    await expect(card.locator('[data-view-label]')).toHaveCSS('opacity', '1');
  });
});

test.describe('viewer', () => {
  test('a card grows into the viewer and Escape sends it back with focus on the card', async ({ page }) => {
    await openPage(page, 1440);
    const { start } = await workPinRange(page);
    await scrollToY(page, start);
    await page.waitForTimeout(800);
    const button = page.locator('#work').getByRole('button', { name: text.openSeries('Network') });
    await button.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 1000 });
    const count = seriesWithPhotos(templateContent()).find((e) => e.series.title === 'Network')!.photos.length;
    await expect(page.getByTestId('viewer-counter')).toHaveText(`01 / ${String(count).padStart(2, '0')}`);
    await page.waitForTimeout(900);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 1000 });
    await expect(button).toBeFocused();
  });

  test('opening and closing the viewer mid-track keeps the scroll position', async ({ page }) => {
    await openPage(page, 1440);
    const { start, end } = await workPinRange(page);
    await scrollToY(page, start + (end - start) * 0.3);
    await page.waitForTimeout(1300);
    const before = await page.evaluate(() => window.scrollY);
    // Kartu yang utuh di layar pada posisi ini; kartu pertama sudah tergeser keluar di kiri.
    const inView = await page.evaluate(() =>
      [...document.querySelectorAll('#work [data-series-card]')].findIndex((card) => {
        const r = card.getBoundingClientRect();
        return r.left >= 0 && r.right <= window.innerWidth;
      }),
    );
    expect(inView).toBeGreaterThanOrEqual(0);
    await page.locator('#work [data-series-card] h3 button').nth(inView).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: text.close }).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 1000 });
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(1);
  });

  test('a gallery photo fades into the lightbox and out again', async ({ page }) => {
    await openPage(page, 1440);
    const photo = await galleryPhoto(page);
    await photo.click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 1000 });
    await expect(photo).toBeFocused();
  });

  test('opening and closing the phone menu keeps the scroll position', async ({ page }) => {
    await openPage(page, 390);
    await scrollToY(page, 1800);
    // Sedikit ke atas agar navbar yang menyingkir saat turun muncul kembali.
    await scrollToY(page, 1700);
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole('button', { name: text.menu }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.waitForTimeout(300);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(1);
  });
});

test.describe('viewer arrows', () => {
  /** Jarak tepi panah ke tepi foto yang terlihat (`object-fit: contain`); negatif = panah menimpa foto. */
  async function arrowGaps(page: Page) {
    return page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>('[data-testid="viewer-stage"] img')!;
      const r = img.getBoundingClientRect();
      const scale = Math.min(r.width / img.naturalWidth || r.width / img.width, r.height / img.naturalHeight || r.height / img.height);
      const w = (img.naturalWidth || img.width) * scale;
      const left = r.left + (r.width - w) / 2;
      const right = left + w;
      const [prev, next] = [...document.querySelectorAll('[data-testid="viewer-stage"] button')].map((b) => b.getBoundingClientRect());
      return { prev: left - prev.right, next: next.left - right, prevLeft: prev.left, nextRight: next.right, vw: window.innerWidth };
    });
  }

  for (const width of [1440, 390]) {
    test(`sit right next to the photo at ${width} px`, async ({ page }) => {
      await openPage(page, width);
      await (await galleryPhoto(page, 2)).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.waitForTimeout(600);
      const gaps = await arrowGaps(page);
      for (const gap of [gaps.prev, gaps.next]) {
        expect(gap).toBeLessThanOrEqual(16);
        expect(gap).toBeGreaterThanOrEqual(width < 768 ? -60 : 0);
      }
      expect(gaps.prevLeft).toBeGreaterThanOrEqual(0);
      expect(gaps.nextRight).toBeLessThanOrEqual(gaps.vw);
    });
  }
});

test.describe('gallery marquee', () => {
  const firstTrack = (page: Page) => page.locator('#gallery [data-marquee-track]').first();
  const transformOf = (page: Page) => firstTrack(page).evaluate((el) => getComputedStyle(el).transform);

  async function showGallery(page: Page) {
    await page.locator('#gallery [data-gallery-row]').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
  }

  test('rows drift on their own once the gallery is on screen', async ({ page }) => {
    await openPage(page, 1440);
    await showGallery(page);
    const before = await transformOf(page);
    await page.waitForTimeout(1000);
    expect(await transformOf(page)).not.toBe(before);
  });

  test('the pause button holds every row still', async ({ page }) => {
    await openPage(page, 1440);
    await showGallery(page);
    const pause = page.locator('#gallery').getByRole('button', { name: text.pauseGallery });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(5, 5);
    await page.waitForTimeout(200);
    const before = await transformOf(page);
    await page.waitForTimeout(1000);
    expect(await transformOf(page)).toBe(before);
  });

  test('tabbing through the gallery reaches each photo once, never a copy', async ({ page }) => {
    await openPage(page, 1440);
    const photoCount = marqueePhotos(templateContent()).length;
    await page.locator('#gallery').getByRole('button', { name: text.pauseGallery }).focus();
    const seen = new Set<string>();
    for (let i = 0; i < photoCount; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(50);
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const r = el.getBoundingClientRect();
        return {
          label: el.getAttribute('aria-label') ?? '',
          inGallery: !!el.closest('#gallery'),
          hidden: !!el.closest('[aria-hidden="true"]'),
          onScreen: r.left >= 0 && r.right <= window.innerWidth,
        };
      });
      expect(info.inGallery).toBe(true);
      expect(info.hidden).toBe(false);
      // Foto yang menerima fokus keyboard selalu terlihat utuh (WCAG 2.4.11), meski barisnya sedang di posisi lain.
      expect(info.onScreen, info.label).toBe(true);
      seen.add(info.label);
    }
    expect(seen.size).toBe(photoCount);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#gallery'))).toBe(false);
  });

  test('five marquee photos make a single row without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && !isDevServerNoise(m.text()) && errors.push(m.text()));
    const content = templateContent();
    let kept = 0;
    for (const photo of content.photos) photo.inMarquee = photo.inMarquee && kept++ < 5;
    await openPage(page, 1440, content);
    await showGallery(page);
    await expect(page.locator('#gallery [data-gallery-row]')).toHaveCount(1);
    expect(await horizontalOverflow(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('keeps the swipeable strips and has no pause button', async ({ page }) => {
      await openPage(page, 1440);
      await expect(page.locator('#gallery').getByRole('button', { name: text.pauseGallery })).toHaveCount(0);
      await expect(page.locator('#gallery [data-gallery-row]').first()).toHaveCSS('overflow-x', 'auto');
    });
  });
});

test.describe('contact', () => {
  /** Gulir sampai puncak judul Kontak berada di `fraction` tinggi layar. */
  async function headingAt(page: Page, fraction: number) {
    const top = await page.locator('#contact h2').evaluate((el, f) => el.getBoundingClientRect().top + window.scrollY - window.innerHeight * f, fraction);
    await scrollToY(page, top);
    await page.waitForTimeout(500);
  }

  test('the heading lines fill in over their outline as it scrolls up', async ({ page }) => {
    await openPage(page, 1440);
    await expect(page.locator('#contact [aria-hidden="true"].type-outline')).toBeVisible();
    await headingAt(page, 0.8);
    const lines = () => page.locator('#contact h2').evaluate((h) => [...h.children].map((l) => Number(getComputedStyle(l).opacity)));
    expect(Math.min(...(await lines()))).toBeLessThan(1);
    await headingAt(page, 0.35);
    expect(await lines()).toEqual(expect.arrayContaining([1]));
    expect(Math.min(...(await lines()))).toBe(1);
    const { violations } = await new AxeBuilder({ page }).include('#contact').analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  for (const width of [390, 1440]) {
    test(`the outline breaks into the same lines as the heading, even with a hyphenated word, at ${width} px`, async ({ page }) => {
      const c = templateContent();
      c.contact.heading = 'Open to IT Support & Full-Stack Developer';
      await openPage(page, width, c);
      await expect(page.locator('#contact [aria-hidden="true"].type-outline')).toBeVisible();
      await headingAt(page, 0.35);
      // Teks per baris tampilan: karakter dikelompokkan menurut posisi vertikalnya.
      const visualLines = (selector: string) =>
        page.locator(selector).evaluate((root) => {
          const rows = new Map<number, string>();
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent ?? '';
            for (let i = 0; i < text.length; i++) {
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const rect = range.getBoundingClientRect();
              if (rect.width === 0) continue;
              const top = Math.round(rect.top / 10);
              rows.set(top, (rows.get(top) ?? '') + text[i]);
            }
          }
          return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t.trim()).filter(Boolean);
        });
      const heading = await visualLines('#contact h2');
      expect(heading.length).toBeGreaterThan(1);
      expect(await visualLines('#contact .type-outline')).toEqual(heading);
    });
  }

  test('on a tall screen the heading is fully filled at the bottom of the page', async ({ page }) => {
    // Di 2560×1440 posisi "top 35%" berada di luar scroll maksimum; tanpa clamp() judul tertinggal setengah garis.
    await openPage(page, 2560);
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.waitForTimeout(600);
    await scrollToY(page, await page.evaluate(() => document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    const lines = await page.locator('#contact h2').evaluate((h) => [...h.children].map((l) => Number(getComputedStyle(l).opacity)));
    expect(Math.min(...lines)).toBe(1);
  });

  // Permintaan owner 2026-12-11: label Instagram, handle-nya, dan kanal lain (LinkedIn) rata kiri, juga saat kursor mendekat.
  test('the Instagram handle stays aligned with its label and the other channels when the pointer is near', async ({ page }) => {
    await openPage(page, 1440);
    const ig = page.locator('#contact a[href^="https://www.instagram.com/"]');
    await ig.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const box = (await ig.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.move(box.x - 30, box.y + box.height / 2, { steps: 4 });
    await page.waitForTimeout(500);
    const edges = await page.locator('#contact').evaluate((section) => {
      const link = section.querySelector('a[href^="https://www.instagram.com/"]')!;
      const label = link.previousElementSibling!;
      const text = document.createRange();
      text.selectNodeContents(link);
      const small = section.querySelector('a[href*="linkedin.com"]')!;
      return {
        label: label.getBoundingClientRect().left,
        handle: text.getBoundingClientRect().left,
        small: small.getBoundingClientRect().left,
        transform: getComputedStyle(link).transform,
      };
    });
    expect(edges.transform).toBe('none');
    expect(Math.abs(edges.handle - edges.label)).toBeLessThanOrEqual(1);
    expect(Math.abs(edges.small - edges.label)).toBeLessThanOrEqual(1);
  });

  test('the WhatsApp button leans toward a nearby pointer but not toward keyboard focus', async ({ page }) => {
    await openPage(page, 1440);
    const button = page.locator('#contact [data-magnetic]').first();
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const transform = () => button.evaluate((el) => getComputedStyle(el).transform);
    await button.focus();
    await page.waitForTimeout(500);
    expect(await transform()).toBe('none');
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.move(box.x + box.width + 30, box.y + box.height / 2, { steps: 4 });
    await page.waitForTimeout(500);
    const [, , , , x] = (await transform()).match(/matrix\(([^)]+)\)/)![1].split(',').map(Number).concat([0]);
    expect(x).toBeGreaterThan(5);
    expect(x).toBeLessThanOrEqual(20);
    await page.mouse.move(5, 5, { steps: 3 });
    await page.waitForTimeout(1000);
    expect(await transform()).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const width of [360, 1440]) {
    test(`shows every heading, photo and stat in its final state at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 780 : 900 });
      await page.goto('/');
      await expect(page.locator('html[data-intro="done"]')).toBeAttached({ timeout: 300 });
      await expect(page.locator('.fixed.inset-0.z-\\[80\\]')).toHaveCount(0);
      await expect(page.locator('#work')).not.toHaveAttribute('data-pinned', /.*/);
      await expect(page.locator('#gallery').getByRole('button', { name: text.pauseGallery })).toHaveCount(0);

      // Turun sampai bawah agar trigger apa pun yang tersisa sempat berjalan, lalu periksa keadaan akhir.
      for (let y = 0; y < 20000; y += 900) await scrollToY(page, y);
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main h2, #main img, [data-stat-value]')]
          .map((el) => ({ el: el.tagName + (el.id ? `#${el.id}` : ''), style: getComputedStyle(el) }))
          .filter(({ style }) => style.opacity !== '1' || style.transform !== 'none')
          .map(({ el, style }) => `${el} opacity=${style.opacity} transform=${style.transform}`),
      );
      expect(bad).toEqual([]);
      expect(await page.locator('main h2, #main img, [data-stat-value]').count()).toBeGreaterThan(20);
      const expected = templateContent().about.stats.map((stat) => formatStat(stat, 'id'));
      await expect(page.locator('#about [data-stat-value]')).toHaveText(expected);
    });
  }
});

test.describe('work keyboard', () => {
  /**
   * Fokus ke elemen terakhir yang bisa di-Tab sebelum bagian Karya. Plan 4: Education dan Experience (filter, tombol
   * "Show all") kini berada di antara hero dan Karya, jadi titik awal jalur keyboard bukan lagi tautan hero.
   */
  const focusJustBeforeWork = (page: Page) =>
    page.evaluate(() => {
      const work = document.getElementById('work')!;
      const focusable = [...document.querySelectorAll<HTMLElement>('main a[href], main button, main [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !el.closest('[hidden]') && el.getClientRects().length > 0 && el.tabIndex >= 0,
      );
      const before = focusable.filter((el) => work.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);
      before[before.length - 1].focus();
    });

  const focusedCardBox = (page: Page) =>
    page.evaluate(() => {
      const card = document.activeElement!.closest('[data-series-card]')!.getBoundingClientRect();
      return { left: card.left, right: card.right, top: card.top, bottom: card.bottom, vw: innerWidth, vh: innerHeight };
    });

  for (const [width, cards] of [[1440, 1], [390, 2]] as const) {
    test(`tabbing from the hero into the cards keeps each focused card on screen at ${width} px`, async ({ page }) => {
      await openPage(page, width);
      await focusJustBeforeWork(page);
      if (width === 390) {
        // Di carousel HP, tombol "Geser" adalah perhentian Tab pertama sebelum kartu.
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: text.swipeNext })).toBeFocused();
      }
      for (let i = 0; i < cards; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(1500);
        const box = await focusedCardBox(page);
        // Toleransi 1 px: halaman menggulir per piksel utuh, sedangkan posisi kartu bisa pecahan.
        expect(box.left).toBeGreaterThanOrEqual(-1);
        expect(box.right).toBeLessThanOrEqual(box.vw + 1);
        expect(box.top).toBeGreaterThanOrEqual(-1);
        expect(box.bottom).toBeLessThanOrEqual(box.vh + 1);
      }
    });
  }

  test('the link at the end of the pinned track is on screen when it takes focus at 1280×720', async ({ page }) => {
    // Dimuat langsung di 1280×720 (openPage memakai tinggi 900).
    await page.setViewportSize({ width: 1280, height: 720 });
    // Cover berbentuk 3:2, 4:5, 3:2, 3:2 (placeholder) agar trek pasti di-pin di 1280×720, apa pun foto asli di seed.
    const c = templateContent();
    const covers = ['ph-demo-w02', 'ph-demo-p02', 'ph-demo-s02', 'ph-demo-c03'];
    c.work.series.forEach((series, i) => (series.coverPhotoId = covers[i]));
    await withContent(page, c);
    await page.goto('/');
    await waitForIntro(page);
    // Jalur keyboard nyata: dari elemen terakhir sebelum Karya, Tab melewati setiap kartu, lalu satu Tab lagi ke tautan
    // di ujung trek.
    await focusJustBeforeWork(page);
    const cards = await page.locator('[data-series-card]').count();
    for (let i = 0; i <= cards; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(1200);
    }
    const box = await page.evaluate(() => {
      const el = document.activeElement!;
      const r = el.getBoundingClientRect();
      return { inTrack: !!el.closest('.work-track-end'), left: r.left, right: r.right, vw: innerWidth };
    });
    expect(box.inTrack).toBe(true);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(box.vw);
  });
});
