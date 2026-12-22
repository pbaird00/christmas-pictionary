import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        drawing: fileURLToPath(new URL('./index.html', import.meta.url)),
        words: fileURLToPath(new URL('./words.html', import.meta.url)),
      },
    },
  },
});
