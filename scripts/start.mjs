import { existsSync, mkdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const version = process.versions.node.split('.').map(Number);
if (version[0] < 22 || (version[0] === 22 && version[1] < 12))
  throw new Error('Please use Node.js 22.12+ (Node 24 recommended).');
const env = {
  ...process.env,
  npm_config_cache: resolve('.cache/npm'),
  XDG_CACHE_HOME: resolve('.cache'),
  XDG_STATE_HOME: resolve('.cache/state'),
  ASTRO_TELEMETRY_DISABLED: '1',
  PLAYWRIGHT_BROWSERS_PATH: resolve('.cache/playwright'),
};
if (!existsSync('node_modules/.modules.yaml')) {
  mkdirSync('.tools', { recursive: true });
  const manager = resolve('.tools/node_modules/pnpm/bin/pnpm.cjs');
  if (!existsSync(manager)) {
    console.info('Preparing project-local tools…');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const result = spawnSync(
      npm,
      [
        'install',
        '--prefix',
        '.tools',
        '--no-audit',
        '--no-fund',
        'pnpm@11.19.0',
      ],
      {
        env,
        stdio: 'inherit',
        shell: process.platform === 'win32',
        windowsHide: true,
      },
    );
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
  const result = spawnSync(
    process.execPath,
    [manager, 'install', '--frozen-lockfile'],
    { env, stdio: 'inherit', windowsHide: true },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.info('Something Nice Here · http://127.0.0.1:4321/');
const child = spawn(process.execPath, ['scripts/dev.mjs'], {
  env,
  stdio: 'inherit',
  windowsHide: true,
});
child.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => child.kill());
