import { defineConfig } from 'vite';
export default defineConfig({
  build: {
    rolldownOptions: {
      input: { home: 'index.html', admin: 'admin/index.html', quote: 'cotizar/index.html' },
    },
  },
});
