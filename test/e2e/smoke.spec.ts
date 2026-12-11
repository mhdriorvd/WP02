import { test, expect } from './fixtures';
import { isDevServerNoise } from './helpers';

test('public page renders without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    // Pesan server dev Vite bukan bagian dari halaman (lihat isDevServerNoise).
    if (msg.type() === 'error' && !isDevServerNoise(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('#root')).not.toBeEmpty();
  expect(errors).toEqual([]);
});
