import { objectHealth } from '../../packages/contracts/src/entity-attributes';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  emptyJournal,
  journalDataSchema,
  journalDaySchema,
} from '../../packages/contracts/src/journal';
import { MemoryRepository } from '../../packages/database/src/memory';
import { LocalRepository } from '../../packages/database/src/local';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import type { Repository } from '../../packages/domain/src';
import { createApp } from '../../apps/api/src/app';
import { hash, sign } from '../../apps/api/src/security';
import { parseEnv } from '../../packages/config/src/env';
import { schemaFingerprints } from '../../packages/database/src/backup-validation';
import { databaseQuerySchema } from '../../packages/contracts/src/admin';
import { verifyPassword } from '../../apps/api/src/password';
import {
  emptyHabitat,
  habitatStateSchema,
  habitatActionSchema,
  companionCatalog,
  normalizeHabitatState,
  legacyCompanionHP,
} from '../../packages/contracts/src/companions';
import {
  changeHabitat,
  brokenPieces,
} from '../../packages/domain/src/companion-state';
async function account(repo: Repository, name = 'journal_user') {
  const now = Date.now(),
    userId = crypto.randomUUID(),
    id = crypto.randomUUID(),
    token = crypto.randomUUID().replaceAll('-', '').repeat(2);
  await repo.saveSession({
    id: userId,
    tokenHash: await hash('guest:' + token),
    createdAt: now,
    expiresAt: now + 86400000,
  });
  await repo.accounts.register(
    userId,
    {
      id,
      userId,
      username: name,
      email: null,
      passwordHash: 'test-hash',
      recoveryHash: 'test-hash',
      version: 0,
      createdAt: now,
      updatedAt: now,
      passwordChangedAt: now,
      recoveryUpdatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      accountId: id,
      tokenHash: await hash(token),
      credentialVersion: 0,
      device: 'journal tests',
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + 86400000,
    },
    true,
  );
  return { id, userId, token };
}
const day = '2026-10-15';
const content = () => ({
  ...emptyJournal(),
  note: '仅供自己查看的记录',
  mood: 'bright' as const,
  strokes: [
    {
      color: '#387f9a' as const,
      points: [
        [100, 100],
        [300, 400],
      ] as [number, number][],
    },
  ],
  stamps: [
    {
      id: crypto.randomUUID(),
      kind: 'star' as const,
      x: 500,
      y: 500,
      angle: 7,
    },
  ],
});
describe('private mood journal', () => {
  it('keeps repeated capsule resets and their limit independent from other feature writes', async () => {
    const repo = new MemoryRepository(),
      a = await account(repo),
      origin = 'https://quota.test',
      secret = 'quota-test-secret-with-at-least-32-characters',
      app = createApp({
        repo,
        config: parseEnv({ APP_ORIGIN: origin, SESSION_SECRET: secret }),
      }),
      headers = {
        Origin: origin,
        Cookie: 'snh_account_dev=' + a.token,
        'Content-Type': 'application/json',
        'X-CSRF-Token': await sign(secret, 'csrf:' + a.token),
        'X-Journal-Account': a.id,
      },
      today = new Date().toISOString().slice(0, 10);
    let version: number | null = null;
    const reset = () =>
      app.request('/api/journal/habitat/' + today, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'reset', version, offset: 0 }),
      });
    for (let n = 0; n < 91; n++) {
      const response = await reset();
      expect(response.status).toBe(200);
      version = (await response.json()).version;
    }
    const hour = Math.floor(Date.now() / 3600000),
      bucket = `habitat-action:${a.userId}:${hour}`;
    expect(repo.state.limits[bucket]?.count).toBe(91);
    expect(repo.state.limits[`interact:${a.userId}:${hour}`]).toBeUndefined();
    repo.state.limits[bucket]!.count = 150;
    const limited = await reset();
    expect(limited.status).toBe(429);
    expect((await limited.json()).error.code).toBe('RATE_LIMITED');
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    const profile = await app.request('/api/journal/' + today, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ version: null, data: content() }),
    });
    expect(profile.status).toBe(200);
    expect(repo.state.limits[`interact:${a.userId}:${hour}`]).toBeUndefined();
    expect(repo.state.limits[`journal-save:${a.userId}:${hour}`]?.count).toBe(
      1,
    );
    expect(limited.headers.get('X-RateLimit-Limit')).toBe('150');
  });

  it('keeps five distinct daily companion slots and restores an empty scene on reset', async () => {
    const repo = new MemoryRepository(),
      a = await account(repo),
      b = await account(repo, 'another_habitat');
    let saved = await repo.habitats.atomic(a.id, day, null, (state) =>
      changeHabitat(
        state,
        { action: 'draw', version: null, offset: 0 },
        () => 0,
      ),
    );
    expect(saved.state.members[0]!.kind).toBe('sprout');
    expect(await repo.habitats.read(b.id, day)).toBeNull();
    const collisions = await Promise.allSettled([
      repo.habitats.atomic(a.id, day, saved.version, (s) =>
        changeHabitat(
          s,
          { action: 'draw', version: saved.version, offset: 0 },
          () => 0.3,
        ),
      ),
      repo.habitats.atomic(a.id, day, saved.version, (s) =>
        changeHabitat(
          s,
          { action: 'draw', version: saved.version, offset: 0 },
          () => 0.4,
        ),
      ),
    ]);
    expect(collisions.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    saved = (await repo.habitats.read(a.id, day))!;
    while (saved.state.draws < 5)
      saved = await repo.habitats.atomic(a.id, day, saved.version, (s) =>
        changeHabitat(
          s,
          { action: 'draw', version: saved.version, offset: 0 },
          () => 0.3,
        ),
      );
    expect(new Set(saved.state.members.map((m) => m.kind)).size).toBe(5);
    await expect(
      repo.habitats.atomic(a.id, day, saved.version, (s) =>
        changeHabitat(s, { action: 'draw', version: saved.version, offset: 0 }),
      ),
    ).rejects.toMatchObject({ code: 'COMPANION_LIMIT' });
    const broken = structuredClone(saved.state);
    broken.objects = broken.objects.flatMap((o) =>
      o.source === 'house' ? brokenPieces(o) : [o],
    );
    saved = await repo.habitats.atomic(a.id, day, saved.version, (s) =>
      changeHabitat(s, {
        action: 'sync',
        version: saved.version,
        offset: 0,
        state: broken,
      }),
    );
    const previousIds = saved.state.members.map((m) => m.id),
      fragments = saved.state.objects.filter((o) => o.kind === 'piece');
    expect(fragments).toHaveLength(6);
    saved = await repo.habitats.atomic(a.id, day, saved.version, (s) =>
      changeHabitat(
        s,
        { action: 'reset', version: saved.version, offset: 0 },
        () => 0.3,
      ),
    );
    expect(saved.state.members).toHaveLength(0);
    expect(saved.state.members.every((m) => !previousIds.includes(m.id))).toBe(
      true,
    );
    expect(saved.state.objects.filter((o) => o.kind === 'piece')).toHaveLength(
      0,
    );
    expect(saved.state.machine!.hp).toBe(objectHealth.machine);
    const snapshot = await repo.backup!.snapshot();
    await repo.backup!.restore(snapshot);
    expect((await repo.habitats.read(a.id, day))!.state).toEqual(saved.state);
    await repo.accounts.close(a.id, 0, 'keep', 'new-guest-hash');
    expect(await repo.habitats.read(a.id, day)).toBeNull();
  });
  it('applies the new health balance to saved companions without healing or reviving them', () => {
    const legacy = emptyHabitat();
    delete legacy.vitalityVersion;
    legacy.draws = 3;
    legacy.members = [
      {
        id: crypto.randomUUID(),
        kind: 'pudding',
        hp: legacyCompanionHP.pudding / 2,
        x: 300,
        y: 800,
        angle: 0,
      },
      {
        id: crypto.randomUUID(),
        kind: 'cloud',
        hp: 0,
        x: 500,
        y: 800,
        angle: 0,
      },
      {
        id: crypto.randomUUID(),
        kind: 'sprout',
        hp: legacyCompanionHP.sprout,
        x: 650,
        y: 800,
        angle: 0,
      },
    ];
    const balanced = normalizeHabitatState(legacy);
    expect(balanced.members.map((m) => m.hp)).toEqual([
      companionCatalog.pudding.hp / 2,
      0,
      companionCatalog.sprout.hp,
    ]);
    expect(habitatStateSchema.safeParse(balanced).success).toBe(true);
    expect(normalizeHabitatState(balanced)).toEqual(balanced);
    expect(legacy.members[0]!.hp).toBe(legacyCompanionHP.pudding / 2);
  });
  it('rejects tampered companion rosters, resurrection and malformed fragments', () => {
    const initial = changeHabitat(
        emptyHabitat(),
        { action: 'draw', version: null, offset: 0 },
        () => 0,
      ),
      bad = structuredClone(initial);
    bad.members[0]!.hp = 0;
    expect(habitatStateSchema.safeParse(bad).success).toBe(false);
    expect(
      habitatActionSchema.safeParse({
        action: 'sync',
        offset: 0,
        version: 0,
        state: { ...initial, draws: 0 },
      }).success,
    ).toBe(false);
    const normal = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0.2,
    );
    normal.members[0]!.hp = 100;
    const revived = structuredClone(normal);
    revived.members[0]!.hp = companionCatalog[revived.members[0]!.kind].hp;
    expect(() =>
      changeHabitat(normal, {
        action: 'sync',
        offset: 0,
        version: 0,
        state: revived,
      }),
    ).toThrow();
    const missing = structuredClone(normal);
    missing.objects = [];
    expect(() =>
      changeHabitat(normal, {
        action: 'sync',
        version: 0,
        offset: 0,
        state: missing,
      }),
    ).toThrow();
  });
  it('migrates legacy debris once and persists destroyed fragments without healing or regeneration', () => {
    const old = emptyHabitat();
    old.vitalityVersion = 4;
    old.objects = old.objects.flatMap((o) =>
      o.source === 'house'
        ? brokenPieces(o).map((p) => ({ ...p, hp: 0 }))
        : [o],
    );
    expect(habitatStateSchema.safeParse(old).success).toBe(true);
    const migrated = normalizeHabitatState(old);
    expect(
      migrated.objects
        .filter((o) => o.kind === 'piece')
        .every((o) => o.hp === objectHealth.fragment),
    ).toBe(true);
    const damaged = structuredClone(migrated);
    damaged.objects.find((o) => o.id === 'house-0')!.hp = 0;
    damaged.objects.find((o) => o.id === 'house-1')!.hp = 30;
    const saved = changeHabitat(migrated, {
      action: 'sync',
      version: 1,
      offset: 0,
      state: damaged,
    });
    expect(habitatStateSchema.safeParse(saved).success).toBe(true);
    expect(normalizeHabitatState(saved)).toEqual(saved);
    const forged = structuredClone(saved);
    forged.objects.find((o) => o.id === 'house-0')!.hp = objectHealth.fragment;
    expect(() =>
      changeHabitat(saved, {
        action: 'sync',
        version: 2,
        offset: 0,
        state: forged,
      }),
    ).toThrow();
  });
  it('validates real dates and bounded, finite drawing data', () => {
    expect(
      journalDataSchema.safeParse({ ...content(), note: '记'.repeat(5000) })
        .success,
    ).toBe(true);
    expect(
      journalDataSchema.safeParse({ ...content(), note: '记'.repeat(5001) })
        .success,
    ).toBe(false);
    const blocks = Array.from({ length: 50 }, () => ({
      id: crypto.randomUUID(),
      kind: 'hex',
      color: '#ecae66',
      x: 300,
      y: 300,
      angle: 0,
    }));
    expect(journalDataSchema.safeParse({ ...content(), blocks }).success).toBe(
      true,
    );
    expect(
      journalDataSchema.safeParse({
        ...content(),
        blocks: [...blocks, blocks[0]],
      }).success,
    ).toBe(false);
    expect(journalDaySchema.safeParse('2026-02-29').success).toBe(false);
    expect(journalDaySchema.safeParse('2024-02-29').success).toBe(true);
    expect(journalDataSchema.safeParse(content()).success).toBe(true);
    expect(
      journalDataSchema.safeParse({ ...content(), note: 'x'.repeat(5001) })
        .success,
    ).toBe(false);
    expect(
      journalDataSchema.safeParse({
        ...content(),
        activities: ['rest', 'rest'],
      }).success,
    ).toBe(false);
    expect(
      journalDataSchema.safeParse({
        ...content(),
        strokes: [{ color: '#387f9a', points: [[NaN, 100]] }],
      }).success,
    ).toBe(false);
    expect(
      journalDataSchema.safeParse({
        ...content(),
        stamps: [{ ...content().stamps[0], x: 2000 }],
      }).success,
    ).toBe(false);
  });
  it('keeps accounts isolated, prevents concurrent overwrite, and deletes only the chosen day', async () => {
    const repo = new MemoryRepository(),
      a = await account(repo),
      b = await account(repo, 'another_user'),
      data = content();
    const first = await repo.journal.save(a.id, day, { data, version: null });
    expect(await repo.journal.list(b.id, '2026-01-01', '2026-12-31')).toEqual(
      [],
    );
    const results = await Promise.allSettled([
      repo.journal.save(a.id, day, {
        data: { ...data, note: 'one' },
        version: 0,
      }),
      repo.journal.save(a.id, day, {
        data: { ...data, note: 'two' },
        version: 0,
      }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await expect(
      repo.journal.remove(b.id, day, first.version),
    ).rejects.toThrow();
    await repo.journal.save(a.id, '2026-10-14', { data, version: null });
    await repo.journal.remove(a.id, day, 1);
    expect(
      (await repo.journal.list(a.id, '2026-01-01', '2026-12-31')).map(
        (e) => e.day,
      ),
    ).toEqual(['2026-10-14']);
    expect(
      (await repo.journal.adminList({ page: 1, q: 'JOURNAL_', mood: 'bright' }))
        .total,
    ).toBe(1);
  });
  it('persists across local reconnect, round trips full backups, and erases private entries even when keeping public anonymous data', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'snh-journal-'));
    try {
      const path = join(folder, 'data.json'),
        repo = await LocalRepository.open(path),
        a = await account(repo);
      const first = await repo.journal.save(a.id, day, {
        version: null,
        data: content(),
      });
      const reopened = await LocalRepository.open(path);
      expect((await reopened.journal.list(a.id, day, day))[0]).toEqual(first);
      const snapshot = await reopened.backup.snapshot();
      expect(
        snapshot.tables.find((t) => t.name === 'journal_entries')!.rows,
      ).toHaveLength(1);
      const broken = structuredClone(snapshot);
      broken.tables.find(
        (t) => t.name === 'journal_entries',
      )!.rows[0]!.accountId = crypto.randomUUID();
      await expect(reopened.backup.validate(broken)).rejects.toThrow();
      await reopened.journal.remove(a.id, day, 0);
      await reopened.backup.restore(snapshot);
      expect((await reopened.journal.list(a.id, day, day))[0]).toEqual(first);
      await reopened.accounts.close(a.id, 0, 'keep', 'new-anonymous-token');
      expect(await reopened.journal.list(a.id, day, day)).toEqual([]);
      expect(reopened.state.sessions.some((s) => s.id === a.userId)).toBe(true);
      expect(JSON.parse(await readFile(path, 'utf8')).journal).toEqual([]);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
  it('rejects stale identity, CSRF, cross-origin and anonymous writes; exposes no private data publicly or to moderators', async () => {
    const repo = new MemoryRepository(),
      a = await account(repo),
      b = await account(repo, 'other_user'),
      secret = 'journal-unit-secret-at-least-32-characters',
      origin = 'https://journal.test',
      adminHash = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA';
    const app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'test',
        APP_ORIGIN: origin,
        SESSION_SECRET: secret,
        ADMIN_USERNAME: 'owner',
        ADMIN_PASSWORD_HASH: adminHash,
      }),
    });
    const headers = {
      Origin: origin,
      Cookie: 'snh_account_dev=' + a.token,
      'Content-Type': 'application/json',
      'X-CSRF-Token': await sign(secret, 'csrf:' + a.token),
      'X-Journal-Account': a.id,
    };
    const write = (
      extra: Record<string, string> = {},
      data = content(),
      version: number | null = null,
    ) =>
      app.request('/api/journal/' + day, {
        method: 'PUT',
        headers: { ...headers, ...extra },
        body: JSON.stringify({ version, data }),
      });
    expect((await write({ 'X-CSRF-Token': '' })).status).toBe(403);
    expect((await write({ Origin: 'https://else.test' })).status).toBe(403);
    expect((await write({ 'X-Journal-Account': b.id })).status).toBe(409);
    expect((await write()).status).toBe(200);
    const view = await (
      await app.request('/api/journal?from=' + day + '&to=' + day, { headers })
    ).json();
    expect(view.accountId).toBe(a.id);
    expect(view.entries[0].data.note).toBe(content().note);
    const habitatDay = new Date().toISOString().slice(0, 10),
      habitatWrite = (input: unknown, extra: Record<string, string> = {}) =>
        app.request(`/api/journal/habitat/${habitatDay}`, {
          method: 'POST',
          headers: { ...headers, ...extra },
          body: JSON.stringify(input),
        });
    expect(
      (
        await habitatWrite(
          { action: 'draw', version: null, offset: 0 },
          { 'X-CSRF-Token': '' },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await habitatWrite(
          { action: 'draw', version: null, offset: 0 },
          { 'X-Journal-Account': b.id },
        )
      ).status,
    ).toBe(409);
    const habitatResponse = await habitatWrite({
      action: 'draw',
      version: null,
      offset: 0,
    });
    expect(habitatResponse.status).toBe(200);
    const habitat = await habitatResponse.json();
    expect(habitat.state.draws).toBe(1);
    expect(
      await (
        await app.request(`/api/journal/habitat/${habitatDay}`, {
          headers: {
            ...headers,
            Cookie: 'snh_account_dev=' + b.token,
            'X-Journal-Account': b.id,
          },
        })
      ).json(),
    ).toBeNull();
    expect(
      (await habitatWrite({ action: 'draw', version: null, offset: 0 })).status,
    ).toBe(409);
    const fake = structuredClone(habitat.state);
    fake.members[0].kind = fake.members[0].kind === 'ember' ? 'cloud' : 'ember';
    expect(
      (
        await habitatWrite({
          action: 'sync',
          version: habitat.version,
          offset: 0,
          state: fake,
        })
      ).status,
    ).toBe(400);
    const other = await (
      await app.request('/api/journal?from=' + day + '&to=' + day, {
        headers: { Cookie: 'snh_account_dev=' + b.token },
      })
    ).json();
    expect(other.entries).toEqual([]);
    expect(
      await (await app.request('/api/journal/random', { headers })).json(),
    ).toMatchObject({ accountId: a.id, day });
    expect(
      await (
        await app.request('/api/journal/random', {
          headers: {
            Cookie: 'snh_account_dev=' + b.token,
            'X-Journal-Account': b.id,
          },
        })
      ).json(),
    ).toBeNull();
    await repo.journal.save(a.id, '2024-05-01', {
      data: content(),
      version: null,
    });
    const old = (await repo.journal.list(a.id, day, day))[0]!;
    expect(await repo.journal.random(a.id, old.id)).toMatchObject({
      day: '2024-05-01',
    });
    expect(await repo.journal.count(a.id)).toBe(2);
    const boot = await app.request('/api/session'),
      guest = await boot.json(),
      guestHeaders = {
        Origin: origin,
        Cookie: boot.headers.get('set-cookie')!.split(';')[0]!,
        'Content-Type': 'application/json',
        'X-CSRF-Token': guest.csrf,
      };
    expect((await write(guestHeaders)).status).toBe(403);
    const anonymous = await (
      await app.request('/api/journal?from=' + day + '&to=' + day, {
        headers: guestHeaders,
      })
    ).json();
    expect(anonymous.entries).toEqual([]);
    expect(JSON.stringify(anonymous)).not.toContain(a.id);
    const token = 'd'.repeat(64),
      credentialVersion = await sign(secret, `admin:owner:${adminHash}`);
    repo.state.adminSessions = [
      {
        tokenHash: await hash(token),
        actor: { id: 'mod', username: 'moderator', role: 'moderator' },
        credentialVersion,
        createdAt: Date.now(),
        expiresAt: Date.now() + 600000,
      },
    ];
    expect(
      (
        await app.request('/api/admin/journal', {
          headers: { Cookie: 'snh_admin_dev=' + token },
        })
      ).status,
    ).toBe(403);
    repo.state.adminSessions[0]!.actor.role = 'owner';
    const ownerHeaders = {
      Origin: origin,
      Cookie: 'snh_admin_dev=' + token,
      'Content-Type': 'application/json',
      'X-CSRF-Token': await sign(secret, 'admin-csrf:' + token),
    };
    const adminView = await (
      await app.request(`/api/admin/journal?q=journal&from=${day}&to=${day}`, {
        headers: ownerHeaders,
      })
    ).json();
    expect(adminView.total).toBe(1);
    const edit = await app.request(`/api/admin/journal/${a.id}/${day}`, {
      method: 'PUT',
      headers: ownerHeaders,
      body: JSON.stringify({
        version: 0,
        data: { ...content(), note: '站长修正' },
      }),
    });
    expect(edit.status).toBe(200);
    expect(JSON.stringify(repo.state.adminAudit)).not.toContain('站长修正');
    expect(JSON.stringify(repo.state.adminAudit)).not.toContain(content().note);
    expect((await write({}, content(), 0)).status).toBe(409);
    const adminCreated = await app.request('/api/admin/accounts', {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({
        username: 'Owner.New',
        password: 'owner-created-password-123',
        email: 'contact@example.com',
      }),
    });
    expect(adminCreated.status).toBe(201);
    const created = await adminCreated.json(),
      stored = await repo.accounts.byId(created.account.id);
    expect(stored?.username).toBe('owner.new');
    expect(stored?.email).toBe('contact@example.com');
    expect(
      await verifyPassword('owner-created-password-123', stored!.passwordHash),
    ).toBe(true);
    expect(stored!.recoveryHash).toBe(
      await hash('account-recovery:' + created.recoveryCode),
    );
    expect(created).not.toHaveProperty('passwordHash');
    expect(
      repo.state.authSessions!.some((s) => s.accountId === stored!.id),
    ).toBe(false);
    expect(
      repo.state.sessions.find((s) => s.id === stored!.userId)?.provenance
        ?.origin,
    ).toBe('admin');
    expect(JSON.stringify(repo.state.adminAudit)).not.toContain(
      'owner-created-password-123',
    );
    const duplicate = await app.request('/api/admin/accounts', {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({
        username: 'OWNER.NEW',
        password: 'owner-created-password-123',
      }),
    });
    expect(duplicate.status).toBe(409);
    expect(
      repo.state.accounts!.filter((a) => a.username === 'owner.new'),
    ).toHaveLength(1);
  });
  it('recreates exact pre-journal schema fingerprints without accepting unknown schema changes', () => {
    const previous = {
      version: 1,
      storage: 'local',
      rowShapes: { sessions: { object: { id: 'string' } } },
      uniqueKeys: { sessions: [['id']] },
      relations: [],
    };
    const current = {
      ...previous,
      rowShapes: {
        ...previous.rowShapes,
        journal_entries: { object: { id: 'string' } },
      },
      uniqueKeys: { ...previous.uniqueKeys, journal_entries: [['id']] },
      relations: [['journal_entries', 'accountId', 'accounts', 'id']],
    };
    expect(schemaFingerprints(current)).toContain(
      createHash('sha256').update(JSON.stringify(previous)).digest('hex'),
    );
  });
});
describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'journal PostgreSQL transactions and restore',
  () => {
    const parent = createPostgresRepository(
        process.env.TEST_DATABASE_URL ?? 'postgres://unused',
      ),
      name = 'snh_journal_' + crypto.randomUUID().replaceAll('-', ''),
      url = new URL(process.env.TEST_DATABASE_URL ?? 'postgres://unused');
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
    it('enforces one daily row, atomic revisions, backup validation and account cascade', async () => {
      const a = await account(pg.repo),
        other = createPostgresRepository(url.href),
        data = content();
      try {
        const rows = await pg.repo.admin.database!.rows(
          'public.accounts',
          databaseQuerySchema.parse({ q: a.id }),
        );
        expect(rows.items[0]?.provenance?.origin).toBe('user');
        const firstAccount = await pg.repo.accounts.byId(a.id);
        const created = await pg.repo.accounts.adminCreate({
          ...firstAccount!,
          id: crypto.randomUUID(),
          userId: crypto.randomUUID(),
          username: 'admin_' + crypto.randomUUID().slice(0, 8),
        });
        const createdRows = await pg.repo.admin.database!.rows(
          'public.accounts',
          databaseQuerySchema.parse({ q: created.id }),
        );
        expect(createdRows.items[0]?.provenance?.origin).toBe('admin');
        const results = await Promise.allSettled([
          pg.repo.journal.save(a.id, day, { version: null, data }),
          other.repo.journal.save(a.id, day, { version: null, data }),
        ]);
        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        const habitatResults = await Promise.allSettled([
          pg.repo.habitats.atomic(a.id, day, null, (s) =>
            changeHabitat(
              s,
              { action: 'draw', version: null, offset: 0 },
              () => 0,
            ),
          ),
          other.repo.habitats.atomic(a.id, day, null, (s) =>
            changeHabitat(
              s,
              { action: 'draw', version: null, offset: 0 },
              () => 0.2,
            ),
          ),
        ]);
        expect(
          habitatResults.filter((r) => r.status === 'fulfilled'),
        ).toHaveLength(1);
        const habitat = await pg.repo.habitats.read(a.id, day);
        expect(habitat?.state.draws).toBe(1);
        const snapshot = await pg.repo.backup!.snapshot();
        await pg.repo.backup!.validate(snapshot);
        await pg.repo.journal.remove(a.id, day, 0);
        await pg.repo.backup!.restore(snapshot);
        expect(await pg.repo.habitats.read(a.id, day)).toEqual(habitat);
        expect(await pg.repo.journal.list(a.id, day, day)).toHaveLength(1);
        const page = await pg.repo.journal.adminList({ page: 1, q: 'JOURNAL' });
        expect(page.total).toBe(1);
        await pg.repo.accounts.close(a.id, 0, 'keep', 'new-guest-hash');
        expect(await pg.repo.journal.list(a.id, day, day)).toHaveLength(0);
        expect(await pg.repo.habitats.read(a.id, day)).toBeNull();
      } finally {
        await other.close();
      }
    });
  },
);
