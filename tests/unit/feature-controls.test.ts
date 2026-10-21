import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { passwordHash } from '../../apps/api/src/password';
import { openChallenge } from '../../apps/api/src/captcha';
import { hash, sign } from '../../apps/api/src/security';
import { parseEnv } from '../../packages/config/src/env';
import { MemoryRepository } from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';
import { emptyJournal } from '../../packages/contracts/src/journal';
import { type ManagedFeature } from '../../packages/contracts/src/admin';

const origin = 'http://feature-controls.test';
const secret = 'feature-controls-secret-at-least-32-characters';
const password = 'feature-controls-test-password';
let encoded: string;
beforeAll(async () => {
  encoded = await passwordHash(password);
});

describe('feature availability and authoritative API gates', () => {
  let repo: MemoryRepository, app: ReturnType<typeof createApp>;
  let adminHeaders: Record<string, string>;
  const notify = vi.fn();
  beforeEach(async () => {
    repo = new MemoryRepository();
    repo.state.content = structuredClone(seedContent);
    notify.mockClear();
    app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'test',
        APP_ORIGIN: origin,
        SESSION_SECRET: secret,
        ADMIN_USERNAME: 'owner',
        ADMIN_PASSWORD_HASH: encoded,
      }),
      canvasLive: { issue: () => 'unused', notify },
    });
    const issued = await app.request('/api/admin/captcha'),
      proof = await issued.json(),
      answer = (await openChallenge(secret, proof.challenge)).answer;
    const response = await app.request('/api/admin/login', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: issued.headers.get('set-cookie')!.split(';')[0]!,
      },
      body: JSON.stringify({
        username: 'owner',
        password,
        challenge: proof.challenge,
        captcha: answer,
      }),
    });
    expect(response.status).toBe(200);
    adminHeaders = {
      Origin: origin,
      'Content-Type': 'application/json',
      Cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      'X-CSRF-Token': (await response.json()).csrf,
    };
  });
  const request = (
    path: string,
    headers: Record<string, string>,
    body?: unknown,
    method = 'POST',
  ) =>
    app.request(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  async function toggle(feature: ManagedFeature, enabled: boolean) {
    const response = await request(
      `/api/admin/features/${feature}`,
      adminHeaders,
      { enabled, previous: !enabled },
      'PUT',
    );
    expect(await response.json()).toEqual({ enabled });
    expect(response.status).toBe(200);
  }
  async function user() {
    const now = Date.now(),
      id = crypto.randomUUID(),
      token = 'a'.repeat(32) + crypto.randomUUID().replaceAll('-', '');
    const account = await repo.accounts.adminCreate({
      id,
      userId: crypto.randomUUID(),
      username: 'existing_user',
      email: null,
      passwordHash: encoded,
      recoveryHash: 'unused',
      version: 0,
      createdAt: now,
      updatedAt: now,
      passwordChangedAt: now,
      recoveryUpdatedAt: now,
    });
    await repo.accounts.login(id, 0, {
      id: crypto.randomUUID(),
      accountId: id,
      tokenHash: await hash(token),
      credentialVersion: 0,
      device: 'Test',
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + 86400000,
    });
    return {
      account,
      headers: {
        Origin: origin,
        Cookie: `snh_account_dev=${token}`,
        'Content-Type': 'application/json',
        'X-CSRF-Token': await sign(secret, 'csrf:' + token),
        'X-Journal-Account': id,
      },
    };
  }
  async function guest() {
    const response = await app.request('/api/session');
    return {
      Origin: origin,
      'Content-Type': 'application/json',
      Cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      'X-CSRF-Token': (await response.json()).csrf,
    };
  }

  it('has no game/core switch, rejects stale changes and protects switches with owner authentication and CSRF', async () => {
    const response = await app.request('/api/admin/features', {
      headers: adminHeaders,
    });
    expect(await response.json()).toEqual({
      borrow: true,
      found: true,
      patch: true,
      letter: true,
      canvas: true,
      relay: true,
      journal: true,
      registration: true,
    });
    expect(
      (
        await request(
          '/api/admin/features/found',
          { Origin: origin, 'Content-Type': 'application/json' },
          { enabled: false, previous: true },
          'PUT',
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await request(
          '/api/admin/features/found',
          { ...adminHeaders, 'X-CSRF-Token': '' },
          { enabled: false, previous: true },
          'PUT',
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await request(
          '/api/admin/features/game',
          adminHeaders,
          { enabled: false, previous: true },
          'PUT',
        )
      ).status,
    ).toBe(400);
    await toggle('found', false);
    expect(
      (
        await request(
          '/api/admin/features/found',
          adminHeaders,
          { enabled: false, previous: true },
          'PUT',
        )
      ).status,
    ).toBe(409);
    expect((await repo.admin.controls()).config.modules.found.enabled).toBe(
      false,
    );
  });

  it('independently stops all four small features and restores access without losing content', async () => {
    const headers = await guest(),
      count = repo.state.content.length;
    for (const kind of ['borrow', 'found', 'patch', 'letter'] as const) {
      await toggle(kind, false);
      const closed = await app.request(`/api/discover?kind=${kind}&locale=zh`);
      expect(closed.status).toBe(403);
      expect((await closed.json()).error.code).toBe('MODULE_DISABLED');
      const contribution = {
        kind,
        locale: 'zh',
        title: '一张纸',
        body: '桌上放着一张折好的纸。',
        bug: kind === 'patch' ? '有点困' : '',
      };
      expect(
        (await request('/api/contributions', headers, contribution)).status,
      ).toBe(403);
      await toggle(kind, true);
      expect(
        (await app.request(`/api/discover?kind=${kind}&locale=zh`)).status,
      ).toBe(200);
    }
    expect(repo.state.content).toHaveLength(count);
  });

  it('stops journal save/delete and habitat actions while preserving records and administrator access', async () => {
    const { account, headers } = await user();
    const day = new Date().toISOString().slice(0, 10),
      data = { ...emptyJournal(), note: '今天的记录' };
    const saved = await request(
      `/api/journal/${day}`,
      headers,
      { version: null, data },
      'PUT',
    );
    expect(saved.status).toBe(200);
    const entry = await saved.json();
    await toggle('journal', false);
    for (const [path, method, body] of [
      [`/api/journal/${day}`, 'PUT', { version: entry.version, data }],
      [`/api/journal/${day}`, 'DELETE', { version: entry.version }],
      [
        `/api/journal/habitat/${day}`,
        'POST',
        { action: 'draw', version: null, offset: 0 },
      ],
    ] as const) {
      const response = await request(path, headers, body, method);
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe('MODULE_DISABLED');
    }
    const view = await (
      await app.request(`/api/journal?from=${day}&to=${day}`, { headers })
    ).json();
    expect(view.writable).toBe(false);
    expect(view.entries[0].data.note).toBe(data.note);
    const admin = await app.request('/api/admin/journal', {
      headers: adminHeaders,
    });
    expect(admin.status).toBe(200);
    expect((await repo.journal.list(account.id, day, day))[0]?.data.note).toBe(
      data.note,
    );
    await toggle('journal', true);
    expect(
      (
        await request(
          `/api/journal/${day}`,
          headers,
          { version: entry.version, data },
          'PUT',
        )
      ).status,
    ).toBe(200);
  });

  it('closes the native canvas/relay settings and blocks relay presence, writing and skipping', async () => {
    const { headers } = await user();
    await toggle('canvas', false);
    expect((await repo.canvas.read()).board.settings.enabled).toBe(false);
    expect(notify).toHaveBeenCalledOnce();
    await toggle('relay', false);
    expect((await repo.relay.read()).settings.enabled).toBe(false);
    const view = await (
      await app.request('/api/relay/view', { headers })
    ).json();
    expect(view.featureEnabled).toBe(false);
    const snapshot = await repo.relay.read();
    for (const action of [
      { action: 'presence', willing: true, locale: 'zh' },
      {
        action: 'start',
        title: '一张纸',
        body: '桌上放着一张折好的纸。',
        requestId: crypto.randomUUID(),
      },
      {
        action: 'skip',
        storyId: crypto.randomUUID(),
        leaseId: crypto.randomUUID(),
      },
    ]) {
      const response = await request('/api/relay/action', headers, action);
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe('RELAY_PAUSED');
    }
    expect(await repo.relay.read()).toEqual(snapshot);
    await toggle('relay', true);
    expect(
      (
        await request('/api/relay/action', headers, {
          action: 'start',
          title: '一张纸',
          body: '桌上放着一张折好的纸。',
          requestId: crypto.randomUUID(),
        })
      ).status,
    ).toBe(200);
  });

  it('rejects pre-issued registration challenges after closure while keeping existing-account login available', async () => {
    await user();
    const headers = await guest();
    const challenge = await (
      await app.request('/api/account/captcha?purpose=register', { headers })
    ).json();
    const proof = await openChallenge(secret, challenge.challenge);
    await toggle('registration', false);
    const input = {
      username: 'new_user',
      password,
      merge: true,
      challenge: challenge.challenge,
      captcha: proof.answer,
    };
    const rejected = await request('/api/account/register', headers, input);
    expect(rejected.status).toBe(403);
    expect((await rejected.json()).error.code).toBe('REGISTRATION_DISABLED');
    expect(await repo.accounts.byUsername('new_user')).toBeUndefined();
    expect(
      (await app.request('/api/account/captcha?purpose=register', { headers }))
        .status,
    ).toBe(403);
    const loginChallenge = await (
      await app.request('/api/account/captcha?purpose=login', { headers })
    ).json();
    const loginProof = await openChallenge(secret, loginChallenge.challenge);
    expect(
      (
        await request('/api/account/login', headers, {
          username: 'existing_user',
          password,
          challenge: loginChallenge.challenge,
          captcha: loginProof.answer,
        })
      ).status,
    ).toBe(200);
    await toggle('registration', true);
    expect(
      (await request('/api/account/register', headers, input)).status,
    ).toBe(201);
  });
});
