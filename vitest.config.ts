import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/tests/**/*.{test,spec}.{ts,js}',
      'workers/*/tests/**/*.{test,spec}.{ts,js}',
      'apps/*/tests/**/*.{test,spec}.{ts,js}'
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'Alamia-Skills-System/**'
    ]
  }
});
