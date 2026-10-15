import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createApp } from './app';
import { nodeRuntime } from './runtime';
import { headers } from './security';
import { CanvasSocketHub } from './canvas-socket';
import type { Server } from 'node:http';

const runtime = await nodeRuntime();
const { config } = runtime;
const canvasLive = new CanvasSocketHub(runtime.repo, config);
const addresses = new WeakMap<Request, string>();
const api = createApp({
  ...runtime,
  canvasLive,
  clientAddress: (request) => addresses.get(request) ?? 'unavailable',
});
const app = new Hono();
app.use('*', async (c, next) => {
  addresses.set(
    c.req.raw,
    config.TRUST_PROXY
      ? (c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
          'unavailable')
      : (getConnInfo(c).remote.address ?? 'unavailable'),
  );
  await next();
});
app.route('/', api);
// The API router owns /api; its wildcard 404 is bypassed for static web requests.
const combined = new Hono();
combined.use('/api/*', async (c) => await app.fetch(c.req.raw, c.env));
let staticHeaders: Record<string, string> = {};
let notFoundPage: string | undefined;
try {
  staticHeaders = JSON.parse(
    await readFile(resolve('apps/web/dist/security-headers.json'), 'utf8'),
  );
  notFoundPage = await readFile(resolve('apps/web/dist/404.html'), 'utf8');
} catch {
  /* Development uses Astro's server. */
}
combined.use('*', async (c, next) => {
  for (const [key, value] of Object.entries({ ...headers, ...staticHeaders }))
    c.header(key, value);
  if (config.APP_ENV === 'production')
    c.header('Strict-Transport-Security', 'max-age=31536000');
  await next();
});
combined.use('*', serveStatic({ root: './apps/web/dist' }));
combined.notFound((c) =>
  notFoundPage ? c.html(notFoundPage, 404) : c.text('Not found', 404),
);
const server = serve(
  { fetch: combined.fetch, port: config.PORT, hostname: config.HOST },
  (info) =>
    console.info(
      JSON.stringify({ level: 'info', event: 'listening', port: info.port }),
    ),
);
canvasLive.attach(server as Server);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    canvasLive.close();
    server.close(() => {
      void runtime.close().then(() => process.exit(0));
    });
  });
