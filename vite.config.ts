import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** 构建时把所有分包产物（含数据内核）注入 Service Worker 预缓存清单，确保首次打开即完全离线可用 */
function pwaServiceWorker(): Plugin {
  return {
    name: 'typedex-pwa-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).map(f => `./${f}`);
      const extra = ['./manifest.webmanifest', './icon.svg'];
      const precache = [...files, ...extra];
      const version = `typedex-v2-${Date.now()}`;
      const tpl = readFileSync(resolve(process.cwd(), 'scripts/sw-template.js'), 'utf8');
      const source = tpl
        .replace('__CACHE_VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(precache));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), pwaServiceWorker()],
  base: './',
  build: {
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('champions-data.json')) return 'data-core';
          if (!id.includes('node_modules')) return;
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) return 'vendor-react';
          if (id.includes('/framer-motion/') || id.includes('/motion-dom/') || id.includes('/motion-utils/')) return 'vendor-motion';
          if (id.includes('/lucide-react/')) return 'vendor-icons';
        },
      },
    },
  },
});
