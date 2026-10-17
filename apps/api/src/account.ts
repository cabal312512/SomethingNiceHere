import { Hono } from 'hono';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain/errors';
import type { AppConfig } from '@snh/config';
import {
  accountView,
  accountLoginSchema,
  accountRegisterSchema,
  accountEmailSchema,
  accountPasswordSchema,
  accountProofSchema,
  accountCloseSchema,
  accountResetSchema,
  captchaPurposeSchema,
  type Account,
  type AuthSession,
} from '@snh/contracts/account';
import { idSchema } from '@snh/contracts';
import { passwordHash, verifyPassword } from './password';
import {
  ACCOUNT_SESSION_MS,
  clearAccountCookie,
  clearSessionCookie,
  setAccountCookie,
  setSessionCookie,
  randomToken,
  hash,
  sign,
  readGuestSession,
  type ApiEnv,
} from './security';
import { createCaptcha, checkCaptcha } from './captcha';
import type { Context } from 'hono';
import { requireAccount } from './request-account';

let dummy: Promise<string> | undefined;
function device(ua: string) {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const platform = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return [browser, platform].filter(Boolean).join(' · ');
}
export function createAccountApp(
  repo: Repository,
  config: AppConfig,
  address: (r: Request) => string,
) {
  const app = new Hono<ApiEnv>();
  const anonymous = (c: Context<ApiEnv>) => {
    if (c.get('account')) throw new DomainError('ALREADY_SIGNED_IN', 409);
  };
  const requireRegistration = async () => {
    if (!(await repo.admin.controls()).config.registrationEnabled)
      throw new DomainError('REGISTRATION_DISABLED', 403);
  };
  const limit = async (
    c: Context<ApiEnv>,
    action: string,
    username?: string,
  ) => {
    const bucket = Math.floor(Date.now() / 900000),
      end = (bucket + 1) * 900000;
    const ip = await sign(
      config.SESSION_SECRET,
      'account-ip:' + address(c.req.raw),
    );
    if (
      !(await repo.limit(
        `account:${action}:${ip}:${bucket}`,
        action === 'captcha' ? 60 : 20,
        end,
      ))
    )
      throw new DomainError('RATE_LIMITED', 429);
    if (username) {
      const key = await sign(config.SESSION_SECRET, 'account-name:' + username);
      if (
        !(await repo.limit(`account-name:${action}:${key}:${bucket}`, 8, end))
      )
        throw new DomainError('RATE_LIMITED', 429);
    }
  };
  const login = async (c: Context<ApiEnv>, a: Account) => {
    const token = randomToken(),
      now = Date.now();
    const session: AuthSession = {
      id: crypto.randomUUID(),
      tokenHash: await hash(token),
      accountId: a.id,
      credentialVersion: a.version,
      device: device(c.req.header('user-agent') ?? ''),
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + ACCOUNT_SESSION_MS,
    };
    return { token, session };
  };
  const proof = async (c: Context<ApiEnv>, password: string) => {
    const a = requireAccount(c);
    await limit(c, 'proof', a.username);
    if (!(await verifyPassword(password, a.passwordHash)))
      throw new DomainError('PASSWORD_INCORRECT', 403);
    return a;
  };
  return app
    .get('/view', async (c) => {
      const a = c.get('account'),
        guest = await readGuestSession(c, repo, config);
      const sessions = a
        ? (await repo.accounts.sessions(a.id)).map((l) => ({
            id: l.id,
            device: l.device,
            createdAt: l.createdAt,
            lastSeenAt: l.lastSeenAt,
            expiresAt: l.expiresAt,
            current: l.id === c.get('login')?.id,
          }))
        : [];
      return c.json({
        account: a ? accountView(a) : null,
        guest: guest
          ? await repo.accounts.counts(guest.id)
          : { posts: 0, interactions: 0, receipts: 0 },
        sessions,
      });
    })
    .get('/captcha', async (c) => {
      await limit(c, 'captcha');
      const purpose = captchaPurposeSchema.parse(
        c.req.query('purpose') ?? 'login',
      );
      if (purpose === 'register') await requireRegistration();
      return c.json(
        await createCaptcha(
          config.SESSION_SECRET,
          c.get('session').id,
          purpose,
        ),
      );
    })
    .post('/register', async (c) => {
      anonymous(c);
      await requireRegistration();
      const input = accountRegisterSchema.parse(await c.req.json());
      await limit(c, 'register');
      await checkCaptcha(
        repo,
        config.SESSION_SECRET,
        c.get('session').id,
        'register',
        input.challenge,
        input.captcha,
      );
      const now = Date.now(),
        code = randomToken();
      const account: Account = {
        id: crypto.randomUUID(),
        userId: input.merge ? c.get('session').id : crypto.randomUUID(),
        username: input.username,
        email: null,
        passwordHash: await passwordHash(input.password),
        recoveryHash: await hash('account-recovery:' + code),
        version: 0,
        createdAt: now,
        updatedAt: now,
        passwordChangedAt: now,
        recoveryUpdatedAt: now,
      };
      const session = await login(c, account);
      await requireRegistration();
      const created = await repo.accounts.register(
        c.get('session').id,
        account,
        session.session,
        input.merge,
      );
      setAccountCookie(c, config, session.token);
      if (input.merge) clearSessionCookie(c, config);
      return c.json({ account: accountView(created), recoveryCode: code }, 201);
    })
    .post('/login', async (c) => {
      anonymous(c);
      const input = accountLoginSchema.parse(await c.req.json());
      await limit(c, 'login', input.username);
      await checkCaptcha(
        repo,
        config.SESSION_SECRET,
        c.get('session').id,
        'login',
        input.challenge,
        input.captcha,
      );
      const a = await repo.accounts.byUsername(input.username);
      const ok = await verifyPassword(
        input.password,
        a?.passwordHash ?? (await (dummy ??= passwordHash(randomToken()))),
      );
      if (!a || !ok) throw new DomainError('LOGIN_FAILED', 403);
      const next = await login(c, a);
      await repo.accounts.login(a.id, a.version, next.session);
      setAccountCookie(c, config, next.token);
      return c.json({ account: accountView(a) });
    })
    .post('/logout', async (c) => {
      const a = requireAccount(c);
      await repo.accounts.revoke(a.id, c.get('login')!.id);
      clearAccountCookie(c, config);
      return c.json({ ok: true });
    })
    .post('/merge', async (c) => {
      const a = requireAccount(c),
        g = await readGuestSession(c, repo, config);
      if (!g)
        return c.json({ merged: { posts: 0, interactions: 0, receipts: 0 } });
      const merged = await repo.accounts.merge(a.id, a.version, g.id);
      clearSessionCookie(c, config);
      return c.json({ merged });
    })
    .put('/email', async (c) => {
      const a = requireAccount(c);
      const { email } = accountEmailSchema.parse(await c.req.json());
      await repo.accounts.email(a.id, email || null);
      return c.json({ ok: true, emailVerified: false });
    })
    .post('/password', async (c) => {
      const input = accountPasswordSchema.parse(await c.req.json()),
        a = await proof(c, input.currentPassword),
        next = await login(c, a);
      await repo.accounts.change(
        a.id,
        a.version,
        { passwordHash: await passwordHash(input.password) },
        next.session,
      );
      setAccountCookie(c, config, next.token);
      return c.json({ ok: true });
    })
    .post('/recovery-code', async (c) => {
      const { currentPassword } = accountProofSchema.parse(await c.req.json()),
        a = await proof(c, currentPassword),
        code = randomToken(),
        next = await login(c, a);
      await repo.accounts.change(
        a.id,
        a.version,
        { recoveryHash: await hash('account-recovery:' + code) },
        next.session,
      );
      setAccountCookie(c, config, next.token);
      return c.json({ recoveryCode: code });
    })
    .post('/reset', async (c) => {
      anonymous(c);
      const input = accountResetSchema.parse(await c.req.json());
      await limit(c, 'reset', input.username);
      await checkCaptcha(
        repo,
        config.SESSION_SECRET,
        c.get('session').id,
        'reset',
        input.challenge,
        input.captcha,
      );
      const a = await repo.accounts.byUsername(input.username),
        provided = await hash(
          'account-recovery:' + input.recoveryCode.toLowerCase(),
        );
      if (!a || a.recoveryHash !== provided)
        throw new DomainError('RECOVERY_INVALID', 403);
      const code = randomToken();
      await repo.accounts.change(a.id, a.version, {
        passwordHash: await passwordHash(input.password),
        recoveryHash: await hash('account-recovery:' + code),
      });
      return c.json({ recoveryCode: code });
    })
    .delete('/sessions/:id', async (c) => {
      const a = requireAccount(c),
        id = idSchema.parse(c.req.param('id'));
      await repo.accounts.revoke(a.id, id);
      if (id === c.get('login')!.id) clearAccountCookie(c, config);
      return c.json({ ok: true });
    })
    .post('/sessions/revoke-others', async (c) => {
      const a = requireAccount(c);
      await repo.accounts.revokeOthers(a.id, c.get('login')!.id);
      return c.json({ ok: true });
    })
    .post('/close', async (c) => {
      const input = accountCloseSchema.parse(await c.req.json()),
        a = await proof(c, input.currentPassword),
        token = randomToken();
      const guest = await readGuestSession(c, repo, config);
      if (input.mode === 'keep' && guest) {
        const counts = await repo.accounts.counts(guest.id);
        if (counts.posts + counts.interactions + counts.receipts)
          throw new DomainError('GUEST_MERGE_REQUIRED', 409);
      }
      await repo.accounts.close(a.id, a.version, input.mode, await hash(token));
      clearAccountCookie(c, config);
      if (input.mode === 'keep') setSessionCookie(c, config, token);
      else if (!guest) clearSessionCookie(c, config);
      return c.json({ ok: true });
    });
}
