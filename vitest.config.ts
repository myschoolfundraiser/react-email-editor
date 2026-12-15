import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['campaign/tests/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
  },
});
