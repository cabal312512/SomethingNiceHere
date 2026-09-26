import { build } from 'esbuild';
await import('./bundle-migrations.mjs');
await build({
  entryPoints: ['src/server.ts'],
  outfile: 'dist/server.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});
await build({
  entryPoints: ['src/adapters/cloudflare.ts'],
  outfile: 'dist/cloudflare.js',
  bundle: true,
  platform: 'neutral',
  conditions: ['workerd', 'worker', 'browser'],
  external: ['node:*'],
  format: 'esm',
  target: 'es2022',
  sourcemap: false,
});
