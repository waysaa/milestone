import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'mpa',
  publicDir: false,
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { outDir: 'dist/client' },
});
