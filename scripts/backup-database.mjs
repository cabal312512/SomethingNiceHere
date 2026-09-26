import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
if (existsSync('.env')) loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const url = new URL(process.env.DATABASE_URL);
await mkdir('backups', { recursive: true });
const file = resolve(
  'backups',
  `database-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.dump`,
);
const command =
  process.platform === 'win32' && existsSync('pgsql/bin/pg_dump.exe')
    ? resolve('pgsql/bin/pg_dump.exe')
    : 'pg_dump';
const env = {
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || '5432',
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
  ...(url.searchParams.get('sslmode')
    ? { PGSSLMODE: url.searchParams.get('sslmode') }
    : {}),
};
delete env.DATABASE_URL;
await new Promise((res, rej) => {
  const child = spawn(
    command,
    ['--format=custom', '--no-owner', '--no-acl', '--file', file],
    { env, windowsHide: true, stdio: 'inherit' },
  );
  child.on('error', rej);
  child.on('exit', (code) =>
    code === 0 ? res() : rej(new Error(`pg_dump failed (${code})`)),
  );
});
console.info(`Database backup saved: ${file}`);
