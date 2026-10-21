import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { createCaptcha, openChallenge } from '../../apps/api/src/captcha';
import { passwordHash, verifyPassword } from '../../apps/api/src/password';
import { parseEnv } from '../../packages/config/src/env';
import { MemoryRepository } from '../../packages/database/src/memory';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import { seedContent } from '../../packages/database/src/seed';
import {
  adminQuerySchema,
  siteConfigSchema,
  type AdminActor,
} from '../../packages/contracts/src/admin';
import {
  contributionSchema,
  tagQuerySchema,
} from '../../packages/contracts/src';
import { GardenService } from '../../packages/domain/src';

const origin = 'https://admin-test.example';
const password = 'admin-test-password-only';
let encoded: string;
beforeAll(async () => {
  encoded = await passwordHash(password);
});
const owner: AdminActor = {
  id: 'owner',
  username: 'test-owner',
  role: 'owner',
};
type Auth = { cookie: string; csrf: string };
describe('administrator security and lifecycle', () => {
  let repo: MemoryRepository, app: ReturnType<typeof createApp>;
  const config = () =>
    parseEnv({
      APP_ENV: 'production',
      APP_ORIGIN: origin,
      DATABASE_URL: 'postgres://unused',
      SESSION_SECRET: 'test-secret-that-is-at-least-32-characters',
      ADMIN_USERNAME: owner.username,
      ADMIN_PASSWORD_HASH: encoded,
    });
  beforeEach(() => {
    repo = new MemoryRepository();
    repo.state.content = structuredClone(seedContent.slice(0, 3)).map(
      (row) => ({ ...row, status: 'pending' }),
    );
    app = createApp({
      repo,
      config: config(),
      clientAddress: () => crypto.randomUUID(),
    });
  });
  const send = (path: string, body: unknown, auth?: Auth, method = 'POST') =>
    app.request(`/api/admin${path}`, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(auth ? { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  async function captcha() {
    const response = await send('/captcha', undefined, undefined, 'GET');
    expect(response.status).toBe(200);
    const proof = await response.json();
    return {
      challenge: proof.challenge as string,
      captcha: (await openChallenge(config().SESSION_SECRET, proof.challenge))
        .answer,
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    };
  }
  async function loginResponse() {
    const proof = await captcha();
    return send(
      '/login',
      {
        username: owner.username,
        password,
        challenge: proof.challenge,
        captcha: proof.captcha,
      },
      { cookie: proof.cookie, csrf: '' },
    );
  }
  async function login(): Promise<Auth> {
    const response = await loginResponse();
    expect(response.status).toBe(200);
    const data = await response.json();
    return {
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      csrf: data.csrf,
    };
  }
  it('requires a browser-bound, single-use CAPTCHA before checking administrator credentials', async () => {
    expect(
      (await send('/login', { username: owner.username, password })).status,
    ).toBe(400);
    const proof = await captcha();
    const input = {
      username: owner.username,
      password,
      challenge: proof.challenge,
      captcha: proof.captcha,
    };
    expect((await send('/login', input)).status).toBe(400);
    const bound = { cookie: proof.cookie, csrf: '' };
    const wrong = await send('/login', { ...input, captcha: 'WRONG' }, bound);
    expect(wrong.status).toBe(400);
    expect((await wrong.json()).error.code).toBe('CAPTCHA_INVALID');
    expect((await send('/login', input, bound)).status).toBe(400);
    expect(repo.state.adminSessions ?? []).toHaveLength(0);
    const fresh = await captcha();
    const foreign = {
      ...input,
      challenge: fresh.challenge,
      captcha: fresh.captcha,
    };
    expect(
      (
        await send('/login', foreign, {
          cookie: fresh.cookie.replace(/=.*/, '=' + 'a'.repeat(64)),
          csrf: '',
        })
      ).status,
    ).toBe(400);
    expect(
      (await send('/login', foreign, { cookie: fresh.cookie, csrf: '' }))
        .status,
    ).toBe(200);
  });
  it('rejects expired challenges and account-login challenges at the admin endpoint', async () => {
    const proof = await captcha(),
      bound = { cookie: proof.cookie, csrf: '' },
      identity = proof.cookie.split('=')[1]!,
      foreign = await createCaptcha(config().SESSION_SECRET, identity, 'login'),
      answer = (await openChallenge(config().SESSION_SECRET, foreign.challenge))
        .answer;
    expect(
      (
        await send(
          '/login',
          {
            username: owner.username,
            password,
            challenge: foreign.challenge,
            captcha: answer,
          },
          bound,
        )
      ).status,
    ).toBe(400);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 300001);
    try {
      expect(
        (
          await send(
            '/login',
            {
              username: owner.username,
              password,
              challenge: proof.challenge,
              captcha: proof.captcha,
            },
            bound,
          )
        ).status,
      ).toBe(400);
    } finally {
      clock.mockRestore();
    }
    expect(repo.state.adminSessions ?? []).toHaveLength(0);
  });
  it('requires authenticated CSRF-protected admin access to reset passwords and sends only hashes to storage', async () => {
    let capturedHash = '';
    const id = crypto.randomUUID();
    repo.admin.database = {
      catalog: async () => ({
        available: true,
        updatedAt: Date.now(),
        tables: [],
        relations: [],
      }),
      rows: async () => {
        throw new Error('Unused');
      },
      mutate: async () => {
        throw new Error('Unused');
      },
      impact: async () => ({
        token: 'a'.repeat(64),
        effects: [],
        preserved: [],
        messages: [],
      }),
      resetPassword: async (_actor, accountId, revision, hash) => {
        expect(accountId).toBe(id);
        expect(revision).toBe('123');
        capturedHash = hash;
      },
    };
    const input = { password: 'new-user-password-test', revision: '123' };
    expect((await send(`/accounts/${id}/password`, input)).status).toBe(403);
    const auth = await login();
    expect(
      (
        await send(`/accounts/${id}/password`, input, {
          ...auth,
          csrf: 'wrong',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await send(
          `/accounts/${id}/password`,
          { ...input, password: 'short' },
          auth,
        )
      ).status,
    ).toBe(400);
    const response = await send(`/accounts/${id}/password`, input, auth);
    expect(response.status).toBe(200);
    expect(JSON.stringify(await response.json())).not.toContain(input.password);
    expect(capturedHash).not.toContain(input.password);
    expect(await verifyPassword(input.password, capturedHash)).toBe(true);
    expect(
      (
        await send(
          '/database/public.accounts/preview',
          { operation: 'delete', key: { id }, revision: '123' },
          auth,
        )
      ).status,
    ).toBe(200);
  });
  it('requires admin credentials and CSRF to publish, keeps sources, and protects builtin tags', async () => {
    const tag = await repo.tags.suggest({
      scope: 'mood',
      value: '等一朵云',
      locale: 'zh',
    });
    const body = {
      label: tag.label,
      status: 'published',
      version: tag.version,
      target: 'tired',
      aliases: ['云慢慢来'],
    };
    expect((await send(`/tags/${tag.id}`, body, undefined, 'PUT')).status).toBe(
      403,
    );
    const auth = await login();
    expect(
      (await send(`/tags/${tag.id}`, body, { ...auth, csrf: 'wrong' }, 'PUT'))
        .status,
    ).toBe(403);
    expect((await send(`/tags/${tag.id}`, body, auth, 'PUT')).status).toBe(200);
    const row = (await repo.tags.list(tagQuerySchema.parse({ q: tag.label })))
      .items[0]!;
    expect(row).toMatchObject({
      status: 'published',
      provenance: { origin: 'user', adminEdited: true },
    });
    const created = await send(
      '/tags',
      { scope: 'category', label: '路上捡到光', aliases: ['闪光的一刻'] },
      auth,
    );
    expect(created.status).toBe(200);
    expect((await created.json()).provenance).toMatchObject({
      origin: 'admin',
      adminEdited: false,
    });
    const builtin = (
      await repo.tags.list(tagQuerySchema.parse({ scope: 'mood' }))
    ).items.find((t) => t.value === 'tired')!;
    const attempt = await send(
      `/tags/${builtin.id}`,
      {
        label: builtin.label,
        translations: builtin.translations,
        target: 'tired',
        status: 'deleted',
        version: 0,
      },
      auth,
      'PUT',
    );
    expect(attempt.status).toBe(409);
    expect((await attempt.json()).error.code).toBe('PROTECTED_TAG');
  });
  it('hashes with Argon2id and rejects incorrect credentials without exposing them', async () => {
    expect(encoded.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    expect(await verifyPassword(password + 'wrong', encoded)).toBe(false);
    const proof = await captcha();
    const response = await send(
      '/login',
      {
        username: 'unknown',
        password,
        challenge: proof.challenge,
        captcha: proof.captcha,
      },
      { cookie: proof.cookie, csrf: '' },
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('INVALID_CREDENTIALS');
    expect(JSON.stringify(repo.state.adminAudit)).not.toContain(password);
    expect(JSON.stringify(repo.state.adminAudit)).not.toContain('unknown');
  });
  it('protects every admin route; sessions use separate secure cookies and cannot bypass CSRF', async () => {
    for (const path of [
      '/overview',
      '/items',
      '/audit',
      '/reports',
      '/controls',
      '/session',
      '/database',
      '/database/public.content',
      '/tags',
    ])
      expect((await send(path, undefined, undefined, 'GET')).status).toBe(403);
    const response = await loginResponse();
    const raw = response.headers.get('set-cookie')!;
    expect(raw).toContain('__Host-snh_admin=');
    expect(raw).toContain('Secure');
    expect(raw).toContain('HttpOnly');
    expect(raw).toContain('SameSite=Strict');
    const auth = {
      cookie: raw.split(';')[0]!,
      csrf: (await response.json()).csrf,
    };
    expect(repo.state.adminSessions![0]!.tokenHash).not.toBe(
      auth.cookie.split('=')[1],
    );
    expect((await send('/logout', {}, { ...auth, csrf: '' })).status).toBe(403);
    expect(
      (
        await app.request('/api/admin/login', {
          method: 'POST',
          headers: {
            Origin: 'https://untrusted.example',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username: owner.username, password }),
        })
      ).status,
    ).toBe(403);
    const anonymous = await app.request('/api/session');
    expect(
      (
        await send(
          '/overview',
          undefined,
          {
            cookie: anonymous.headers.get('set-cookie')!.split(';')[0]!,
            csrf: '',
          },
          'GET',
        )
      ).status,
    ).toBe(403);
    expect((await send('/logout', {}, auth)).status).toBe(200);
    expect((await send('/overview', undefined, auth, 'GET')).status).toBe(403);
  });
  it('expires sessions, invalidates them on password changes, and revokes all devices', async () => {
    const auth = await login();
    repo.state.adminSessions![0]!.expiresAt = Date.now() - 1;
    expect((await send('/overview', undefined, auth, 'GET')).status).toBe(403);
    const a = await login(),
      b = await login();
    expect((await send('/sessions/revoke', {}, a)).status).toBe(200);
    expect((await send('/overview', undefined, b, 'GET')).status).toBe(403);
    const c = await login();
    repo.state.adminSessions![0]!.credentialVersion = 'previous-password';
    expect((await send('/overview', undefined, c, 'GET')).status).toBe(403);
  });
  it('makes review actions atomic, detects stale versions, and keeps soft-deleted content recoverable', async () => {
    const auth = await login();
    const a = repo.state.content[0]!,
      b = repo.state.content[1]!;
    const change = (id: string, version = 0) => ({
      id,
      version,
      target: 'content',
    });
    expect(
      (
        await send(
          '/moderate',
          { items: [change(a.id), change(b.id, 99)], action: 'approve' },
          auth,
        )
      ).status,
    ).toBe(409);
    expect(a.status).toBe('pending');
    expect(
      (
        await send(
          '/moderate',
          { items: [change(a.id)], action: 'approve' },
          auth,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await send(
          '/moderate',
          { items: [change(a.id)], action: 'reject' },
          auth,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await send(
          '/moderate',
          { items: [change(a.id, 1)], action: 'delete' },
          auth,
        )
      ).status,
    ).toBe(200);
    expect(
      (await repo.published(a.kind, a.locale)).some((c) => c.id === a.id),
    ).toBe(false);
    expect(
      (
        await send(
          '/moderate',
          { items: [change(a.id, 2)], action: 'restore' },
          auth,
        )
      ).status,
    ).toBe(200);
    const detail = await repo.admin.detail('content', a.id);
    expect(detail?.item.version).toBe(3);
    expect(detail?.history).toHaveLength(3);
  });
  it('requires owner authentication and deleted status for permanent removal, and leaves no item history', async () => {
    const auth = await login();
    const id = repo.state.content[0]!.id;
    const items = [{ id, version: 0, target: 'content' }];
    expect((await send('/trash/purge', { items })).status).toBe(403);
    expect((await send('/trash/purge', { items }, auth)).status).toBe(409);
    expect(
      (await send('/moderate', { items, action: 'delete' }, auth)).status,
    ).toBe(200);
    items[0]!.version = 1;
    repo.state.adminSessions![0]!.actor.role = 'moderator';
    expect((await send('/trash/purge', { items }, auth)).status).toBe(403);
    repo.state.adminSessions![0]!.actor.role = 'owner';
    expect(
      (await send('/trash/purge', { items }, { ...auth, csrf: '' })).status,
    ).toBe(403);
    expect((await send('/trash/purge', { items }, auth)).status).toBe(200);
    expect(await repo.admin.detail('content', id)).toBeUndefined();
    expect(
      repo.state.adminAudit!.some((a) => JSON.stringify(a).includes(id)),
    ).toBe(false);
  });
  it('enforces site switches on the public API and checks the configuration version', async () => {
    const auth = await login();
    const settings = { version: 0, config: siteConfigSchema.parse({}) };
    settings.config.modules.found.enabled = false;
    settings.config.sameLanguagePercent = 63;
    expect((await send('/controls', settings, auth, 'PUT')).status).toBe(200);
    const savedControls = await send('/controls', undefined, auth, 'GET');
    expect((await savedControls.json()).config.sameLanguagePercent).toBe(63);
    for (const invalidPercent of [-1, 101, 12.5]) {
      expect(
        (
          await send(
            '/controls',
            {
              ...settings,
              version: 1,
              config: {
                ...settings.config,
                sameLanguagePercent: invalidPercent,
              },
            },
            auth,
            'PUT',
          )
        ).status,
      ).toBe(400);
    }
    expect((await send('/controls', settings, auth, 'PUT')).status).toBe(409);
    expect(
      (await app.request('/api/discover?kind=found&locale=zh')).status,
    ).toBe(403);
    const response = await app.request('/api/session');
    const anon = {
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      csrf: (await response.json()).csrf,
    };
    settings.config.modules.found.enabled = true;
    settings.config.readOnly = true;
    expect(
      (await send('/controls', { ...settings, version: 1 }, auth, 'PUT'))
        .status,
    ).toBe(200);
    const blocked = await app.request('/api/contributions', {
      method: 'POST',
      headers: {
        Origin: origin,
        Cookie: anon.cookie,
        'X-CSRF-Token': anon.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        kind: 'found',
        locale: 'zh',
        title: '测试投稿',
        body: '只读时不允许新的内容。',
      }),
    });
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).error.code).toBe('SUBMISSIONS_PAUSED');
  });
  it('rate-limits login before password hashing and keeps moderator permissions separate', async () => {
    const auth = await login();
    repo.state.adminSessions![0]!.actor.role = 'moderator';
    expect((await send('/controls', undefined, auth, 'GET')).status).toBe(403);
    app = createApp({
      repo,
      config: config(),
      clientAddress: () => 'single-client',
    });
    for (let i = 0; i < 6; i++)
      await send('/login', { username: owner.username, password: '' });
    const limited = await send('/login', {
      username: owner.username,
      password,
    });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('900');
  });
});

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'administrator PostgreSQL persistence',
  () => {
    const connection = createPostgresRepository(
      process.env.TEST_DATABASE_URL ?? 'postgres://unused',
    );
    const repo = connection.repo;
    const ids: string[] = [];
    beforeAll(async () => {
      await connection.initialize();
    });
    afterAll(async () => {
      for (const id of ids) await repo.forget(id);
      await connection.close();
    });
    async function identity() {
      const id = crypto.randomUUID();
      ids.push(id);
      await repo.saveSession({
        id,
        tokenHash: crypto.randomUUID(),
        createdAt: Date.now(),
        expiresAt: 0,
      });
      return id;
    }
    it('serializes conflicting approvals, rolls back failed batches, and resolves reports without erasing their history', async () => {
      const id = await identity(),
        service = new GardenService(repo);
      const post = await service.submit(
        contributionSchema.parse({
          kind: 'found',
          locale: 'zh',
          title: '管理员事务检查',
          body: '这是用于验证数据库事务的临时内容。',
        }),
        id,
      );
      const change = { target: 'content' as const, id: post.id, version: 0 };
      const results = await Promise.allSettled([
        repo.admin.moderate(owner, [change], 'approve', 'test'),
        repo.admin.moderate(owner, [change], 'reject', 'test'),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      let detail = (await repo.admin.detail('content', post.id))!;
      expect(detail.item.version).toBe(1);
      expect(detail.history).toHaveLength(1);
      await expect(
        repo.admin.moderate(
          owner,
          [
            { ...change, version: 1 },
            { target: 'content', id: crypto.randomUUID(), version: 0 },
          ],
          'delete',
          'rollback',
        ),
      ).rejects.toThrow();
      expect((await repo.content(post.id))?.version).toBe(1);
      if (detail.item.status !== 'published')
        await repo.admin.moderate(
          owner,
          [{ ...change, version: 1 }],
          'restore',
          '',
        );
      const beforeReports = (await repo.content(post.id))!.version!;
      for (let i = 0; i < 3; i++)
        await repo.report(post.id, await identity(), 'spam');
      await expect(
        repo.admin.resolveReports(owner, {
          id: post.id,
          version: beforeReports,
          action: 'ignore',
          reason: '',
        }),
      ).rejects.toThrow('VERSION_CONFLICT');
      detail = (await repo.admin.detail('content', post.id))!;
      expect(detail.item.status).toBe('hidden');
      expect(detail.item.reports).toBe(3);
      await repo.admin.resolveReports(owner, {
        id: post.id,
        version: detail.item.version,
        action: 'restore',
        reason: '测试完毕',
      });
      detail = (await repo.admin.detail('content', post.id))!;
      expect(detail.item.status).toBe('published');
      expect(detail.item.reports).toBe(0);
      expect(detail.reports.every((r) => r.resolution === 'resolved')).toBe(
        true,
      );
      expect(
        (await repo.admin.items(adminQuerySchema.parse({ q: post.id }))).total,
      ).toBe(1);
      expect(
        (
          await repo.admin.reports(
            adminQuerySchema.parse({ q: post.id, reported: 'resolved' }),
          )
        ).total,
      ).toBe(3);
      expect(
        (await repo.admin.logs(adminQuerySchema.parse({ q: post.id }))).total,
      ).toBeGreaterThan(1);
      expect((await repo.admin.overview()).modules).toHaveLength(4);
    });
  },
);
