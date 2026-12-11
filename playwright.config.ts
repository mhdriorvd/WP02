import { defineConfig, devices } from '@playwright/test';

const PORT = 5199;
const BASE_URL = `http://127.0.0.1:${PORT}`;

/** E2E halaman publik di `npm run dev` (Worker + R2 lokal). Jalankan: `npm run test:e2e`. */
export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: { baseURL: BASE_URL, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /lanyard\.spec\.ts/ },
    // Kartu lanyard sungguhan (WebGL tanpa GPU di Chromium headless) memakan CPU berat; jalan sesudah tes lain selesai
    // supaya tidak memperlambat intro dan pemuatan halaman di worker lain.
    { name: 'lanyard', use: { ...devices['Desktop Chrome'] }, testMatch: /lanyard\.spec\.ts/, dependencies: ['chromium'] },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `${BASE_URL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
