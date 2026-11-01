import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { writeSecurityFiles } from '../../scripts/static-security.mjs';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  site: 'https://somethingnicehere.com',
  output: 'static',
  integrations: [
    {
      name: 'snh-isolated-vite-cache',
      hooks: {
        'astro:config:setup': ({ command, updateConfig }) =>
          updateConfig({
            vite: {
              cacheDir: fileURLToPath(
                new URL(`../../.cache/vite/web-${command}/`, import.meta.url),
              ),
              optimizeDeps: { force: command === 'dev' },
            },
          }),
      },
    },
    react(),
    {
      name: 'snh-security',
      hooks: { 'astro:build:done': ({ dir }) => writeSecurityFiles(dir) },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        'react',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
      exclude: ['@snh/contracts'],
    },
    server: {
      proxy: {
        '/admin': {
          target: 'http://127.0.0.1:4323',
          changeOrigin: false,
          ws: true,
        },
        '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false, ws: true },
      },
    },
  },
  server: { port: 4321 },
  devToolbar: { enabled: false },
});
