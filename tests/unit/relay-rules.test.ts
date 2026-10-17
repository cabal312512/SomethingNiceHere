import { describe, expect, it } from 'vitest';
import {
  emptyRelay,
  relayStateSchema,
  relayActionSchema,
  relayWindowMs,
  type RelayState,
  type RelayAction,
} from '../../packages/contracts/src/relay';
import {
  actRelay,
  adminRelay,
  relayLibrary,
  relayStoryPage,
  relayView,
  settleRelay,
} from '../../packages/domain/src/relay';
import { MemoryRepository } from '../../packages/database/src/memory';
import { createApp } from '../../apps/api/src/app';
import { hash, sign } from '../../apps/api/src/security';
import { parseEnv } from '../../packages/config/src/env';

const people = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
const now = Date.parse('2026-10-16T12:00:00+08:00');
const opening = (
  extra: object = {},
): Extract<RelayAction, { action: 'start' }> => ({
  action: 'start',
  title: '雨停以后',
  body: '下班的时候，便利店门口多了一把蓝色的伞。',
  requestId: crypto.randomUUID(),
  ...extra,
});
const library = (s: RelayState, accountId?: string, page = 1) =>
  relayLibrary(s, { page }, accountId);
function ready() {
  const s = emptyRelay();
  actRelay(s, people[0]!, opening(), now);
  actRelay(
    s,
    people[1]!,
    { action: 'presence', willing: true, locale: 'zh' },
    now,
  );
  return s;
}
function append(s: RelayState, at: number, anonymous = true) {
  const story = s.stories[0]!,
    lease = story.lease!;
  expect(lease).toBeTruthy();
  const id = { storyId: story.id, leaseId: lease.id };
  actRelay(s, lease.accountId, { action: 'accept', ...id, anonymous }, at);
  actRelay(
    s,
    lease.accountId,
    {
      action: 'submit',
      ...id,
      body: `第 ${story.turns.length + 1} 段，伞上的纸条换了一个字。`,
      requestId: crypto.randomUUID(),
    },
    at + 1,
    {
      username: 'registered-writer',
      location: { country: '中国', region: '浙江' },
    },
  );
}
describe('three-day relay rules and persistent history', () => {
  it('reveals stories only to their starter, participants or the current recipient, even with a known story ID', () => {
    const s = ready(),
      story = s.stories[0]!;
    expect(relayView(s, now).stories).toEqual([]);
    expect(relayView(s, now, people[2]).stories).toEqual([]);
    expect(library(s, people[2]).total).toBe(0);
    expect(() => relayStoryPage(s, story.id, 1, people[2], now)).toThrow(
      'NOT_FOUND',
    );
    expect(() => relayStoryPage(s, story.id, 1, undefined, now)).toThrow(
      'NOT_FOUND',
    );
    expect(relayStoryPage(s, story.id, 1, people[1], now).story.turnCount).toBe(
      1,
    );
    expect(relayLibrary(s, { page: 1 }, people[1], now).total).toBe(1);
    expect(() =>
      relayStoryPage(s, story.id, 1, people[1], now + relayWindowMs),
    ).toThrow('NOT_FOUND');
    expect(
      relayLibrary(s, { page: 1 }, people[1], now + relayWindowMs).total,
    ).toBe(0);
    const identity = { storyId: story.id, leaseId: story.lease!.id };
    actRelay(s, people[1]!, { action: 'accept', ...identity }, now + 1);
    actRelay(s, people[1]!, { action: 'skip', ...identity }, now + 2);
    expect(
      relayStoryPage(s, story.id, 1, people[1], now + relayWindowMs).story
        .turnCount,
    ).toBe(1);
    expect(relayView(s, now + 3, people[2]).stories).toEqual([]);
  });
  it('keeps invitations across offline days and gives three fresh days on first acceptance only', () => {
    const s = ready(),
      story = s.stories[0]!,
      leaseId = story.lease!.id;
    expect(story.lease!.expiresAt).toBe(now + relayWindowMs);
    settleRelay(s, now + 2 * 86400000);
    expect(story.lease!.id).toBe(leaseId);
    const accepted = now + relayWindowMs - 1;
    actRelay(
      s,
      people[1]!,
      { action: 'accept', storyId: story.id, leaseId },
      accepted,
    );
    expect(story.lease!.expiresAt).toBe(accepted + relayWindowMs);
    actRelay(
      s,
      people[1]!,
      { action: 'accept', storyId: story.id, leaseId },
      accepted + 1000,
    );
    expect(story.lease!.expiresAt).toBe(accepted + relayWindowMs);
    settleRelay(s, accepted + relayWindowMs - 1);
    expect(story.lease!.id).toBe(leaseId);
    settleRelay(s, accepted + relayWindowMs);
    expect(story.lease).toBeNull();
    expect(library(s, people[1]).items[0]!.id).toBe(story.id);
    expect(() =>
      actRelay(
        s,
        people[1]!,
        {
          action: 'submit',
          storyId: story.id,
          leaseId,
          body: '太晚了',
          requestId: crypto.randomUUID(),
        },
        accepted + relayWindowMs,
      ),
    ).toThrow('RELAY_TASK_EXPIRED');
  });
  it('defaults to unlimited simultaneous assignments and enforces an adjustable cap without recalling work', () => {
    const s = ready();
    actRelay(s, people[0]!, opening(), now);
    actRelay(s, people[2]!, opening(), now);
    expect(relayView(s, now, people[1]).assignments).toHaveLength(3);
    adminRelay(
      s,
      { action: 'settings', settings: { ...s.settings, maxAssignments: 1 } },
      now,
    );
    actRelay(s, people[2]!, opening(), now);
    expect(relayView(s, now, people[1]).assignments).toHaveLength(3);
    expect(s.stories.at(-1)!.lease).toBeNull();
    adminRelay(
      s,
      { action: 'settings', settings: { ...s.settings, maxAssignments: 0 } },
      now,
    );
    expect(relayView(s, now, people[1]).assignments).toHaveLength(4);
  });
  it('lets the same writers return to a story beyond forty parts and pages the entire ordered line', () => {
    const s = ready();
    actRelay(
      s,
      people[0]!,
      { action: 'presence', willing: true, locale: 'zh' },
      now,
    );
    const story = s.stories[0]!;
    for (let i = 0; i < 85; i++) append(s, now + i * 3);
    expect(story.turns).toHaveLength(86);
    expect(story.state).toBe('waiting');
    expect(story.maxTurns).toBe(0);
    expect(new Set(story.turns.map((t) => t.authorId)).size).toBe(2);
    const pages = [1, 2, 3].map((page) =>
      relayStoryPage(s, story.id, page, people[0]),
    );
    expect(pages.map((p) => p.story.turns.length)).toEqual([40, 40, 6]);
    expect(pages.flatMap((p) => p.story.turns.map((t) => t.id))).toEqual(
      story.turns.map((t) => t.id),
    );
    expect(relayView(s, now, people[0]).stories[0]!.turns).toHaveLength(2);
    expect(relayView(s, now, people[0]).stories[0]!.turnCount).toBe(86);
  });
  it('counts two openings per Beijing calendar day atomically, including deleted stories and retries', async () => {
    const repo = new MemoryRepository();
    const first = opening();
    await repo.relay.atomic((s) => actRelay(s, people[0]!, first, now));
    const race = await Promise.allSettled(
      [1, 2].map(() =>
        repo.relay.atomic((s) => actRelay(s, people[0]!, opening(), now)),
      ),
    );
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await repo.relay.atomic((s) => {
      const story = s.stories[0]!;
      adminRelay(
        s,
        { action: 'delete', storyId: story.id, version: story.version },
        now,
      );
      expect(actRelay(s, people[0]!, first, now).lastActionStoryId).toBe(
        story.id,
      );
      expect(story.state).toBe('deleted');
      expect(story.turns[0]!.body).toBe('');
    });
    await expect(
      repo.relay.atomic((s) =>
        actRelay(
          s,
          people[0]!,
          opening(),
          Date.parse('2026-10-16T23:59:59+08:00'),
        ),
      ),
    ).rejects.toThrow('RELAY_START_LIMIT');
    await repo.relay.atomic((s) =>
      actRelay(
        s,
        people[0]!,
        opening(),
        Date.parse('2026-10-17T00:00:00+08:00'),
      ),
    );
    const state = await repo.relay.read();
    expect(
      relayView(state, Date.parse('2026-10-17T00:00:01+08:00'), people[0])
        .dailyStarts?.count,
    ).toBe(1);
    expect(state.stories).toHaveLength(3);
  });
  it('keeps all lifetime openings searchable, including old archived and deleted entries, without exposing private reviews', () => {
    const s = emptyRelay();
    for (let day = 0; day < 24; day++)
      for (let j = 0; j < 2; j++)
        actRelay(
          s,
          people[0]!,
          opening({ title: `旅途 ${day}-${j}` }),
          now + day * 86400000,
        );
    const first = s.stories[0]!;
    adminRelay(
      s,
      { action: 'archive', storyId: first.id, version: first.version },
      now + 24 * 86400000,
    );
    expect(relayView(s, now + 24 * 86400000, people[0]).stories).toHaveLength(
      40,
    );
    expect(library(s, people[0]).total).toBe(48);
    expect(library(s, people[0], 3).items).toHaveLength(12);
    expect(
      [1, 2, 3]
        .flatMap((page) => relayLibrary(s, { page }, people[0]).items)
        .some((story) => story.id === first.id),
    ).toBe(true);
    expect(relayStoryPage(s, first.id, 1, people[0]).story.turnCount).toBe(1);
    expect(() => relayStoryPage(s, first.id, 1, people[2])).toThrow(
      'NOT_FOUND',
    );
    s.settings.manualReview = true;
    actRelay(
      s,
      people[1]!,
      opening({ title: '还没公开' }),
      now + 24 * 86400000,
    );
    const pending = s.stories.at(-1)!;
    expect(library(s, people[1]).items[0]!.turns[0]!.body).toContain('便利店');
    expect(() => relayStoryPage(s, pending.id, 1, people[0])).toThrow(
      'NOT_FOUND',
    );
    expect(() => library(s)).toThrow('ACCOUNT_REQUIRED');
  });
  it('supports anonymous and named parts independently and inherits acceptance preference', () => {
    const s = ready(),
      story = s.stories[0]!;
    actRelay(
      s,
      people[0]!,
      { action: 'presence', willing: true, locale: 'zh' },
      now,
    );
    append(s, now + 1, false);
    append(s, now + 4, true);
    const turns = relayStoryPage(s, story.id, 1, people[0]).story.turns;
    expect(turns[1]).toMatchObject({
      anonymous: false,
      authorName: 'registered-writer',
      location: { country: '中国', region: '浙江' },
    });
    expect(turns[2]).toMatchObject({ anonymous: true, authorName: null });
    expect(JSON.stringify(turns)).not.toContain(people[0]!);
    expect(JSON.stringify(turns)).not.toContain(people[1]!);
    expect(story.turns[2]!.authorName).toBeNull();
    expect(
      relayActionSchema.safeParse({
        ...opening(),
        authorName: 'forged',
        location: { region: 'precise' },
      }).success,
    ).toBe(false);
    expect(
      relayActionSchema.safeParse(
        opening({
          anonymous: false,
          body: '字'.repeat(5000),
          title: '题'.repeat(80),
        }),
      ).success,
    ).toBe(true);
    expect(
      relayActionSchema.safeParse(opening({ body: '字'.repeat(5001) })).success,
    ).toBe(false);
  });
  it('edits or deletes one part without deleting later writing and retains the participant library after story deletion', () => {
    const s = ready(),
      story = s.stories[0]!;
    append(s, now + 1);
    adminRelay(
      s,
      {
        action: 'editTurn',
        storyId: story.id,
        turnId: story.turns[0]!.id,
        version: story.version,
        body: '修改过的开头',
      },
      now + 3,
    );
    expect(relayStoryPage(s, story.id, 1, people[0]).story.turns[0]!.body).toBe(
      '修改过的开头',
    );
    adminRelay(
      s,
      {
        action: 'deleteTurn',
        storyId: story.id,
        turnId: story.turns[0]!.id,
        version: story.version,
      },
      now + 4,
    );
    expect(
      relayStoryPage(s, story.id, 1, people[0]).story.turns[0],
    ).toMatchObject({
      body: '',
      status: 'deleted',
    });
    expect(story.turns[1]!.body).not.toBe('');
    expect(() =>
      adminRelay(
        s,
        {
          action: 'editTurn',
          storyId: story.id,
          turnId: story.turns[1]!.id,
          version: 0,
          body: 'stale',
        },
        now,
      ),
    ).toThrow('VERSION_CONFLICT');
    adminRelay(
      s,
      { action: 'delete', storyId: story.id, version: story.version },
      now + 5,
    );
    expect(library(s, people[0]).total).toBe(1);
    expect(library(s, people[1]).total).toBe(1);
    expect(relayView(s, now).stories).toHaveLength(0);
    expect(
      relayStoryPage(s, story.id, 1, people[1]).story.turns.every(
        (t) => !t.body,
      ),
    ).toBe(true);
    expect(() => relayStoryPage(s, story.id, 1, people[2])).toThrow(
      'NOT_FOUND',
    );
  });
  it('upgrades old backups, extends existing work and reopens automatically completed stories once', async () => {
    const current = ready();
    const legacy = JSON.parse(JSON.stringify(current));
    delete legacy.rulesVersion;
    delete legacy.starts;
    legacy.settings = {
      ...legacy.settings,
      maxAssignments: 1,
      inviteSeconds: 90,
      writingMinutes: 20,
      extensionMinutes: 10,
      maxTurns: 8,
    };
    for (const story of legacy.stories) {
      delete story.members;
      delete story.starterId;
      for (const turn of story.turns) {
        delete turn.anonymous;
        delete turn.authorName;
        delete turn.location;
      }
      delete story.lease.createdAt;
      delete story.lease.acceptedAt;
      delete story.lease.anonymous;
      story.lease.phase = 'writing';
      story.lease.extended = true;
      story.lease.expiresAt = now + 30 * 60000;
    }
    const oldComplete = structuredClone(legacy.stories[0]);
    oldComplete.id = crypto.randomUUID();
    oldComplete.maxTurns = 1;
    oldComplete.state = 'complete';
    oldComplete.lease = null;
    legacy.stories.push(oldComplete);
    const repo = new MemoryRepository();
    repo.state.relay = legacy;
    // The memory and local adapters use the same backup shape.
    const snapshot = await repo.backup.snapshot();
    await repo.backup.validate(snapshot);
    await repo.backup.restore(snapshot);
    const restored = await repo.relay.read();
    expect(restored.settings).toMatchObject({
      maxAssignments: 0,
      inviteSeconds: 259200,
      writingMinutes: 4320,
      maxTurns: 0,
    });
    expect(restored.stories[0]!.lease!.expiresAt).toBe(now + relayWindowMs);
    expect(library(restored, people[1]).total).toBe(1);
    expect(restored.stories[1]!.state).toBe('waiting');
    expect(relayStateSchema.parse(restored)).toEqual(restored);
  });
});

describe('relay history API privacy and payload limits', () => {
  it('takes attribution from the logged-in account, accepts 5000 Chinese characters and protects private history reads', async () => {
    const repo = new MemoryRepository(),
      secret = 'relay-rules-test-secret-long-enough-for-test',
      origin = 'https://relay-rules.test',
      time = Date.now();
    const token = 'c'.repeat(64),
      userId = crypto.randomUUID(),
      accountId = people[0]!;
    repo.state.sessions.push({
      id: userId,
      tokenHash: 'x',
      createdAt: time,
      expiresAt: time + 600000,
      geo: { country: '中国', region: '江苏' },
    });
    repo.state.accounts!.push({
      id: accountId,
      userId,
      username: 'real-relay-writer',
      email: null,
      passwordHash: 'hash',
      recoveryHash: 'hash',
      version: 0,
      createdAt: time,
      updatedAt: time,
      passwordChangedAt: time,
      recoveryUpdatedAt: time,
    });
    repo.state.authSessions!.push({
      id: crypto.randomUUID(),
      tokenHash: await hash(token),
      accountId,
      credentialVersion: 0,
      device: 'test',
      createdAt: time,
      lastSeenAt: time,
      expiresAt: time + 600000,
    });
    const app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'test',
        APP_ORIGIN: origin,
        SESSION_SECRET: secret,
      }),
    });
    const cookie = 'snh_account_dev=' + token;
    const post = (action: unknown) =>
      app.request('/api/relay/action', {
        method: 'POST',
        headers: {
          Origin: origin,
          Cookie: cookie,
          'Content-Type': 'application/json',
          'X-CSRF-Token': awaitableCsrf,
        },
        body: JSON.stringify(action),
      });
    const awaitableCsrf = await sign(secret, 'csrf:' + token);
    const response = await post(
      opening({
        anonymous: false,
        body: '下班时看见窗外的雨停了。'.repeat(500).slice(0, 5000),
      }),
    );
    expect(response.status).toBe(200);
    const storyId = (await response.json()).lastActionStoryId;
    expect((await app.request(`/api/relay/stories/${storyId}`)).status).toBe(
      404,
    );
    const page = await app.request(`/api/relay/stories/${storyId}`, {
      headers: { Cookie: cookie },
    });
    expect(page.headers.get('cache-control')).toContain('no-store');
    const publicTurn = (await page.json()).story.turns[0];
    expect(publicTurn).toMatchObject({
      authorName: 'real-relay-writer',
      anonymous: false,
    });
    expect(publicTurn.body).toHaveLength(5000);
    expect(JSON.stringify(publicTurn)).not.toContain(accountId);
    const mine = await app.request('/api/relay/stories', {
      headers: { Cookie: cookie },
    });
    expect((await mine.json()).total).toBe(1);
    expect((await app.request('/api/relay/stories')).status).toBe(403);
    expect(
      (await app.request(`/api/relay/stories?accountId=${accountId}`)).status,
    ).toBe(400);
    expect((await post({ ...opening(), authorName: 'fake' })).status).toBe(400);
    expect((await post(opening({ body: '雨'.repeat(5001) }))).status).toBe(400);
    expect(
      (await app.request(`/api/relay/stories/${storyId}?page=-1`)).status,
    ).toBe(400);
    await repo.relay.atomic((s) =>
      adminRelay(
        s,
        { action: 'archive', storyId, version: s.stories[0]!.version },
        Date.now(),
      ),
    );
    expect((await app.request(`/api/relay/stories/${storyId}`)).status).toBe(
      404,
    );
    expect(
      (
        await app.request(`/api/relay/stories/${storyId}`, {
          headers: { Cookie: cookie },
        })
      ).status,
    ).toBe(200);
  });
});
