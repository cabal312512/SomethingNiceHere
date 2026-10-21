import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { verifyPassword, passwordHash } from './password';
import type { AppConfig } from '@snh/config';
import { DomainError } from '@snh/domain/errors';
import { type Repository } from '@snh/domain';
import { auditEntry, canAdmin } from '@snh/domain/admin';
import {
  idSchema,
  moderationSchema,
  tagQuerySchema,
  adminTagSchema,
  updateTagSchema,
} from '@snh/contracts';
import {
  adminLoginSchema,
  adminQuerySchema,
  adminModerateSchema,
  adminPurgeSchema,
  adminReportsSchema,
  adminControlsSchema,
  databaseQuerySchema,
  databaseMutationSchema,
  adminPasswordResetSchema,
  type AdminActor,
} from '@snh/contracts/admin';
import { hash, sign, verify, randomToken, type ApiEnv } from './security';
import { createBackupFeature } from './backup';
import { relayAdminActionSchema } from '@snh/contracts/relay';
import { adminRelay } from '@snh/domain/relay';
import { createJournalAdminApp } from './journal';
import { createCanvasAdminApp, type CanvasLive } from './canvas';
import { createFeatureControls } from './feature-controls';
import { createCaptcha, checkCaptcha } from './captcha';
import { adminAccountCreateSchema, accountView } from '@snh/contracts/account';

type AdminEnv = {
  Variables: ApiEnv['Variables'] & {
    admin: AdminActor;
    adminToken: string;
    adminExpires: number;
  };
};
const lifetime = 8 * 60 * 60 * 1000;
export function createAdminApp(
  repo: Repository,
  config: AppConfig,
  address: (request: Request) => string,
  backupApp = createBackupFeature(repo).app,
  canvasLive?: CanvasLive,
) {
  const cookie =
    config.APP_ENV === 'production' ? '__Host-snh_admin' : 'snh_admin_dev';
  const captchaCookie =
    config.APP_ENV === 'production'
      ? '__Host-snh_admin_challenge'
      : 'snh_admin_challenge_dev';
  const cookieOptions = {
    path: '/',
    httpOnly: true,
    secure: config.APP_ENV === 'production',
    sameSite: 'Strict' as const,
  };
  const credentialVersion = sign(
    config.SESSION_SECRET,
    `admin:${config.ADMIN_USERNAME ?? ''}:${config.ADMIN_PASSWORD_HASH ?? ''}`,
  );
  const owner: AdminActor = {
    id: 'owner',
    username: config.ADMIN_USERNAME ?? 'owner',
    role: 'owner',
  };
  const query = (raw: Record<string, string>) => adminQuerySchema.parse(raw);
  return (
    new Hono<AdminEnv>()
      .use('*', async (c, next) => {
        const path = c.req.path;
        const legacy =
          (path === '/api/admin/queue' && c.req.method === 'GET') ||
          (/^\/api\/admin\/[0-9a-f-]{36}$/i.test(path) &&
            c.req.method === 'POST');
        const bearer = c.req.header('authorization')?.replace(/^Bearer /, '');
        if (
          legacy &&
          bearer &&
          config.ADMIN_TOKEN &&
          (await verify(
            await hash(config.ADMIN_TOKEN),
            'admin',
            await sign(await hash(bearer), 'admin'),
          ))
        ) {
          c.set('admin', { ...owner, username: 'cli-owner' });
          c.set('adminToken', '');
          await next();
          return;
        }
        const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method);
        if (
          unsafe &&
          c.req.header('origin') !== (config.ADMIN_ORIGIN ?? config.APP_ORIGIN)
        )
          throw new DomainError('ORIGIN_DENIED', 403);
        if (
          (path === '/api/admin/login' && c.req.method === 'POST') ||
          (path === '/api/admin/captcha' && c.req.method === 'GET')
        ) {
          await next();
          return;
        }
        const token = getCookie(c, cookie);
        const session =
          token && /^[a-f0-9]{64}$/.test(token)
            ? await repo.admin.session(await hash(token))
            : undefined;
        if (
          !session ||
          session.expiresAt <= Date.now() ||
          session.credentialVersion !== (await credentialVersion) ||
          !config.ADMIN_PASSWORD_HASH
        ) {
          if (session) await repo.admin.revokeSession(session.tokenHash);
          deleteCookie(c, cookie, cookieOptions);
          throw new DomainError('ADMIN_SESSION_EXPIRED', 403);
        }
        if (
          unsafe &&
          !(await verify(
            config.SESSION_SECRET,
            `admin-csrf:${token}`,
            c.req.header('x-csrf-token') ?? '',
          ))
        )
          throw new DomainError('CSRF_DENIED', 403);
        c.set('admin', session.actor);
        c.set('adminToken', token!);
        c.set('adminExpires', session.expiresAt);
        await next();
      })
      .get('/captcha', async (c) => {
        const period = Math.floor(Date.now() / 900000),
          ip = await sign(
            config.SESSION_SECRET,
            `admin-ip:${address(c.req.raw)}`,
          );
        if (
          !(await repo.limit(
            `admin-captcha:${ip}:${period}`,
            30,
            (period + 1) * 900000,
          ))
        ) {
          c.header('Retry-After', '900');
          throw new DomainError('RATE_LIMITED', 429);
        }
        const previous = getCookie(c, captchaCookie),
          identity =
            previous && /^[a-f0-9]{64}$/.test(previous)
              ? previous
              : randomToken();
        setCookie(c, captchaCookie, identity, {
          ...cookieOptions,
          maxAge: 300,
        });
        return c.json(
          await createCaptcha(config.SESSION_SECRET, identity, 'admin-login'),
        );
      })
      .post('/login', async (c) => {
        const period = Math.floor(Date.now() / 900000);
        const expires = (period + 1) * 900000;
        const ip = await sign(
          config.SESSION_SECRET,
          `admin-ip:${address(c.req.raw)}`,
        );
        // Apply a cheap distributed limit before parsing credentials or running Argon2.
        if (!(await repo.limit(`admin-login-ip:${ip}:${period}`, 6, expires))) {
          c.header('Retry-After', '900');
          throw new DomainError('RATE_LIMITED', 429);
        }
        const input = adminLoginSchema.parse(await c.req.json());
        const accountKey = await sign(
          config.SESSION_SECRET,
          `admin-user:${input.username.toLowerCase()}`,
        );
        if (
          !(await repo.limit(
            `admin-login-user:${accountKey}:${period}`,
            30,
            expires,
          )) ||
          !(await repo.limit(`admin-login-global:${period}`, 100, expires))
        ) {
          c.header('Retry-After', '900');
          throw new DomainError('RATE_LIMITED', 429);
        }
        await checkCaptcha(
          repo,
          config.SESSION_SECRET,
          getCookie(c, captchaCookie) ?? '',
          'admin-login',
          input.challenge,
          input.captcha,
        );
        const valid = config.ADMIN_PASSWORD_HASH
          ? await verifyPassword(input.password, config.ADMIN_PASSWORD_HASH)
          : false;
        if (!valid || input.username !== config.ADMIN_USERNAME) {
          await repo.admin.audit(
            auditEntry('anonymous', 'login.failed', 'authentication'),
          );
          throw new DomainError('INVALID_CREDENTIALS', 403);
        }
        const old = getCookie(c, cookie);
        if (old && /^[a-f0-9]{64}$/.test(old))
          await repo.admin.revokeSession(await hash(old));
        const token = randomToken();
        const expiresAt = Date.now() + lifetime;
        await repo.admin.createSession({
          tokenHash: await hash(token),
          actor: owner,
          createdAt: Date.now(),
          expiresAt,
          credentialVersion: await credentialVersion,
        });
        await repo.admin.audit(
          auditEntry(owner.username, 'login.succeeded', 'authentication'),
        );
        setCookie(c, cookie, token, {
          ...cookieOptions,
          maxAge: lifetime / 1000,
        });
        deleteCookie(c, captchaCookie, cookieOptions);
        return c.json({
          actor: owner,
          csrf: await sign(config.SESSION_SECRET, `admin-csrf:${token}`),
          expiresAt,
        });
      })
      .get('/session', async (c) =>
        c.json({
          actor: c.get('admin'),
          csrf: await sign(
            config.SESSION_SECRET,
            `admin-csrf:${c.get('adminToken')}`,
          ),
          expiresAt: c.get('adminExpires'),
        }),
      )
      .post('/logout', async (c) => {
        await repo.admin.revokeSession(await hash(c.get('adminToken')));
        await repo.admin.audit(
          auditEntry(c.get('admin').username, 'logout', 'authentication'),
        );
        deleteCookie(c, cookie, cookieOptions);
        return c.json({ ok: true });
      })
      .post('/sessions/revoke', async (c) => {
        canAdmin(c.get('admin'), 'sessions');
        await repo.admin.revokeAll(c.get('admin').id);
        await repo.admin.audit(
          auditEntry(
            c.get('admin').username,
            'sessions.revoke',
            'authentication',
          ),
        );
        deleteCookie(c, cookie, cookieOptions);
        return c.json({ ok: true });
      })
      .post('/accounts', async (c) => {
        if (c.get('admin').role !== 'owner')
          throw new DomainError('FORBIDDEN', 403);
        const input = adminAccountCreateSchema.parse(await c.req.json()),
          now = Date.now(),
          code = randomToken();
        const created = await repo.accounts.adminCreate({
          id: crypto.randomUUID(),
          userId: crypto.randomUUID(),
          username: input.username,
          email: input.email || null,
          passwordHash: await passwordHash(input.password),
          recoveryHash: await hash('account-recovery:' + code),
          version: 0,
          createdAt: now,
          updatedAt: now,
          passwordChangedAt: now,
          recoveryUpdatedAt: now,
        });
        await repo.admin.audit(
          auditEntry(
            c.get('admin').username,
            'account.create',
            'accounts',
            created.id,
            null,
            { username: created.username },
          ),
        );
        return c.json(
          { account: accountView(created), recoveryCode: code },
          201,
        );
      })
      .route('/features', createFeatureControls(repo, canvasLive))
      .route('/journal', createJournalAdminApp(repo))
      .route('/canvas', createCanvasAdminApp(repo, canvasLive))
      .get('/relay', async (c) => {
        if (c.get('admin').role !== 'owner')
          throw new DomainError('FORBIDDEN', 403);
        return c.json(await repo.relay.read());
      })
      .post('/relay', async (c) => {
        if (c.get('admin').role !== 'owner')
          throw new DomainError('FORBIDDEN', 403);
        const input = relayAdminActionSchema.parse(await c.req.json());
        const result = await repo.relay.atomic((s) => {
          adminRelay(s, input, Date.now());
          return s;
        });
        await repo.admin.audit(
          auditEntry(
            c.get('admin').username,
            `relay.${input.action}`,
            'relay',
            'storyId' in input ? input.storyId : undefined,
            null,
            input.action === 'editTurn'
              ? { ...input, body: undefined, bodyLength: input.body.length }
              : input,
          ),
        );
        return c.json(result);
      })
      .route('/backup', backupApp)
      .get('/overview', async (c) => c.json(await repo.admin.overview()))
      .get('/tags', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        return c.json(
          await repo.tags.list(tagQuerySchema.parse(c.req.query())),
        );
      })
      .post('/tags', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        return c.json(
          await repo.tags.create(adminTagSchema.parse(await c.req.json())),
        );
      })
      .put('/tags/:id', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        return c.json(
          await repo.tags.update(
            idSchema.parse(c.req.param('id')),
            updateTagSchema.parse(await c.req.json()),
          ),
        );
      })
      .get('/database', async (c) => {
        canAdmin(c.get('admin'), 'database');
        return c.json(
          repo.admin.database
            ? await repo.admin.database.catalog()
            : {
                available: false,
                updatedAt: Date.now(),
                tables: [],
                relations: [],
              },
        );
      })
      .get('/database/:table', async (c) => {
        canAdmin(c.get('admin'), 'database');
        if (!repo.admin.database)
          throw new DomainError('DATABASE_UNAVAILABLE', 409);
        return c.json(
          await repo.admin.database.rows(
            c.req.param('table'),
            databaseQuerySchema.parse(c.req.query()),
          ),
        );
      })
      .post('/database/:table', async (c) => {
        canAdmin(c.get('admin'), 'database');
        if (!repo.admin.database)
          throw new DomainError('DATABASE_UNAVAILABLE', 409);
        await repo.admin.database.mutate(
          c.get('admin'),
          c.req.param('table'),
          databaseMutationSchema.parse(await c.req.json()),
        );
        return c.json({ ok: true });
      })
      .post('/database/:table/preview', async (c) => {
        canAdmin(c.get('admin'), 'database');
        if (!repo.admin.database)
          throw new DomainError('DATABASE_UNAVAILABLE', 409);
        return c.json(
          await repo.admin.database.impact(
            c.req.param('table'),
            databaseMutationSchema.parse(await c.req.json()),
          ),
        );
      })
      .post('/accounts/:id/password', async (c) => {
        canAdmin(c.get('admin'), 'database');
        if (!repo.admin.database)
          throw new DomainError('DATABASE_UNAVAILABLE', 409);
        const input = adminPasswordResetSchema.parse(await c.req.json());
        const period = Math.floor(Date.now() / 60000);
        if (
          !(await repo.limit(
            `admin-password:${c.get('admin').id}:${period}`,
            10,
            (period + 1) * 60000,
          ))
        )
          throw new DomainError('RATE_LIMITED', 429);
        const encoded = await passwordHash(input.password);
        await repo.admin.database.resetPassword(
          c.get('admin'),
          idSchema.parse(c.req.param('id')),
          input.revision,
          encoded,
        );
        return c.json({ ok: true });
      })
      .get('/items', async (c) =>
        c.json(await repo.admin.items(query(c.req.query()))),
      )
      .get('/items/:target/:id', async (c) => {
        const target = c.req.param('target');
        if (target !== 'content' && target !== 'receipt')
          throw new DomainError('INVALID_INPUT', 400);
        const detail = await repo.admin.detail(
          target,
          idSchema.parse(c.req.param('id')),
        );
        if (!detail) throw new DomainError('NOT_FOUND', 404);
        return c.json(detail);
      })
      .post('/moderate', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        const { items, action, reason } = adminModerateSchema.parse(
          await c.req.json(),
        );
        await repo.admin.moderate(c.get('admin'), items, action, reason);
        return c.json({ ok: true });
      })
      .post('/trash/purge', async (c) => {
        canAdmin(c.get('admin'), 'purge');
        const { items } = adminPurgeSchema.parse(await c.req.json());
        await repo.admin.purge(c.get('admin'), items);
        return c.json({ ok: true });
      })
      .get('/reports', async (c) =>
        c.json(await repo.admin.reports(query(c.req.query()))),
      )
      .post('/reports/resolve', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        await repo.admin.resolveReports(
          c.get('admin'),
          adminReportsSchema.parse(await c.req.json()),
        );
        return c.json({ ok: true });
      })
      .get('/controls', async (c) => {
        canAdmin(c.get('admin'), 'controls');
        return c.json(await repo.admin.controls());
      })
      .put('/controls', async (c) => {
        canAdmin(c.get('admin'), 'controls');
        const {
          version,
          config: settings,
          reason,
        } = adminControlsSchema.parse(await c.req.json());
        return c.json(
          await repo.admin.setControls(
            c.get('admin'),
            version,
            settings,
            reason,
          ),
        );
      })
      .get('/audit', async (c) =>
        c.json(await repo.admin.logs(query(c.req.query()))),
      )
      .get('/queue', async (c) => c.json(await repo.reviewQueue()))
      // Backwards-compatible local CLI, routed through the same transaction and audit system.
      .post('/:id', async (c) => {
        canAdmin(c.get('admin'), 'moderate');
        const id = idSchema.parse(c.req.param('id'));
        const { target, status } = moderationSchema.parse(await c.req.json());
        const detail = await repo.admin.detail(target, id);
        if (!detail) throw new DomainError('NOT_FOUND', 404);
        if (detail.item.status === status) return c.json({ ok: true });
        await repo.admin.moderate(
          c.get('admin'),
          [{ id, target, version: detail.item.version }],
          status === 'published'
            ? detail.item.status === 'pending'
              ? 'approve'
              : 'restore'
            : 'reject',
          'CLI',
        );
        return c.json({ ok: true });
      })
  );
}
