import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { ensurePortablePostgres } from './portable-postgres.mjs';
await import('./bundle-migrations.mjs');
if (existsSync('.env')) loadEnvFile('.env');
// Browser tests must never inherit the owner's database from the local .env.
if (process.env.APP_ENV === 'test' && process.env.DATA_DIR)
  delete process.env.DATABASE_URL;
if (!process.env.DATABASE_URL && !process.env.DATA_DIR) {
  const localDatabase = await ensurePortablePostgres();
  if (localDatabase) process.env.DATABASE_URL = localDatabase;
} else if (
  process.env.DATABASE_URL?.includes('@127.0.0.1:55432/something_nice_here')
) {
  await ensurePortablePostgres();
}
const root = process.cwd();
const env = {
  ...process.env,
  NODE_ENV: 'development',
  ASTRO_TELEMETRY_DISABLED: '1',
  XDG_CACHE_HOME: resolve('.cache'),
  XDG_STATE_HOME: resolve('.cache/state'),
  PLAYWRIGHT_BROWSERS_PATH: resolve('.cache/playwright'),
};
const processes = [
  spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js')], {
    cwd: resolve('apps/admin'),
    env,
    stdio: 'inherit',
    windowsHide: true,
  }),
  spawn(
    process.execPath,
    ['--watch', '--import', 'tsx', 'apps/api/src/server.ts'],
    { cwd: root, env, stdio: 'inherit', windowsHide: true },
  ),
  spawn(
    process.execPath,
    [
      resolve('apps/web/node_modules/astro/bin/astro.mjs'),
      'dev',
      '--host',
      '127.0.0.1',
    ],
    { cwd: resolve('apps/web'), env, stdio: 'inherit', windowsHide: true },
  ),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill();
  process.exitCode = code;
}
for (const child of processes) child.on('exit', (code) => stop(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
