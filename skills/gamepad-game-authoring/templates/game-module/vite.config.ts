import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'src/preview',
  server: { port: 4173, strictPort: true },
  build: { outDir: '../../dist-preview', emptyOutDir: true },
  test: {
    root: resolve(__dirname),
    include: ['tests/**/*.{test,spec}.ts'],
  },
});
