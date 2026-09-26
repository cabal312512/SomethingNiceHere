import { beforeEach, expect, it } from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { parseEnv } from '../../packages/config/src/env';
import { MemoryRepository } from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';
import {
  contributionSchema,
  profileSchema,
} from '../../packages/contracts/src';
const origin = 'https://garden.test';
let repo: MemoryRepository;
let app: ReturnType<typeof createApp>;
type Identity = { cookie: string; csrf: string };
async function identify(cookie = ''): Promise<Identity> {
  const response = await app.request('/api/session', {
    headers: { Cookie: cookie },
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('set-cookie')).toContain('Max-Age=31536000');
  return {
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    csrf: (await response.json()).csrf,
  };
}
function request(
  path: string,
  who: Identity,
  body: unknown = {},
  method = 'POST',
) {
  return app.request(path, {
    method,
    headers: {
      Origin: origin,
      Cookie: who.cookie,
      'X-CSRF-Token': who.csrf,
      'Content-Type': 'application/json',
    },
    body:
      method === 'GET' || method === 'DELETE'
        ? undefined
        : JSON.stringify(body),
  });
}
const draft = contributionSchema.parse({
  kind: 'found',
  locale: 'ko',
  title: '창가의 작은 무지개',
  body: '햇빛이 물컵을 지나 벽에 작은 무지개를 만들었어요.',
  category: 'custom:나의 하루',
});
it('can save a full multilingual term collection without exceeding the small-post body limit', async () => {
  const who = await identify();
  const terms = Array.from({ length: 24 }, (_, i) => '安静小花星星月亮晚风云朵树影午后温柔散步时光'.slice(0,22) + i);
  const profile = profileSchema.parse({
    terms: { mood: terms, category: terms, condition: terms },
    termLinks: (['mood', 'category', 'condition'] as const).flatMap((scope) =>
      terms.map((term) => ({ scope, term, target: null })),
    ),
  });
  expect(
    new TextEncoder().encode(JSON.stringify(profile)).length,
  ).toBeGreaterThan(8192);
  expect(
    (await request('/api/pocket/profile', who, profile, 'PUT')).status,
  ).toBe(200);
  expect(
    (await (await request('/api/pocket/profile', who, {}, 'GET')).json())
      .profile.termLinks,
  ).toHaveLength(72);
  expect(
    (
      await request(
        '/api/pocket/profile',
        who,
        { extra: 'x'.repeat(25000) },
        'PUT',
      )
    ).status,
  ).toBe(413);
});
it('deduplicates custom wording, validates private links and applies them to discovery and approved posts', async () => {
  const who = await identify();
  const other = await identify();
  for (const value of ['电量见底', '电量见底！']) {
    const response = await request('/api/pocket/terms', who, {
      scope: 'mood',
      value,
      target: 'tired',
    });
    expect(response.status).toBe(200);
    expect((await response.json()).profile.terms.mood).toEqual(['电量见底']);
  }
  const linked = await request(
    '/api/discover?kind=borrow&locale=zh&mood=custom%3A%E7%94%B5%E9%87%8F%E8%A7%81%E5%BA%95',
    who,
    {},
    'GET',
  );
  expect((await linked.json()).item).not.toBeNull();
  const unlinked = await request(
    '/api/discover?kind=borrow&locale=zh&mood=custom%3A%E7%94%B5%E9%87%8F%E8%A7%81%E5%BA%95',
    other,
    {},
    'GET',
  );
  expect((await unlinked.json()).item).toBeNull();
  expect(
    (
      await request('/api/pocket/terms', who, {
        scope: 'mood',
        value: '电量见底',
        target: 'animals',
      })
    ).status,
  ).toBe(400);
  const post = await request(
    '/api/contributions',
    who,
    contributionSchema.parse({
      kind: 'borrow',
      locale: 'zh',
      title: '靠着窗坐一会',
      body: '看看路上的行人，停留一小会儿。',
      moods: ['custom:电量见底'],
    }),
  );
  const { id } = await post.json();
  await repo.moderate(id, 'content', 'published');
  expect((await repo.content(id))?.topics?.mood).toEqual(['tired']);
  await request('/api/pocket/terms', who, {
    scope: 'mood',
    value: '电量见底',
    target: 'blue',
  });
  expect((await repo.content(id))?.topics?.mood).toEqual(['blue']);
  expect((await repo.content(id))?.moods).toEqual(['custom:电量见底']);
  const backup = await (await request('/api/pocket/export', who)).json();
  expect(backup.profile.termLinks[0].target).toBe('blue');
});
beforeEach(() => {
  repo = new MemoryRepository();
  repo.state.content = structuredClone(seedContent);
  app = createApp({
    repo,
    config: parseEnv({
      APP_ENV: 'production',
      APP_ORIGIN: origin,
      DATABASE_URL: 'postgresql://unused',
      SESSION_SECRET: 'test-only-32-character-secret-for-pocket',
    }),
    clientAddress: () => '192.0.2.20',
    clientLocation: () => ({ country: 'KR', region: 'Seoul' }),
  });
});
it('keeps expired legacy identities and posts, and renews the browser cookie', async () => {
  const who = await identify();
  await request('/api/contributions', who, draft);
  repo.state.sessions[0]!.expiresAt = 1;
  await identify();
  const renewed = await identify(who.cookie);
  expect(renewed.cookie).toBe(who.cookie);
  const mine = await request('/api/mine', who, {}, 'GET');
  expect((await mine.json()).items).toHaveLength(1);
});
it('recovers the same identity in another browser without replaying posts or sharing raw browser tokens', async () => {
  const first = await identify();
  await request('/api/contributions', first, draft);
  const exported = await request('/api/pocket/export', first);
  const backup = await exported.json();
  expect(backup.recoveryKey).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(backup)).not.toContain(first.cookie.split('=')[1]);
  expect(backup.contributions[0]).not.toHaveProperty('ownerId');
  const second = await identify();
  const restore = await request('/api/pocket/restore', second, {
    recoveryKey: backup.recoveryKey,
  });
  expect(restore.status).toBe(200);
  const recovered = await identify(
    restore.headers.get('set-cookie')!.split(';')[0]!,
  );
  const mine = await request('/api/mine', recovered, {}, 'GET');
  expect((await mine.json()).items[0].id).toBe(backup.contributions[0].id);
  expect(
    (await (await request('/api/mine', first, {}, 'GET')).json()).items,
  ).toHaveLength(1);
  expect(await repo.session(backup.recoveryKey)).toBeUndefined();
  await request('/api/pocket/recovery', recovered, {}, 'DELETE');
  expect(
    (
      await request('/api/pocket/restore', second, {
        recoveryKey: backup.recoveryKey,
      })
    ).status,
  ).toBe(404);
});
it('requires CSRF and a real recovery key, never an asserted owner ID', async () => {
  const who = await identify();
  expect(
    (await request('/api/pocket/restore', who, { recoveryKey: 'a'.repeat(64) }))
      .status,
  ).toBe(404);
  expect(
    (await request('/api/pocket/export', { ...who, csrf: 'fake' })).status,
  ).toBe(403);
  expect(
    (
      await request('/api/pocket/import', who, {
        profile: profileSchema.parse({}),
        contributions: [
          { ...draft, status: 'published', ownerId: crypto.randomUUID() },
        ],
      })
    ).status,
  ).toBe(400);
});
it('automatically checks imported copies, deduplicates repeated imports and never restores deleted ownership', async () => {
  const who = await identify();
  const profile = profileSchema.parse({});
  expect(
    (
      await (
        await request('/api/pocket/import', who, {
          profile,
          contributions: [draft, draft],
        })
      ).json()
    ).imported,
  ).toBe(1);
  expect(
    (
      await (
        await request('/api/pocket/import', who, {
          profile,
          contributions: [draft],
        })
      ).json()
    ).imported,
  ).toBe(0);
  const row = repo.state.content.find((c) => !c.seed)!;
  expect(row.status).toBe('published');
  expect(row.reviewFlags).toEqual([]);
  const backup = await (await request('/api/pocket/export', who)).json();
  await request('/api/me', who, {}, 'DELETE');
  const other = await identify();
  expect(
    (
      await request('/api/pocket/restore', other, {
        recoveryKey: backup.recoveryKey,
      })
    ).status,
  ).toBe(404);
  expect(await repo.content(row.id)).toBeUndefined();
});
it('keeps custom vocabularies private and displays only the chosen coarse origin', async () => {
  const who = await identify();
  const term = await request('/api/pocket/terms', who, {
    scope: 'mood',
    value: '  阳台发呆  ',
  });
  expect(term.status).toBe(200);
  const profile = profileSchema.parse({
    origin: { mode: 'custom', label: '月球背面' },
  });
  await request('/api/pocket/profile', who, profile, 'PUT');
  const posted = await (await request('/api/contributions', who, draft)).json();
  await repo.moderate(posted.id, 'content', 'published');
  const publicQuery = new URLSearchParams({
    kind: 'found',
    locale: 'ko',
    category: 'custom:나의 하루',
  });
  const publicResult = await (
    await app.request(`/api/discover?${publicQuery}`)
  ).json();
  expect(publicResult.item.origin).toEqual({ label: '月球背面', custom: true });
  expect(publicResult.item).not.toHaveProperty('reviewFlags');
  expect(publicResult.item).not.toHaveProperty('ownerId');
  profile.origin.mode = 'hidden';
  await request('/api/pocket/profile', who, profile, 'PUT');
  const query = new URLSearchParams({
    kind: 'found',
    locale: 'ko',
    category: 'custom:나의 하루',
  });
  expect(
    (await (await app.request(`/api/discover?${query}`)).json()).item,
  ).not.toHaveProperty('origin');
});
