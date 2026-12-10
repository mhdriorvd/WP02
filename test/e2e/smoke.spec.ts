import { test, expect } from '@playwright/test';

test('public page renders without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    // Koneksi HMR Vite (mis. dev server dengan --host) bukan bagian dari halaman.
    if (msg.type() === 'error' && !/WebSocket|ws:\/\//.test(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('#root')).not.toBeEmpty();
  expect(errors).toEqual([]);
});
