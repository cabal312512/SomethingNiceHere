import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from '@snh/config';
import { LocalRepository } from '@snh/database/local';
import { createPostgresRepository } from '@snh/database';
import { randomToken } from './security';
export async function nodeRuntime() {
  const env = { ...process.env };
  if (env.APP_ENV !== 'production') {
    const dir = resolve(env.DATA_DIR ?? '.data');
    await mkdir(dir, { recursive: true });
    const path = resolve(dir, 'secrets.json');
    let secrets: { SESSION_SECRET: string; ADMIN_TOKEN: string };
    try {
      secrets = JSON.parse(await readFile(path, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      secrets = { SESSION_SECRET: randomToken(), ADMIN_TOKEN: randomToken() };
      await writeFile(path, JSON.stringify(secrets), {
        mode: 0o600,
        flag: 'wx',
      });
    }
    env.SESSION_SECRET ??= secrets.SESSION_SECRET;
    env.ADMIN_TOKEN ??= secrets.ADMIN_TOKEN;
  }
  const config = parseEnv(env);
  if (config.DATABASE_URL) {
    const db = createPostgresRepository(config.DATABASE_URL);
    await db.initialize();
    return { repo: db.repo, config, close: db.close };
  }
  return {
    repo: await LocalRepository.open(resolve(config.DATA_DIR, 'garden.json')),
    config,
    close: async () => {},
  };
}
