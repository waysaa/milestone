import { defineConfig } from 'vite';
import { constructionViewerApi } from './scripts/construction-viewer-api.mjs';

export default defineConfig({
  plugins: [constructionViewerApi()],
  appType: 'mpa',
  publicDir: false,
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { outDir: 'dist/client' },
});
