import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  access,
  mkdir,
  readFile,
  writeFile,
  appendFile,
  unlink,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(
  new URL('../packages/database/package.json', import.meta.url),
);
const postgres = require('postgres');
const root = fileURLToPath(new URL('..', import.meta.url));
const data = resolve(root, '.data/postgres');
const bin = resolve(root, 'pgsql/bin');
const exists = async (path) =>
  access(path).then(
    () => true,
    () => false,
  );
function run(name, args, allowFailure = false) {
  return new Promise((res, rej) => {
    const child = spawn(resolve(bin, `${name}.exe`), args, {
      cwd: root,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('error', rej);
    child.on('exit', (code) =>
      code === 0 || allowFailure
        ? res({ code, output })
        : rej(new Error(`${name} failed (${code}): ${output}`)),
    );
  });
}
export async function ensurePortablePostgres() {
  if (
    process.platform !== 'win32' ||
    !(await exists(resolve(bin, 'initdb.exe')))
  )
    return;
  await mkdir(resolve(root, '.data'), { recursive: true });
  const settingsFile = resolve(root, '.data/postgres-credentials.json');
  let settings;
  if (await exists(settingsFile))
    settings = JSON.parse(await readFile(settingsFile, 'utf8'));
  else {
    if (await exists(resolve(data, 'PG_VERSION')))
      throw new Error(
        'Existing database has no local credentials file; refusing to replace it.',
      );
    settings = {
      port: 55432,
      adminPassword: randomBytes(32).toString('hex'),
      appPassword: randomBytes(32).toString('hex'),
    };
    await writeFile(settingsFile, JSON.stringify(settings), {
      mode: 0o600,
      flag: 'wx',
    });
  }
  if (!(await exists(resolve(data, 'PG_VERSION')))) {
    const passwordFile = resolve(root, '.data/postgres-init-password');
    await writeFile(passwordFile, settings.adminPassword, { mode: 0o600 });
    try {
      await run('initdb', [
        '-D',
        data,
        '--encoding=UTF8',
        '--locale=C',
        '--auth=scram-sha-256',
        '--username=snh_admin',
        `--pwfile=${passwordFile}`,
      ]);
    } finally {
      await unlink(passwordFile);
    }
    await appendFile(
      resolve(data, 'postgresql.conf'),
      `\n# Something Nice Here local development only\nlisten_addresses = '127.0.0.1'\nport = ${settings.port}\nmax_connections = 40\nshared_buffers = '64MB'\npassword_encryption = 'scram-sha-256'\n`,
    );
  }
  const status = await run('pg_ctl', ['-D', data, 'status'], true);
  if (status.code !== 0)
    await run('pg_ctl', [
      '-D',
      data,
      '-l',
      resolve(root, '.data/postgres.log'),
      '-w',
      '-t',
      '30',
      'start',
    ]);
  const sql = postgres({
    host: '127.0.0.1',
    port: settings.port,
    username: 'snh_admin',
    password: settings.adminPassword,
    database: 'postgres',
    max: 1,
    onnotice: () => {},
  });
  try {
    const roles = await sql`SELECT 1 FROM pg_roles WHERE rolname='snh_app'`;
    if (!roles.length)
      await sql.unsafe(
        `CREATE ROLE snh_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '${settings.appPassword}'`,
      );
    const databases =
      await sql`SELECT 1 FROM pg_database WHERE datname='something_nice_here'`;
    if (!databases.length)
      await sql.unsafe('CREATE DATABASE something_nice_here OWNER snh_app');
  } finally {
    await sql.end();
  }
  return `postgresql://snh_app:${settings.appPassword}@127.0.0.1:${settings.port}/something_nice_here`;
}
export async function stopPortablePostgres() {
  if (await exists(resolve(data, 'PG_VERSION')))
    await run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv[2] === 'stop') {
    await stopPortablePostgres();
    console.info('Local PostgreSQL stopped.');
  } else {
    const url = await ensurePortablePostgres();
    if (!url)
      throw new Error(
        'Portable PostgreSQL was not found in the project pgsql folder.',
      );
    const envFile = resolve(root, '.env');
    const current = await readFile(envFile, 'utf8').catch(() => '');
    if (!/^DATABASE_URL=/m.test(current))
      await appendFile(
        envFile,
        `${current && !current.endsWith('\n') ? '\n' : ''}DATABASE_URL=${url}\n`,
        { mode: 0o600 },
      );
    console.info(
      'Local PostgreSQL ready at 127.0.0.1:55432. Credentials stay in .data and .env.',
    );
  }
}
