import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: `${root}public`,
  publicDir: false,
  build: {
    outDir: `${root}dist`,
    emptyOutDir: true
  }
});
