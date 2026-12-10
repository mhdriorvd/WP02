import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/shared/**/*.test.ts', 'test/src/**/*.test.{ts,tsx}', 'test/scripts/**/*.test.ts'],
  },
});
