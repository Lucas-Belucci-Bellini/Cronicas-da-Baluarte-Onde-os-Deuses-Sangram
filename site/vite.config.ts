import { defineConfig } from 'vite';

// base relativa: o build (site/dist) funciona aberto em qualquer subpasta, como no GitHub Pages.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
