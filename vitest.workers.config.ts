import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: {
        bindings: {
          CMS_PASSCODE: 'test-passcode-123',
          CMS_SESSION_SECRET: 'test-session-secret-0123456789abcdef0123',
        },
      },
    }),
  ],
  test: { include: ['test/worker/**/*.test.ts'] },
});
