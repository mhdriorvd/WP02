import type { Page } from '@playwright/test';
import { T } from '../../src/admin/text';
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
