import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/preview',
  server: { port: 4173, strictPort: true },
  build: { outDir: '../../dist-preview', emptyOutDir: true },
});
