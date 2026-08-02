import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      modulePreload: false,
      minify: 'esbuild',
      target: 'es2020',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom')) return 'vendor-react';
              if (id.includes('lucide-react')) return 'vendor-icons';
              if (id.includes('@sentry')) return 'vendor-sentry';
              if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('dompurify')) return 'vendor-pdf';
              if (id.includes('motion')) return 'vendor-motion';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // File watching can be disabled in hosted development environments.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: {
        ignored: ['**/backend/bin/**', '**/backend/obj/**', '**/backend.Tests/bin/**', '**/backend.Tests/obj/**'],
      },
      proxy: {
        '/api': 'http://127.0.0.1:5000',
        '/health': 'http://127.0.0.1:5000',
      },
    },
  };
});
