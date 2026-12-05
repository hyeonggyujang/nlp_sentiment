import { defineConfig } from 'vite';
export default defineConfig({
  server: { host: process.env.DEV_HOST ?? '127.0.0.1', port: 5173, strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001' } },
  build: { outDir: 'dist/client', emptyOutDir: false },
});
