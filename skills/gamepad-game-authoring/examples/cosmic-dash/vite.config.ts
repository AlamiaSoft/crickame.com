import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(__dirname, 'src/preview'),
  base: './',
  server: { port: 5180, strictPort: false },
  build: {
    outDir: resolve(__dirname, 'dist-preview'),
    emptyOutDir: true,
  },
  test: {
    root: resolve(__dirname),
    include: ['tests/**/*.{test,spec}.ts'],
  },
});
