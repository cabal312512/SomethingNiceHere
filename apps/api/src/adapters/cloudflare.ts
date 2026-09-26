import { parseEnv } from '@snh/config';
import { createPostgresRepository } from '@snh/database';
import { createApp } from '../app';
import type { Geo } from '@snh/contracts';
let initialized: Promise<unknown> | undefined;
type Bindings = {
  APP_ORIGIN: string;
  SESSION_SECRET: string;
  ADMIN_TOKEN?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_ORIGIN?: string;
  DATABASE_URL?: string;
  HYPERDRIVE?: { connectionString: string };
  ASSETS: { fetch: (request: Request) => Promise<Response> };
};
export default {
  async fetch(
    request: Request,
    env: Bindings,
    context: { waitUntil: (promise: Promise<unknown>) => void },
  ) {
    if (!new URL(request.url).pathname.startsWith('/api/'))
      return env.ASSETS.fetch(request);
    const config = parseEnv({
      ...env,
      APP_ENV: 'production',
      DATABASE_URL: env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL,
    });
    const database = createPostgresRepository(config.DATABASE_URL!, 5);
    try {
      initialized ??= database.initialize().catch((error) => {
        initialized = undefined;
        throw error;
      });
      await initialized;
    } catch (error) {
      await database.close();
      throw error;
    }
    const app = createApp({
      repo: database.repo,
      config,
      clientAddress: () =>
        request.headers.get('CF-Connecting-IP') ?? 'unavailable',
      clientLocation: () => {
        const cf = (request as Request & { cf?: Geo }).cf;
        return { country: cf?.country, region: cf?.region };
      },
    });
    try {
      return await app.fetch(request);
    } finally {
      context.waitUntil(database.close());
    }
  },
};
