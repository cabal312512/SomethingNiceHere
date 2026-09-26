import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ command }) => ({
  cacheDir: fileURLToPath(
    new URL(`../../.cache/vite/admin-${command}/`, import.meta.url),
  ),
  base: '/admin/',
  server: { host: '127.0.0.1', port: 4323, strictPort: true },
  build: { sourcemap: false },
}));
