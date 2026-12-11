import type { Page } from '@playwright/test';
import { T } from '../../src/admin/text';
import { uiText } from '../../src/lib/uiText';
import { templateContent } from '../fixtures/content';
import { mockCms, PASSCODE } from './cms';
import { expect, test } from './fixtures';

async function logIn(page: Page) {
  await page.goto('/admin');
  await page.getByLabel(T.passcode).fill(PASSCODE);
  await page.getByRole('button', { name: T.loginButton }).click();
  await expect(page.getByText(T.statusSaved)).toBeVisible();
}

async function openScreen(page: Page, label: string) {
  const nav = page.getByRole('navigation', { name: T.mainNav });
  if (!(await nav.isVisible())) await page.getByRole('button', { name: T.menu }).click();
  await page.getByRole('navigation', { name: T.mainNav }).getByRole('button', { name: label, exact: true }).click();
}

const TAGLINE = 'Tagline baru dari tes admin';

test.describe('admin', () => {
  test('logs in and saves an edited hero tagline', async ({ page }) => {
    const cms = await mockCms(page);
    await logIn(page);
    await openScreen(page, 'Hero');
    await page.locator('[data-path="hero.tagline"]').fill(TAGLINE);
    await expect(page.getByText(T.statusDirty)).toBeVisible();
    await page.getByRole('button', { name: T.save, exact: true }).click();
    await expect(page.getByText(T.statusSaved)).toBeVisible();
    expect(cms.contentPosts().at(-1)?.hero.tagline).toBe(TAGLINE);
  });

  test('an expired session asks for the passcode again and keeps the draft', async ({ page }) => {
    const cms = await mockCms(page, { save: [401, 'ok'] });
    await logIn(page);
    await openScreen(page, 'Hero');
    await page.locator('[data-path="hero.tagline"]').fill(TAGLINE);
    await page.getByRole('button', { name: T.save, exact: true }).click();

    const dialog = page.getByRole('dialog', { name: T.reloginTitle });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(T.passcode).fill(PASSCODE);
    await dialog.getByRole('button', { name: T.loginButton }).click();

    await expect(page.getByText(T.statusSaved)).toBeVisible();
    const posts = cms.contentPosts();
    expect(posts).toHaveLength(2);
    expect(posts[1].hero.tagline).toBe(TAGLINE);
  });

  test('a conflict keeps the draft and offers a reload', async ({ page }) => {
    await mockCms(page, { save: [409] });
    await logIn(page);
    await openScreen(page, 'Hero');
    await page.locator('[data-path="hero.tagline"]').fill(TAGLINE);
    await page.getByRole('button', { name: T.save, exact: true }).click();

    await expect(page.getByText('Konten diubah di tempat lain. Muat ulang?')).toBeVisible();
    await expect(page.getByText(T.statusDirty)).toBeVisible();
    const backup = await page.evaluate(() => localStorage.getItem('wp02-cms-backup'));
    expect(backup).toContain(TAGLINE);

    await page.getByRole('button', { name: T.conflictReload }).click();
    await expect(page.getByRole('heading', { name: T.restoreTitle })).toBeVisible();
    await page.getByRole('button', { name: T.restoreYes }).click();
    await openScreen(page, 'Hero');
    await expect(page.locator('[data-path="hero.tagline"]')).toHaveValue(TAGLINE);
  });

  test('preview shows the unsaved draft with a banner and the live site stays unchanged', async ({ page, context }) => {
    // Tab pratinjau adalah halaman baru: kartu lanyard diganti komponen kosong juga di sana (lihat fixtures.ts).
    await context.route(/\/src\/components\/HeroLanyard\.tsx/, (route) =>
      route.fulfill({ contentType: 'text/javascript', body: 'export default function HeroLanyard() { return null; }' }),
    );
    await mockCms(page);
    await logIn(page);
    await openScreen(page, 'Hero');
    await page.locator('[data-path="hero.tagline"]').fill(TAGLINE);

    const [preview] = await Promise.all([
      context.waitForEvent('page'),
      page.getByRole('button', { name: T.preview, exact: true }).click(),
    ]);
    await expect(preview).toHaveURL(/\?preview=1$/);
    await expect(preview.getByText(uiText('id').previewBanner)).toBeVisible();
    await expect(preview.locator('#home')).toContainText(TAGLINE);
    await expect(preview.locator('html')).toHaveAttribute('data-intro', 'done');

    const live = await context.newPage();
    await live.goto('/');
    await expect(live.locator('#home')).toBeVisible();
    await expect(live.locator('#home')).not.toContainText(TAGLINE);
    await expect(live.getByText(uiText('id').previewBanner)).toHaveCount(0);
  });

  test('uploads a photo and uses it as the hero photo', async ({ page }) => {
    const cms = await mockCms(page);
    await logIn(page);
    await openScreen(page, 'Hero');
    await page.locator('input[data-upload-for="hero.photoId"]').setInputFiles('public/images/demo/ph-demo-hero01-md.webp');
    await expect(page.getByText(T.uploadState.done)).toBeVisible();

    const form = cms.uploadPosts()[0];
    for (const name of ['lg', 'md', 'sm', 'ext', 'w', 'h', 'mdWidth', 'smWidth', 'color']) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toMatch(/name="ext"\r\n\r\n(webp|jpg)\r\n/);

    await expect(page.getByRole('group', { name: T.focusLabel })).toBeVisible();
    await page.getByRole('group', { name: T.focusLabel }).press('ArrowRight');
    await expect(page.getByText(T.focusValue(51, 50))).toBeVisible();

    await page.getByRole('button', { name: T.save, exact: true }).click();
    await expect(page.getByText(T.statusSaved)).toBeVisible();
    const saved = cms.contentPosts().at(-1)!;
    expect(saved.hero.photoId).toBe('ph-000000000001');
    const photo = saved.photos.find((p) => p.id === 'ph-000000000001');
    expect(photo).toMatchObject({ seriesId: null, inMarquee: false, alt: '', focusX: 51, focusY: 50 });
  });

  test('a date error on another screen opens Experience and points at the field', async ({ page }) => {
    const content = templateContent();
    content.experience.entries = [
      {
        id: 'exp-1',
        kind: 'work',
        organization: 'Bank Tes',
        location: '',
        role: 'Staf',
        start: '2020-03',
        end: '2021-06',
        duties: [],
        workLink: false,
        logoPhotoId: '',
      },
    ];
    const cms = await mockCms(page, { content });
    await logIn(page);
    await openScreen(page, 'Experience');
    await page.getByRole('combobox', { name: 'Tahun selesai' }).selectOption('2019');
    await openScreen(page, 'Hero');
    await page.getByRole('button', { name: T.save, exact: true }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Experience' })).toBeVisible();
    await expect(page.locator('main').getByText('tidak boleh sebelum tanggal mulai', { exact: false })).toBeVisible();
    await expect(page.locator('[data-path="experience.entries.0.end"]')).toBeFocused();
    expect(cms.contentPosts()).toHaveLength(0);
  });

  test('the public page never downloads the admin code', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(urls.filter((u) => u.includes('/src/admin/'))).toEqual([]);

    // Kontrol: di /admin modul yang sama memang diunduh, jadi filter di atas menangkap sesuatu yang nyata.
    await mockCms(page);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: T.loginTitle })).toBeVisible();
    expect(urls.some((u) => u.includes('/src/admin/AdminApp'))).toBe(true);
  });
});
