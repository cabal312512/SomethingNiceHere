import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  emptyRelay,
  relayStateSchema,
} from '../../packages/contracts/src/relay';
import {
  actRelay,
  adminRelay,
  eraseRelayAccount,
  relayView,
  settleRelay,
} from '../../packages/domain/src/relay';
import { MemoryRepository } from '../../packages/database/src/memory';
import { LocalRepository } from '../../packages/database/src/local';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../apps/api/src/app';
import { hash, sign } from '../../apps/api/src/security';
import { parseEnv } from '../../packages/config/src/env';

const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
const time = 1800000000000;
const start = () => ({
  action: 'start' as const,
  title: '门口的猫',
  body: '楼下那只猫今天叼来了一张纸。',
  requestId: crypto.randomUUID(),
});
function setup() {
  const s = emptyRelay();
  actRelay(s, ids[0]!, start(), time);
  actRelay(
    s,
    ids[1]!,
    { action: 'presence', willing: true, locale: 'zh' },
    time,
  );
  return s;
}
describe('one-line relay state machine', () => {
  it('allocates one exclusive invitation, counts invitations against quota, and never gives a story back to its author', () => {
    const s = setup();
    s.settings.maxAssignments = 1;
    actRelay(s, ids[0]!, start(), time);
    actRelay(
      s,
      ids[0]!,
      { action: 'presence', willing: true, locale: 'zh' },
      time,
    );
    expect(s.stories.filter((t) => t.lease?.accountId === ids[1])).toHaveLength(
      1,
    );
    expect(s.stories.some((t) => t.lease?.accountId === ids[0])).toBe(false);
    const story = s.stories[0]!;
    expect(() =>
      actRelay(
        s,
        ids[2]!,
        { action: 'accept', storyId: story.id, leaseId: story.lease!.id },
        time,
      ),
    ).toThrow('RELAY_TASK_EXPIRED');
  });
  it('accepts once, optionally extends once and deduplicates without limiting story length', () => {
    const s = setup();
    s.settings.extensionMinutes = 10;
    const story = s.stories[0]!;
    story.maxTurns = 2;
    const leaseId = story.lease!.id;
    const identity = { storyId: story.id, leaseId };
    actRelay(s, ids[1]!, { action: 'accept', ...identity }, time + 1);
    const expiry = story.lease!.expiresAt;
    actRelay(s, ids[1]!, { action: 'accept', ...identity }, time + 100);
    expect(story.lease!.expiresAt).toBe(expiry);
    actRelay(s, ids[1]!, { action: 'extend', ...identity }, time + 200);
    expect(story.lease!.expiresAt).toBe(expiry + 600000);
    expect(() =>
      actRelay(s, ids[1]!, { action: 'extend', ...identity }, time + 300),
    ).toThrow('RELAY_CANNOT_EXTEND');
    const action = {
      action: 'submit' as const,
      ...identity,
      body: '纸上写着：猫粮记得放门口。',
      requestId: crypto.randomUUID(),
    };
    actRelay(s, ids[1]!, action, time + 400);
    actRelay(s, ids[1]!, action, time + 500);
    expect(story.turns).toHaveLength(2);
    expect(story.state).toBe('waiting');
    expect(story.maxTurns).toBe(0);
    expect(story.lease).toBeNull();
  });
  it('reclaims expired work, rejects late submissions and skips to a different eligible account', () => {
    const s = setup();
    const story = s.stories[0]!;
    const old = story.lease!.id;
    const duration = s.settings.writingMinutes * 60000;
    actRelay(
      s,
      ids[1]!,
      { action: 'accept', storyId: story.id, leaseId: old },
      time,
    );
    actRelay(
      s,
      ids[2]!,
      { action: 'presence', willing: true, locale: 'zh' },
      time + duration - 1000,
    );
    settleRelay(s, time + duration + 1, () => 0);
    expect(story.lease!.accountId).toBe(ids[2]);
    expect(() =>
      actRelay(
        s,
        ids[1]!,
        {
          action: 'submit',
          storyId: story.id,
          leaseId: old,
          body: '迟到的一段',
          requestId: crypto.randomUUID(),
        },
        time + duration + 2,
      ),
    ).toThrow('RELAY_TASK_EXPIRED');
    expect(story.turns).toHaveLength(1);
  });
  it('holds pending text privately; approval resumes exactly one line and rejection does not splice text into it', () => {
    const s = emptyRelay();
    s.settings.manualReview = true;
    actRelay(s, ids[0]!, start(), time);
    const story = s.stories[0]!;
    expect(relayView(s, time).stories).toHaveLength(0);
    expect(relayView(s, time, ids[0]).mine[0]?.body).toContain('楼下');
    expect(JSON.stringify(relayView(s, time))).not.toContain(ids[0]);
    adminRelay(
      s,
      {
        action: 'approve',
        storyId: story.id,
        turnId: story.turns[0]!.id,
        version: story.version,
      },
      time,
    );
    actRelay(
      s,
      ids[1]!,
      { action: 'presence', willing: true, locale: 'zh' },
      time,
    );
    const leaseId = story.lease!.id;
    actRelay(
      s,
      ids[1]!,
      { action: 'accept', storyId: story.id, leaseId },
      time,
    );
    actRelay(
      s,
      ids[1]!,
      {
        action: 'submit',
        storyId: story.id,
        leaseId,
        body: '这是第二段',
        requestId: crypto.randomUUID(),
      },
      time,
    );
    expect(story.state).toBe('review');
    expect(relayView(s, time, ids[0]).stories[0]!.turns).toHaveLength(1);
    adminRelay(
      s,
      {
        action: 'reject',
        storyId: story.id,
        turnId: story.turns[1]!.id,
        version: story.version,
      },
      time,
    );
    expect(story.state).toBe('waiting');
    expect(relayView(s, time, ids[0]).stories[0]!.turns).toHaveLength(1);
  });
  it('respects admin versions, paused settings and lower quotas without cancelling existing work', () => {
    const s = setup();
    const story = s.stories[0]!;
    const id = story.lease!.id;
    expect(() =>
      adminRelay(s, { action: 'pause', storyId: story.id, version: -1 }, time),
    ).toThrow('VERSION_CONFLICT');
    adminRelay(
      s,
      { action: 'settings', settings: { ...s.settings, enabled: false } },
      time,
    );
    expect(story.lease!.id).toBe(id);
    expect(() =>
      actRelay(
        s,
        ids[1]!,
        { action: 'accept', storyId: story.id, leaseId: id },
        time,
      ),
    ).toThrow('RELAY_PAUSED');
    adminRelay(
      s,
      { action: 'settings', settings: { ...s.settings, enabled: true } },
      time,
    );
    adminRelay(
      s,
      { action: 'pause', storyId: story.id, version: story.version },
      time,
    );
    expect(story.lease).toBeNull();
    expect(story.state).toBe('paused');
  });
  it('anonymizes account removal and can erase authored text without removing later turns', () => {
    const s = setup();
    eraseRelayAccount(s, ids[0]!, true);
    expect(s.stories[0]!.turns[0]!.authorId).toBeNull();
    expect(s.stories[0]!.turns[0]!.body).toBe('');
    expect(s.stories[0]!.turns[0]!.status).toBe('hidden');
    eraseRelayAccount(s, ids[1]!, false);
    expect(s.stories[0]!.lease).toBeNull();
    expect(relayStateSchema.safeParse(s).success).toBe(true);
  });
});

describe('relay persistence and permissions', () => {
  it('rolls back failed actions, persists locally and survives a full backup restore', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'snh-relay-'));
    try {
      const file = join(directory, 'store.json');
      const repo = await LocalRepository.open(file);
      await repo.relay.atomic((s) => actRelay(s, ids[0]!, start(), time));
      const before = await repo.relay.read();
      await expect(
        repo.relay.atomic((s) => {
          s.stories = [];
          throw Error('rollback');
        }),
      ).rejects.toThrow('rollback');
      expect(await repo.relay.read()).toEqual(before);
      expect(await (await LocalRepository.open(file)).relay.read()).toEqual(
        before,
      );
      const snapshot = await repo.backup.snapshot();
      await repo.relay.atomic((s) => {
        s.stories = [];
      });
      await repo.backup.restore(snapshot);
      expect(await repo.relay.read()).toEqual(before);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
  it('serializes concurrent mutations rather than losing one update', async () => {
    const repo = new MemoryRepository();
    await Promise.all([
      repo.relay.atomic((s) => actRelay(s, ids[0]!, start(), time)),
      repo.relay.atomic((s) => actRelay(s, ids[1]!, start(), time)),
    ]);
    expect((await repo.relay.read()).stories).toHaveLength(2);
  });
  it('protects writes with account login, origin and CSRF, while public reading exposes no account IDs', async () => {
    const repo = new MemoryRepository();
    const secret = 'relay-test-only-secret-with-at-least-32-chars';
    const origin = 'https://relay.test';
    const app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'test',
        APP_ORIGIN: origin,
        SESSION_SECRET: secret,
      }),
    });
    const token = 'b'.repeat(64);
    const now = Date.now();
    const identityId = crypto.randomUUID();
    const accountId = ids[0]!;
    repo.state.sessions.push({
      id: identityId,
      tokenHash: 'x',
      createdAt: now,
      expiresAt: now + 100000,
    });
    repo.state.accounts!.push({
      id: accountId,
      userId: identityId,
      username: 'relayuser',
      email: null,
      passwordHash: 'hash',
      recoveryHash: 'hash',
      version: 0,
      createdAt: now,
      updatedAt: now,
      passwordChangedAt: now,
      recoveryUpdatedAt: now,
    });
    repo.state.authSessions!.push({
      id: crypto.randomUUID(),
      tokenHash: await hash(token),
      accountId,
      credentialVersion: 0,
      device: 'test',
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + 100000,
    });
    const headers = {
      Origin: origin,
      Cookie: 'snh_account_dev=' + token,
      'Content-Type': 'application/json',
      'X-CSRF-Token': await sign(secret, 'csrf:' + token),
    };
    const post = (extra: Record<string, string> = {}) =>
      app.request('/api/relay/action', {
        method: 'POST',
        headers: { ...headers, ...extra },
        body: JSON.stringify(start()),
      });
    expect((await post({ 'X-CSRF-Token': '' })).status).toBe(403);
    expect((await post({ Origin: 'https://elsewhere.test' })).status).toBe(403);
    expect((await post()).status).toBe(200);
    const publicData = await (await app.request('/api/relay/public')).json();
    expect(publicData.stories).toHaveLength(0);
    expect(JSON.stringify(publicData)).not.toContain(accountId);
    for (let i = 0; i < 91; i++) {
      const pulse = await app.request('/api/relay/action', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'presence',
          willing: false,
          locale: 'zh',
        }),
      });
      expect(pulse.status).toBe(200);
    }
    expect((await post()).status).toBe(200);
    expect((await app.request('/api/admin/relay')).status).toBe(403);
    const boot = await app.request('/api/session');
    const guest = await boot.json();
    expect(
      (
        await app.request('/api/relay/action', {
          method: 'POST',
          headers: {
            Origin: origin,
            Cookie: boot.headers.get('set-cookie')!.split(';')[0]!,
            'Content-Type': 'application/json',
            'X-CSRF-Token': guest.csrf,
          },
          body: JSON.stringify(start()),
        })
      ).status,
    ).toBe(403);
  });
});

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'PostgreSQL relay transaction',
  () => {
    const parent = createPostgresRepository(
      process.env.TEST_DATABASE_URL ?? 'postgres://unused',
    );
    const name = 'snh_relay_' + crypto.randomUUID().replaceAll('-', '');
    const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgres://unused');
    url.pathname = '/' + name;
    const pg = createPostgresRepository(url.href);
    beforeAll(async () => {
      await parent.client.unsafe(`CREATE DATABASE "${name}"`);
      await pg.initialize(false);
    });
    afterAll(async () => {
      await pg.close();
      await parent.client.unsafe(
        `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`,
      );
      await parent.close();
    });
    it('serializes two connections, survives reconnect and is included in PostgreSQL backups', async () => {
      const previous = await pg.repo.relay.read();
      const other = createPostgresRepository(url.href);
      try {
        await pg.repo.relay.atomic((s) => Object.assign(s, emptyRelay()));
        await Promise.all([
          pg.repo.relay.atomic((s) => actRelay(s, ids[0]!, start(), time)),
          other.repo.relay.atomic((s) => actRelay(s, ids[1]!, start(), time)),
        ]);
        const state = await other.repo.relay.read();
        expect(state.stories).toHaveLength(2);
        const snapshot = await pg.repo.backup!.snapshot();
        expect(
          snapshot.tables.find((t) => t.name === 'relay_workspace')!.rows[0]!
            .state,
        ).toEqual(state);
        await expect(
          pg.repo.backup!.validate(snapshot),
        ).resolves.toBeUndefined();
      } finally {
        await pg.repo.relay.atomic((s) => Object.assign(s, previous));
        await other.close();
      }
    });
  },
);
