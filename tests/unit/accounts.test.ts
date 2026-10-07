import { beforeEach, describe, expect, it, afterAll, beforeAll } from 'vitest';
import { MemoryRepository } from '../../packages/database/src/memory';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import type { Repository } from '../../packages/domain/src';
import {
  contributionSchema,
  profileSchema,
} from '../../packages/contracts/src';
import type {
  Account,
  AuthSession,
} from '../../packages/contracts/src/account';
import { createApp } from '../../apps/api/src/app';
import { parseEnv } from '../../packages/config/src/env';
import { openChallenge } from '../../apps/api/src/captcha';
import { adminQuerySchema } from '../../packages/contracts/src/admin';
import { toPublic } from '../../packages/domain/src';

const secret = 'account-tests-only-secret-at-least-32-characters';
const origin = 'https://pocket.test';
const pass = 'a-long-test-password-123';
const post = (ownerId: string) => ({
  ...contributionSchema.parse({
    kind: 'found',
    locale: 'zh',
    title: '窗边的小云朵',
    body: '今天窗边的云像一只猫。',
  }),
  id: crypto.randomUUID(),
  ownerId,
  status: 'published' as const,
  seed: false,
  createdAt: 12345,
  availableAt: 12345,
  version: 0,
});
async function guest(repo: Repository) {
  const u = {
    id: crypto.randomUUID(),
    tokenHash: crypto.randomUUID(),
    createdAt: Date.now(),
    expiresAt: 0,
  };
  await repo.saveSession(u);
  return u;
}
async function upgrade(repo: Repository, u: Awaited<ReturnType<typeof guest>>) {
  const now = Date.now();
  const a: Account = {
    id: crypto.randomUUID(),
    userId: u.id,
    username: 'user_' + crypto.randomUUID().slice(0, 8),
    email: null,
    passwordHash: 'test-hash',
    recoveryHash: 'test-code',
    version: 0,
    createdAt: now,
    updatedAt: now,
    passwordChangedAt: now,
    recoveryUpdatedAt: now,
  };
  const l: AuthSession = {
    id: crypto.randomUUID(),
    tokenHash: crypto.randomUUID(),
    accountId: a.id,
    credentialVersion: 0,
    device: 'Test browser',
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + 100000,
  };
  await repo.accounts.register(u.id, a, l, true);
  return { a, l };
}

for (const storage of ['memory', 'postgres'] as const) {
  describe.skipIf(storage === 'postgres' && !process.env.TEST_DATABASE_URL)(
    `${storage}: optional accounts and identity merging`,
    () => {
      let repo: Repository;
      const pg =
        storage === 'postgres'
          ? createPostgresRepository(
              process.env.TEST_DATABASE_URL ?? 'postgres://unused',
            )
          : null;
      beforeAll(async () => {
        if (pg) await pg.initialize(false);
      });
      afterAll(async () => {
        if (pg) await pg.close();
      });
      beforeEach(() => {
        repo = pg?.repo ?? new MemoryRepository();
      });
      it('upgrades in place and invalidates all anonymous credentials', async () => {
        const u = await guest(repo);
        const row = post(u.id);
        await repo.insertContent(row);
        await repo.saveCredential({
          sessionId: u.id,
          tokenHash: 'recovery-' + u.id,
          kind: 'recovery',
          createdAt: 0,
        });
        const { a, l } = await upgrade(repo, u);
        expect((await repo.own(a.userId))[0]).toMatchObject({
          id: row.id,
          createdAt: 12345,
        });
        expect(await repo.session(u.tokenHash)).toBeUndefined();
        expect(await repo.recovery('recovery-' + u.id)).toBeUndefined();
        expect((await repo.accounts.session(l.tokenHash))?.identity.id).toBe(
          u.id,
        );
        await expect(repo.forget(u.id)).rejects.toThrow(
          'ACCOUNT_PASSWORD_REQUIRED',
        );
      });
      it('resolves upgraded guest authors and reporters to their current account only in admin views', async () => {
        const u = await guest(repo),
          other = await guest(repo);
        const mine = post(u.id),
          shared = post(other.id);
        await repo.insertContent(mine);
        await repo.insertContent(shared);
        await repo.feedback(shared.id, u.id, {
          action: 'helpful',
          receipt: '今天也留下一点温暖',
        });
        await repo.report(shared.id, u.id, 'other');
        const receipt = (await repo.ownReceipts(u.id))[0]!;
        expect(
          (await repo.admin.detail('content', mine.id))?.item.authorUsername,
        ).toBeFalsy();
        const { a } = await upgrade(repo, u);
        expect(
          (await repo.admin.detail('content', mine.id))?.item,
        ).toMatchObject({
          authorUsername: a.username,
          ownerRef: u.id.slice(0, 8),
        });
        expect(
          (await repo.admin.detail('receipt', receipt.id))?.item.authorUsername,
        ).toBe(a.username);
        expect(
          (await repo.admin.detail('content', shared.id))?.reports,
        ).toContainEqual(
          expect.objectContaining({ reporterUsername: a.username }),
        );
        expect(
          (await repo.admin.items(adminQuerySchema.parse({ q: mine.id })))
            .items[0]?.authorUsername,
        ).toBe(a.username);
        expect(
          (
            await repo.admin.items(
              adminQuerySchema.parse({ target: 'receipt', q: receipt.id }),
            )
          ).items[0]?.authorUsername,
        ).toBe(a.username);
        expect(
          (await repo.admin.reports(adminQuerySchema.parse({ q: shared.id })))
            .items,
        ).toContainEqual(
          expect.objectContaining({ reporterUsername: a.username }),
        );
        expect(toPublic((await repo.content(mine.id))!)).not.toHaveProperty(
          'authorUsername',
        );
        expect((await repo.stats(shared.id)).receipts[0]).not.toHaveProperty(
          'authorUsername',
        );
        await repo.accounts.close(a.id, a.version, 'keep', crypto.randomUUID());
        expect(
          (await repo.admin.detail('content', mine.id))?.item.authorUsername,
        ).toBeFalsy();
      });
      it('merges once, deduplicates interactions and retains different receipt text/status/origins', async () => {
        const owner = await guest(repo),
          u = await guest(repo);
        const { a } = await upgrade(repo, u);
        const shared = post(owner.id);
        await repo.insertContent(shared);
        await repo.feedback(shared.id, u.id, {
          action: 'helpful',
          receipt: '先前留下的小感谢',
        });
        const g = await guest(repo);
        await repo.updateProfile(
          g.id,
          profileSchema.parse({
            origin: { mode: 'custom', label: '月球背面' },
          }),
        );
        const mine = post(g.id);
        await repo.insertContent({ ...mine, status: 'hidden' });
        await repo.feedback(shared.id, g.id, {
          action: 'helpful',
          receipt: '后来遇到的好心情',
        });
        const receipt = (await repo.ownReceipts(g.id))[0]!;
        await repo.moderate(receipt.id, 'receipt', 'rejected');
        await repo.report(shared.id, u.id, 'spam');
        await repo.report(shared.id, g.id, 'other');
        expect(
          await Promise.all([
            repo.accounts.merge(a.id, 0, g.id),
            repo.accounts.merge(a.id, 0, g.id),
          ]),
        ).toEqual(
          expect.arrayContaining([
            { posts: 1, interactions: 1, receipts: 1 },
            { posts: 0, interactions: 0, receipts: 0 },
          ]),
        );
        expect(await repo.accounts.merge(a.id, 0, g.id)).toEqual({
          posts: 0,
          interactions: 0,
          receipts: 0,
        });
        expect(
          (await repo.own(u.id)).find((r) => r.id === mine.id),
        ).toMatchObject({
          status: 'hidden',
          createdAt: 12345,
          originSnapshot: { label: '月球背面', custom: true },
        });
        expect(await repo.interactions(u.id)).toHaveLength(1);
        expect(await repo.ownReceipts(u.id)).toHaveLength(2);
        expect(
          (await repo.ownReceipts(u.id)).find((r) => r.id === receipt.id),
        ).toMatchObject({ status: 'rejected', body: '后来遇到的好心情' });
        expect(
          (await repo.stats(shared.id)).receipts.map((r) => r.body),
        ).toEqual(['先前留下的小感谢']);
        expect(await repo.session(g.tokenHash)).toBeUndefined();
        await expect(
          repo.feedback(shared.id, g.id, { action: 'helpful', receipt: '' }),
        ).rejects.toThrow('SESSION_EXPIRED');
        await expect(repo.accounts.merge(a.id, 0, u.id)).rejects.toThrow(
          'GUEST_UNAVAILABLE',
        );
      });
      it('never merges an account into another account, and password changes revoke old sessions', async () => {
        const u = await guest(repo),
          other = await guest(repo);
        const { a, l } = await upgrade(repo, u),
          b = await upgrade(repo, other);
        await expect(repo.accounts.merge(a.id, 0, other.id)).rejects.toThrow(
          'GUEST_UNAVAILABLE',
        );
        await repo.accounts.change(a.id, 0, { passwordHash: 'new-hash' });
        expect(await repo.accounts.session(l.tokenHash)).toBeUndefined();
        expect(await repo.accounts.session(b.l.tokenHash)).toBeDefined();
        await expect(repo.accounts.login(a.id, 0, l)).rejects.toThrow(
          'SESSION_EXPIRED',
        );
      });
      it('closing can keep data as guest, or erase content and its dependent receipts', async () => {
        const u = await guest(repo),
          { a, l } = await upgrade(repo, u);
        const mine = post(u.id);
        await repo.insertContent(mine);
        await repo.accounts.close(a.id, 0, 'keep', 'new-guest-token');
        expect(await repo.accounts.byId(a.id)).toBeUndefined();
        expect(await repo.accounts.session(l.tokenHash)).toBeUndefined();
        expect((await repo.session('new-guest-token'))?.id).toBe(u.id);
        expect(await repo.own(u.id)).toHaveLength(1);
        const next = await upgrade(repo, u);
        await repo.accounts.close(next.a.id, 0, 'erase', 'unused');
        expect(await repo.content(mine.id)).toBeUndefined();
        expect(await repo.session('new-guest-token')).toBeUndefined();
      });
    },
  );
}

describe('account HTTP authentication', () => {
  let repo: MemoryRepository, app: ReturnType<typeof createApp>;
  type Browser = { jar: Map<string, string>; csrf: string };
  const cookies = (b: Browser, r: Response) => {
    for (const value of r.headers.getSetCookie()) {
      const pair = value.split(';')[0]!,
        split = pair.indexOf('=');
      if (pair.slice(split + 1))
        b.jar.set(pair.slice(0, split), pair.slice(split + 1));
      else b.jar.delete(pair.slice(0, split));
    }
  };
  async function request(
    b: Browser,
    path: string,
    json?: unknown,
    method = json === undefined ? 'GET' : 'POST',
  ) {
    const r = await app.request(path, {
      method,
      headers: {
        Origin: origin,
        Cookie: [...b.jar].map(([k, v]) => k + '=' + v).join('; '),
        'X-CSRF-Token': b.csrf,
        'Content-Type': 'application/json',
      },
      body:
        method === 'GET' || method === 'DELETE'
          ? undefined
          : JSON.stringify(json ?? {}),
    });
    cookies(b, r);
    return r;
  }
  async function identify(b: Browser = { jar: new Map(), csrf: '' }) {
    const r = await request(b, '/api/session');
    expect(r.status).toBe(200);
    b.csrf = (await r.json()).csrf;
    return b;
  }
  async function captcha(b: Browser, purpose = 'register') {
    const r = await request(b, '/api/account/captcha?purpose=' + purpose);
    expect(r.status).toBe(200);
    const data = await r.json();
    const c = await openChallenge(secret, data.challenge);
    expect(data.image).not.toContain(c.answer);
    return { challenge: data.challenge, captcha: c.answer };
  }
  async function register(b: Browser) {
    const r = await request(b, '/api/account/register', {
      username: 'gentle_user',
      password: pass,
      merge: true,
      ...(await captcha(b)),
    });
    expect(r.status).toBe(201);
    const result = await r.json();
    await identify(b);
    return result;
  }
  beforeEach(() => {
    repo = new MemoryRepository();
    app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'production',
        APP_ORIGIN: origin,
        DATABASE_URL: 'postgresql://unused',
        SESSION_SECRET: secret,
        ADMIN_TOKEN: secret,
      }),
    });
  });
  it('requires correct bound one-use CAPTCHA and CSRF; account responses expose no secrets', async () => {
    const b = await identify(),
      other = await identify();
    const c = await captcha(b);
    const used = await captcha(other);
    expect(
      (
        await request(other, '/api/account/register', {
          username: 'other_user',
          password: pass,
          merge: true,
          ...used,
          captcha: 'wrong',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(other, '/api/account/register', {
          username: 'other_user',
          password: pass,
          merge: true,
          ...used,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(other, '/api/account/register', {
          username: 'someone',
          password: pass,
          merge: true,
          ...c,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(b, '/api/account/register', {
          username: 'gentle_user',
          password: pass,
          merge: true,
          ...c,
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await request(other, '/api/account/register', {
          username: 'someone',
          password: pass,
          merge: true,
          ...c,
        })
      ).status,
    ).toBe(400);
    await identify(b);
    const view = await (await request(b, '/api/account/view')).json();
    expect(view.account).toMatchObject({
      username: 'gentle_user',
      email: null,
      emailVerified: false,
    });
    expect(view.account).not.toHaveProperty('passwordHash');
    expect(view.sessions[0]).not.toHaveProperty('tokenHash');
    expect(b.jar.has('__Host-snh_account')).toBe(true);
    expect(
      (
        await request(
          { ...b, csrf: 'wrong' },
          '/api/account/email',
          { email: 'hello@example.com' },
          'PUT',
        )
      ).status,
    ).toBe(403);
  });
  it('keeps email contact-only, exports no account recovery credential, and logs out into a separate guest', async () => {
    const b = await identify();
    const anonymous = [...b.jar][0]![1];
    const result = await register(b);
    expect(result.recoveryCode).toMatch(/^[a-f0-9]{64}$/);
    expect(
      (
        await request(
          b,
          '/api/account/email',
          { email: 'hello@example.com' },
          'PUT',
        )
      ).status,
    ).toBe(200);
    const view = await (await request(b, '/api/account/view')).json();
    expect(view.account.emailVerified).toBe(false);
    const backup = await (await request(b, '/api/pocket/export', {})).json();
    expect(backup).toMatchObject({
      recoveryKey: '',
      account: { username: 'gentle_user' },
    });
    expect(JSON.stringify(backup)).not.toContain(result.recoveryCode);
    const uid = repo.state.accounts![0]!.userId;
    await request(b, '/api/account/logout', {});
    await identify(b);
    expect(repo.state.sessions.at(-1)!.id).not.toBe(uid);
    expect([...b.jar].some(([, v]) => v === anonymous)).toBe(false);
  });
  it('logs in without auto-merging; password change revokes other browsers and recovery code resets once', async () => {
    const b = await identify(),
      created = await register(b),
      other = await identify();
    const login = await request(other, '/api/account/login', {
      username: 'GENTLE_USER',
      password: pass,
      ...(await captcha(other, 'login')),
    });
    expect(login.status).toBe(200);
    await identify(other);
    expect(repo.state.sessions).toHaveLength(2);
    expect(
      (
        await request(b, '/api/account/password', {
          currentPassword: pass,
          password: 'my-new-long-password-456',
        })
      ).status,
    ).toBe(200);
    await identify(b);
    expect((await request(other, '/api/account/view')).status).toBe(200);
    expect(
      (await (await request(other, '/api/account/view')).json()).account,
    ).toBeNull();
    await identify(other);
    const reset = await request(other, '/api/account/reset', {
      username: 'gentle_user',
      password: pass,
      recoveryCode: created.recoveryCode,
      ...(await captcha(other, 'reset')),
    });
    expect(reset.status).toBe(200);
    const result = await reset.json();
    expect(result.recoveryCode).not.toBe(created.recoveryCode);
    expect((await request(b, '/api/account/view')).status).toBe(403);
    const stale = await request(other, '/api/account/reset', {
      username: 'gentle_user',
      password: pass,
      recoveryCode: created.recoveryCode,
      ...(await captcha(other, 'reset')),
    });
    expect(stale.status).toBe(403);
  });
  it('closing never loses a separate guest pocket: keep requires merging, erase preserves its cookie', async () => {
    const owner = await identify();
    await register(owner);
    const device = await identify();
    const guestToken = device.jar.get('__Host-snh')!,
      guestId = repo.state.sessions.find(
        (row) => row.tokenHash !== repo.state.sessions[0]!.tokenHash,
      )!.id;
    const row = post(guestId);
    await repo.insertContent(row);
    expect(
      (
        await request(device, '/api/account/login', {
          username: 'gentle_user',
          password: pass,
          ...(await captcha(device, 'login')),
        })
      ).status,
    ).toBe(200);
    await identify(device);
    expect(
      (
        await request(device, '/api/account/close', {
          currentPassword: pass,
          mode: 'keep',
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(device, '/api/account/close', {
          currentPassword: pass,
          mode: 'erase',
        })
      ).status,
    ).toBe(200);
    await identify(device);
    expect(device.jar.get('__Host-snh')).toBe(guestToken);
    expect((await repo.own(guestId)).map((r) => r.id)).toContain(row.id);
  });
});
