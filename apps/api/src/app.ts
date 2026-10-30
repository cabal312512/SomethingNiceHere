import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { bodyLimit } from 'hono/body-limit';
import { zValidator } from '@hono/zod-validator';
import {
  contributionSchema,
  discoverSchema,
  feedbackSchema,
  reportSchema,
  idSchema,
  profileSchema,
  termSchema,
  contentTopics,
  restoreSchema,
  importSchema,
  type Geo,
  type Backup,
  type ContentRecord,
  type Kind,
} from '@snh/contracts';
import type { AppConfig } from '@snh/config';
import { DomainError } from '@snh/domain/errors';
import {
  GardenService,
  deliveryTime,
  visibleInPocket,
  reviewFlags,
  assessContribution,
  detectContentLocale,
  type Repository,
} from '@snh/domain';
import { MAX_BODY_BYTES, SESSION_LIFETIME_MS } from '@snh/shared';
import {
  clearSessionCookie,
  hash,
  headers,
  loadSession,
  sign,
  verify,
  randomToken,
  setSessionCookie,
  type ApiEnv,
} from './security';
import { createAdminApp } from './admin';
import { createAccountApp } from './account';
import { createRelayApp } from './relay';
import { createJournalApp } from './journal';
import { writeQuota } from './write-quota';
import { createCanvasApp, type CanvasLive } from './canvas';
import { createBackupFeature, MAX_BACKUP_BYTES } from './backup';
import { assertApprovedTags, tagLinks } from '@snh/domain/tags';

type Options = {
  canvasLive?: CanvasLive;
  repo: Repository;
  config: AppConfig;
  clientAddress?: (request: Request) => string;
  clientLocation?: (request: Request) => Geo;
};
export function createApp({
  canvasLive,
  repo,
  config,
  clientAddress = () => 'unavailable',
  clientLocation = () => ({}),
}: Options) {
  const service = new GardenService(repo);
  const backups = createBackupFeature(repo, canvasLive);
  const requireOpen = async (kind?: Kind, write = false) => {
    const { config: settings } = await repo.admin.controls();
    if (kind && !settings.modules[kind].enabled)
      throw new DomainError('MODULE_DISABLED', 403);
    if (
      write &&
      (settings.readOnly ||
        !settings.submissions ||
        (kind && !settings.modules[kind].submissions))
    )
      throw new DomainError('SUBMISSIONS_PAUSED', 403);
  };
  const errorBody = (code: string, requestId: string) => ({
    error: { code, requestId },
  });
  const validationHook = (result: { success: boolean }) => {
    if (!result.success) throw new DomainError('INVALID_INPUT', 400);
  };
  return new Hono<ApiEnv>()
    .use('*', async (c, next) => {
      const id = crypto.randomUUID();
      c.set('requestId', id);
      for (const [key, value] of Object.entries(headers)) c.header(key, value);
      c.header('X-Request-Id', id);
      c.header('Cache-Control', 'no-store');
      if (config.APP_ENV === 'production')
        c.header('Strict-Transport-Security', 'max-age=31536000');
      await next();
    })
    .use('/api/*', backups.guard)
    .use('/api/*', (c, next) =>
      bodyLimit({
        maxSize:
          c.req.path === '/api/admin/backup/preview'
            ? MAX_BACKUP_BYTES
            : c.req.path.startsWith('/api/journal') ||
                c.req.path.startsWith('/api/admin/journal') ||
                c.req.path.startsWith('/api/relay/') ||
                c.req.path === '/api/admin/relay'
              ? 64 * 1024
              : c.req.path === '/api/pocket/import'
                ? 2 * 1024 * 1024
                : c.req.path === '/api/pocket/profile'
                  ? 24 * 1024
                  : MAX_BODY_BYTES,
        onError: (c) =>
          c.json(errorBody('BODY_TOO_LARGE', c.get('requestId')), 413),
      })(c, next),
    )
    .use('/api/*', async (c, next) => {
      const path = c.req.path;
      const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method);
      const origin = c.req.header('origin');
      const expectedOrigin = path.startsWith('/api/admin/')
        ? (config.ADMIN_ORIGIN ?? config.APP_ORIGIN)
        : config.APP_ORIGIN;
      const backupUpload =
        path === '/api/admin/backup/preview' && c.req.method === 'POST';
      if (
        (origin && origin !== expectedOrigin) ||
        c.req.header('sec-fetch-site') === 'cross-site'
      )
        throw new DomainError('ORIGIN_DENIED', 403);
      if (
        unsafe &&
        !path.startsWith('/api/admin/') &&
        origin !== config.APP_ORIGIN
      )
        throw new DomainError('ORIGIN_DENIED', 403);
      if (
        unsafe &&
        c.req.method !== 'DELETE' &&
        !backupUpload &&
        !c.req
          .header('content-type')
          ?.toLowerCase()
          .startsWith('application/json')
      )
        return c.json(errorBody('JSON_REQUIRED', c.get('requestId')), 415);
      if (
        backupUpload &&
        c.req.header('content-type')?.split(';', 1)[0]?.toLowerCase() !==
          'application/gzip'
      )
        return c.json(errorBody('BACKUP_INVALID', c.get('requestId')), 415);
      const minute = Math.floor(Date.now() / 60000);
      const ipHash = await sign(
        config.SESSION_SECRET,
        `rate:${clientAddress(c.req.raw)}`,
      );
      if (
        !(await repo.limit(
          `request:${ipHash}:${minute}`,
          120,
          (minute + 1) * 60000,
        ))
      ) {
        c.header('Retry-After', '60');
        throw new DomainError('RATE_LIMITED', 429);
      }
      if (
        !path.startsWith('/api/admin/') &&
        (unsafe ||
          path === '/api/mine' ||
          path.startsWith('/api/pocket/') ||
          path.startsWith('/api/account/') ||
          (path.startsWith('/api/relay/') && path !== '/api/relay/public') ||
          path.startsWith('/api/canvas/') ||
          path.startsWith('/api/journal'))
      ) {
        try {
          await loadSession(c, repo, config);
        } catch (error) {
          // Story browsing is public; a valid login enriches it with private history.
          if (!(
            c.req.method === 'GET' &&
            path.startsWith('/api/relay/') &&
            error instanceof DomainError &&
            error.code === 'SESSION_EXPIRED'
          ))
            throw error;
        }
        if (
          unsafe &&
          !(await verify(
            config.SESSION_SECRET,
            `csrf:${c.get('token')}`,
            c.req.header('x-csrf-token') ?? '',
          ))
        )
          throw new DomainError('CSRF_DENIED', 403);
        if (unsafe) {
          const hour = Math.floor(Date.now() / 3600000);
          if (path === '/api/pocket/import' || path === '/api/pocket/restore') {
            const max = path.endsWith('import') ? 3 : 12;
            if (
              !(await repo.limit(
                `transfer:${path}:${ipHash}:${hour}`,
                max,
                (hour + 1) * 3600000,
              ))
            )
              throw new DomainError('RATE_LIMITED', 429);
          }
          const bodyAction =
            path === '/api/relay/action' ||
            path.startsWith('/api/journal/habitat/')
              ? (await c.req.json<{ action?: unknown }>().catch(() => null))
                  ?.action
              : undefined;
          const { bucket: action, allowance } = writeQuota(
            path,
            bodyAction,
            c.req.method,
          );
          const identityAllowed = await repo.limit(
            `${action}:${c.get('session').id}:${hour}`,
            allowance,
            (hour + 1) * 3600000,
          );
          const ipAllowed = await repo.limit(
            `${action}:${ipHash}:${hour}`,
            allowance * 3,
            (hour + 1) * 3600000,
          );
          if (!identityAllowed || !ipAllowed) {
            c.header(
              'X-RateLimit-Limit',
              String(!identityAllowed ? allowance : allowance * 3),
            );
            c.header('X-RateLimit-Window', '3600');
            c.header('X-RateLimit-Reset', String((hour + 1) * 3600000));
            c.header(
              'Retry-After',
              String(
                Math.max(
                  1,
                  Math.ceil(((hour + 1) * 3600000 - Date.now()) / 1000),
                ),
              ),
            );
            throw new DomainError('RATE_LIMITED', 429);
          }
        }
      }
      if (path === '/api/session') {
        const hour = Math.floor(Date.now() / 3600000);
        // Bound bootstrap calls too, so deleting cookies cannot bypass posting quotas.
        if (
          !(await repo.limit(
            `session:${ipHash}:${hour}`,
            60,
            (hour + 1) * 3600000,
          ))
        )
          throw new DomainError('RATE_LIMITED', 429);
      }
      await next();
    })
    .get('/api/health', (c) => c.json({ ok: true }))
    .get('/api/site', async (c) => c.json((await repo.admin.controls()).config))
    .get('/api/tags', async (c) =>
      c.json({ tags: await repo.tags.published() }),
    )
    .get('/api/session', async (c) => {
      await loadSession(
        c,
        repo,
        config,
        true,
        cleanGeo(clientLocation(c.req.raw)),
      );
      return c.json({
        csrf: await sign(config.SESSION_SECRET, `csrf:${c.get('token')}`),
        expiresAt:
          c.get('login')?.expiresAt ?? Date.now() + SESSION_LIFETIME_MS,
      });
    })
    .get(
      '/api/discover',
      zValidator('query', discoverSchema, validationHook),
      async (c) => {
        const query = c.req.valid('query');
        await requireOpen(query.kind);
        return c.json({
          item: await service.discover(query),
        });
      },
    )
    .post(
      '/api/contributions',
      zValidator('json', contributionSchema, validationHook),
      async (c) => {
        await requireOpen(c.req.valid('json').kind, true);
        return c.json(
          await service.submit(c.req.valid('json'), c.get('session').id),
          201,
        );
      },
    )
    .get('/api/content/:id/stats', async (c) => {
      const id = idSchema.parse(c.req.param('id'));
      const item = await repo.content(id);
      if (item) await requireOpen(item.kind);
      await service.available(id);
      return c.json(await repo.stats(id));
    })
    .post(
      '/api/content/:id/feedback',
      zValidator('json', feedbackSchema, validationHook),
      async (c) => {
        const item = await repo.content(idSchema.parse(c.req.param('id')));
        await requireOpen(item?.kind, true);
        return c.json(
          await service.feedback(
            idSchema.parse(c.req.param('id')),
            c.get('session').id,
            c.req.valid('json'),
          ),
        );
      },
    )
    .post(
      '/api/content/:id/report',
      zValidator('json', reportSchema, validationHook),
      async (c) => {
        const item = await repo.content(idSchema.parse(c.req.param('id')));
        const settings = (await repo.admin.controls()).config;
        if (settings.readOnly) throw new DomainError('SUBMISSIONS_PAUSED', 403);
        await requireOpen(item?.kind);
        await service.report(
          idSchema.parse(c.req.param('id')),
          c.get('session').id,
          c.req.valid('json').reason,
        );
        return c.json({ ok: true });
      },
    )
    .get('/api/mine', async (c) => {
      const rows = await repo.own(c.get('session').id);
      const now = Date.now();
      const waiting = rows.filter(
        (row) => row.letterToSelf && row.availableAt > now,
      );
      return c.json({
        items: rows
          .filter((row) => visibleInPocket(row, now))
          .map(({ ownerId: _owner, ...row }) => row),
        nextDeliveryAt: waiting.length
          ? Math.min(...waiting.map((row) => row.availableAt))
          : null,
      });
    })
    .get('/api/pocket/profile', async (c) =>
      c.json(await repo.profile(c.get('session').id)),
    )
    .put(
      '/api/pocket/profile',
      zValidator('json', profileSchema, validationHook),
      async (c) => {
        const profile = {
          ...c.req.valid('json'),
          terms: { mood: [], category: [], condition: [] },
          termLinks: [],
        };
        if (reviewFlags(profile.origin.label).length)
          throw new DomainError('CONTENT_REVIEW_REQUIRED', 400);
        await repo.updateProfile(c.get('session').id, profile);
        return c.json({ ok: true });
      },
    )
    .post(
      '/api/pocket/terms',
      zValidator('json', termSchema, validationHook),
      async (c) => {
        await requireOpen(undefined, true);
        const day = Math.floor(Date.now() / 86400000);
        if (
          !(await repo.limit(
            `tag-suggest:${c.get('session').id}:${day}`,
            12,
            (day + 1) * 86400000,
          ))
        )
          throw new DomainError('RATE_LIMITED', 429);
        const row = await repo.tags.suggest(c.req.valid('json'));
        // Pending and rejected vocabulary never returns its content to the public picker.
        return c.json({
          status:
            row.status === 'published'
              ? ('published' as const)
              : row.status === 'pending'
                ? ('pending' as const)
                : ('unavailable' as const),
        });
      },
    )
    .post('/api/pocket/export', async (c) => {
      const id = c.get('session').id;
      const recoveryKey = c.get('account') ? '' : randomToken();
      if (recoveryKey)
        await repo.saveCredential({
          tokenHash: await hash(recoveryKey),
          sessionId: id,
          kind: 'recovery',
          createdAt: Date.now(),
        });
      const backup: Backup = {
        format: 'something-nice-here',
        version: 1,
        exportedAt: new Date().toISOString(),
        recoveryKey,
        ...(c.get('account')
          ? { account: { username: c.get('account')!.username } }
          : {}),
        receipts: (await repo.ownReceipts(id)).map(
          ({ reviewFlags: _flags, ...row }) => row,
        ),
        profile: (await repo.profile(id)).profile,
        contributions: (await repo.own(id)).map(
          ({ ownerId: _id, reviewFlags: _flags, ...row }) => row,
        ),
        interactions: (await repo.interactions(id)).map(
          ({ sessionId: _id, ...row }) => row,
        ),
      };
      c.header(
        'Content-Disposition',
        'attachment; filename="something-nice-here-backup.json"',
      );
      return c.json(backup);
    })
    .post(
      '/api/pocket/restore',
      zValidator('json', restoreSchema, validationHook),
      async (c) => {
        const restored = await repo.recovery(
          await hash(c.req.valid('json').recoveryKey),
        );
        if (!restored) throw new DomainError('RECOVERY_NOT_FOUND', 404);
        const token = randomToken();
        await repo.saveCredential({
          tokenHash: await hash(token),
          sessionId: restored.id,
          kind: 'browser',
          createdAt: Date.now(),
        });
        setSessionCookie(c, config, token);
        return c.json({ ok: true });
      },
    )
    .post(
      '/api/pocket/import',
      zValidator('json', importSchema, validationHook),
      async (c) => {
        const { profile: oldProfile, contributions } = c.req.valid('json');
        const profile = {
          ...oldProfile,
          terms: { mood: [], category: [], condition: [] },
          termLinks: [],
        };
        if (reviewFlags(profile.origin.label).length)
          throw new DomainError('CONTENT_REVIEW_REQUIRED', 400);
        await requireOpen(undefined, true);
        for (const kind of new Set(contributions.map((row) => row.kind)))
          await requireOpen(kind, true);
        const now = Date.now();
        const tags = await repo.tags.published();
        for (const contribution of contributions)
          assertApprovedTags(contribution, tags);
        const rows: ContentRecord[] = contributions.map(
          ({ website: _trap, delayDays, deliverAt, ...fields }) => ({
            ...fields,
            locale: detectContentLocale(fields),
            topics: contentTopics(fields, tagLinks(tags)),
            id: crypto.randomUUID(),
            ownerId: c.get('session').id,
            seed: false,
            ...assessContribution(fields),
            createdAt: now,
            availableAt: deliveryTime({ ...fields, delayDays, deliverAt }, now),
          }),
        );
        return c.json({
          imported: await repo.importContent(
            c.get('session').id,
            profile,
            rows,
          ),
        });
      },
    )
    .delete('/api/pocket/recovery', async (c) => {
      await repo.revokeRecovery(c.get('session').id);
      return c.json({ ok: true });
    })
    .delete('/api/contributions/:id', async (c) => {
      const removed = await repo.removeContent(
        idSchema.parse(c.req.param('id')),
        c.get('session').id,
      );
      if (!removed) throw new DomainError('NOT_FOUND', 404);
      return c.json({ ok: true });
    })
    .delete('/api/me', async (c) => {
      await repo.forget(c.get('session').id);
      clearSessionCookie(c, config);
      return c.json({ ok: true });
    })
    .route('/api/journal', createJournalApp(repo))
    .route(
      '/api/canvas',
      createCanvasApp(repo, config, clientAddress, canvasLive),
    )
    .route('/api/relay', createRelayApp(repo))
    .route('/api/account', createAccountApp(repo, config, clientAddress))
    .route(
      '/api/admin',
      createAdminApp(repo, config, clientAddress, backups.app, canvasLive),
    )
    .notFound((c) => c.json(errorBody('NOT_FOUND', c.get('requestId')), 404))
    .onError((error, c) => {
      const invalid =
        error.name === 'ZodError' ||
        (error instanceof HTTPException && error.status === 400);
      const code =
        error instanceof DomainError
          ? error.code
          : invalid
            ? 'INVALID_INPUT'
            : 'INTERNAL_ERROR';
      const status =
        error instanceof DomainError ? error.status : invalid ? 400 : 500;
      console[status >= 500 ? 'error' : 'warn'](
        JSON.stringify({
          level: status >= 500 ? 'error' : 'warn',
          event: 'request_failed',
          code,
          requestId: c.get('requestId'),
        }),
      );
      return c.json(errorBody(code, c.get('requestId')), status);
    });
}
export type AppType = ReturnType<typeof createApp>;
function cleanGeo(geo: Geo): Geo {
  return {
    ...(/^[A-Z]{2}$/.test(geo.country ?? '') && geo.country !== 'XX'
      ? { country: geo.country }
      : {}),
    ...(geo.region && /^[\p{L}\p{N}\s.-]{1,40}$/u.test(geo.region)
      ? { region: geo.region }
      : {}),
  };
}
