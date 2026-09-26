import { parseEnv } from '@snh/config';
import { createPostgresRepository } from '@snh/database';
import { createApp } from '../app';
import type { Geo } from '@snh/contracts';

let runtime: ReturnType<typeof initialize> | undefined;
async function initialize() {
  const config = parseEnv({ ...process.env, APP_ENV: 'production' });
  const database = createPostgresRepository(config.DATABASE_URL!, 3);
  await database.initialize();
  const addresses = new WeakMap<Request, string>();
  const locations = new WeakMap<Request, Geo>();
  const app = createApp({
    repo: database.repo,
    config,
    clientAddress: (request) => addresses.get(request) ?? 'unavailable',
    clientLocation: (request) => locations.get(request) ?? {},
  });
  return { app, addresses, locations };
}
export async function serverlessFetch(
  request: Request,
  clientAddress: string,
  location: Geo = {},
) {
  runtime ??= initialize().catch((error) => {
    runtime = undefined;
    throw error;
  });
  const ready = await runtime;
  ready.addresses.set(request, clientAddress);
  ready.locations.set(request, location);
  return ready.app.fetch(request);
}
