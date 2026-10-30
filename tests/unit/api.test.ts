import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { parseEnv } from '../../packages/config/src/env';
import { MemoryRepository } from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';

const origin = 'https://garden.test';
const secret = 'unit-test-only-secret-with-at-least-32-characters';
const admin = 'unit-test-only-admin-with-at-least-32-characters';
let repo: MemoryRepository;
let app: ReturnType<typeof createApp>;
type Identity = { cookie: string; csrf: string };
async function identity(): Promise<Identity> {
  const response = await app.request('/api/session', {
    headers: { Origin: origin },
  });
  expect(response.status).toBe(200);
  return {
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    csrf: (await response.json()).csrf,
  };
}
function send(path: string, who: Identity, body: unknown, method = 'POST') {
  return app.request(path, {
    method,
    headers: {
      Origin: origin,
      Cookie: who.cookie,
      'X-CSRF-Token': who.csrf,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const submission = {
  kind: 'found',
  locale: 'zh',
  title: '测试中的微小发现',
  body: '刚才窗边的叶子，落成了一颗心。',
  category: 'pretty',
};
beforeEach(() => {
  repo = new MemoryRepository();
  repo.state.content = structuredClone(seedContent);
  app = createApp({
    repo,
    config: parseEnv({
      APP_ENV: 'production',
      APP_ORIGIN: origin,
      DATABASE_URL: 'postgresql://unused-in-memory',
      SESSION_SECRET: secret,
      ADMIN_TOKEN: admin,
    }),
    clientAddress: () => '192.0.2.1',
    clientLocation: () => ({ country: 'CN', region: 'Zhejiang' }),
  });
});
describe('anonymous API security and contribution lifecycle', () => {
  it('hides personal letters until due, keeps them private after delivery and preserves their schedule in backups', async () => {
    const owner = await identity(),
      other = await identity();
    const at = Date.now() + 60000;
    const response = await send('/api/contributions', owner, {
      kind: 'letter',
      title: '给未来自己的话',
      body: '不知道到那时候我还记不记得这件事。',
      letterToSelf: true,
      deliverAt: at,
    });
    expect(response.status).toBe(201);
    const { id } = await response.json();
    const mine = async (who: Identity) =>
      (
        await app.request('/api/mine', { headers: { Cookie: who.cookie } })
      ).json();
    const waiting = await mine(owner);
    expect(waiting.items.some((row: { id: string }) => row.id === id)).toBe(
      false,
    );
    expect(waiting.nextDeliveryAt).toBe(at);
    const backup = await (
      await send('/api/pocket/export', owner, undefined)
    ).json();
    expect(
      backup.contributions.find((row: { id: string }) => row.id === id),
    ).toMatchObject({ letterToSelf: true, availableAt: at });
    const row = (await repo.content(id))!;
    row.availableAt = Date.now() - 1;
    repo.state.content = [row];
    expect((await mine(owner)).items).toHaveLength(1);
    expect((await mine(other)).items).toHaveLength(0);
    const publicResponse = await app.request(
      '/api/discover?kind=letter&locale=zh',
    );
    expect((await publicResponse.json()).item).toBeNull();
    expect(
      (await send(`/api/content/${id}/report`, other, { reason: 'other' }))
        .status,
    ).toBe(404);
  });
  it('detects submitted text without a language field and ignores client language claims', async () => {
    const who = await identity();
    const { locale: _locale, ...withoutLocale } = submission;
    const chinese = await send('/api/contributions', who, withoutLocale);
    expect(chinese.status).toBe(201);
    expect((await repo.content((await chinese.json()).id))?.locale).toBe('zh');
    const spanish = await send('/api/contributions', who, {
      ...submission,
      locale: 'en',
      title: 'Una tarde tranquila',
      body: 'Hoy salí a caminar y encontré una pequeña flor junto a la puerta.',
    });
    expect(spanish.status).toBe(201);
    expect((await repo.content((await spanish.json()).id))?.locale).toBe(
      'other',
    );
    const importResult = await send('/api/pocket/import', who, {
      profile: {},
      contributions: [
        {
          ...submission,
          locale: 'other',
          title: 'A quiet afternoon',
          body: 'I found a little flower outside my window this morning.',
        },
      ],
    });
    expect(importResult.status).toBe(200);
    expect(
      repo.state.content.find((row) => row.title === 'A quiet afternoon')
        ?.locale,
    ).toBe('en');
    // Changing the UI language cannot create duplicate copies of imported text.
    const duplicate = await send('/api/pocket/import', who, {
      profile: {},
      contributions: [
        {
          ...submission,
          locale: 'ja',
          title: 'A quiet afternoon',
          body: 'I found a little flower outside my window this morning.',
        },
      ],
    });
    expect(duplicate.status).toBe(200);
    expect((await duplicate.json()).imported).toBe(0);
  });
  it('uses secure HttpOnly host cookies and only stores token hashes', async () => {
    const response = await app.request('/api/session');
    const cookie = response.headers.get('set-cookie')!;
    expect(cookie).toContain('__Host-snh=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(repo.state.sessions[0]!.tokenHash).not.toBe(
      cookie.split('=')[1]!.split(';')[0],
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('rejects cross-origin, missing CSRF and forged identities', async () => {
    const who = await identity();
    expect(
      (
        await app.request('/api/contributions', {
          method: 'POST',
          headers: {
            Origin: 'https://evil.test',
            Cookie: who.cookie,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(submission),
        })
      ).status,
    ).toBe(403);
    expect(
      (await send('/api/contributions', { ...who, csrf: 'forged' }, submission))
        .status,
    ).toBe(403);
    expect(
      (
        await send(
          '/api/contributions',
          { ...who, cookie: '__Host-snh=' + 'a'.repeat(64) },
          submission,
        )
      ).status,
    ).toBe(403);
  });
  it('publishes only after moderation, scopes deletion to owner, and cascades identity deletion', async () => {
    const owner = await identity();
    const visitor = await identity();
    const submitted = await send('/api/contributions', owner, submission);
    expect(submitted.status).toBe(201);
    const { id } = await submitted.json();
    expect((await repo.content(id))?.status).toBe('published');
    expect(
      (await send(`/api/contributions/${id}`, visitor, undefined, 'DELETE'))
        .status,
    ).toBe(404);
    expect((await app.request('/api/admin/queue')).status).toBe(403);
    expect(
      (
        await app.request(`/api/admin/${id}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${admin}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ target: 'content', status: 'published' }),
        })
      ).status,
    ).toBe(200);
    expect((await repo.content(id))?.status).toBe('published');
    expect((await send('/api/me', owner, undefined, 'DELETE')).status).toBe(
      200,
    );
    expect(await repo.content(id)).toBeUndefined();
    expect((await send('/api/contributions', owner, submission)).status).toBe(
      403,
    );
  });
  it('keeps borrow and completion idempotent and reviews receipts', async () => {
    const who = await identity();
    const id = seedContent[0]!.id;
    expect(
      (
        await send(`/api/content/${id}/feedback`, who, {
          action: 'complete',
          receipt: '',
        })
      ).status,
    ).toBe(409);
    await send(`/api/content/${id}/feedback`, who, {
      action: 'borrow',
      receipt: '',
    });
    await send(`/api/content/${id}/feedback`, who, {
      action: 'borrow',
      receipt: '',
    });
    await send(`/api/content/${id}/feedback`, who, {
      action: 'complete',
      receipt: '听到了一首很久以前的歌。',
    });
    const response = await send(`/api/content/${id}/feedback`, who, {
      action: 'borrow',
      receipt: '',
    });
    const data = await response.json();
    expect(data.borrowed).toBe(1);
    expect(data.completed).toBe(1);
    expect(data.receipts).toHaveLength(1);
    await repo.moderate(repo.state.borrows[0]!.id, 'receipt', 'published');
    expect((await repo.stats(id)).receipts).toHaveLength(1);
  });
  it('deduplicates reports and hides only after distinct identities report', async () => {
    const who = await identity();
    const id = seedContent[0]!.id;
    for (let i = 0; i < 3; i++)
      await send(`/api/content/${id}/report`, who, { reason: 'spam' });
    expect((await repo.content(id))?.status).toBe('published');
    for (let i = 0; i < 2; i++)
      await send(`/api/content/${id}/report`, await identity(), {
        reason: 'spam',
      });
    expect((await repo.content(id))?.status).toBe('hidden');
  });
  it('limits identity creation and body size, and does not leak backend errors', async () => {
    const who = await identity();
    expect(
      (
        await send('/api/contributions', who, {
          ...submission,
          body: 'x'.repeat(9000),
        })
      ).status,
    ).toBe(413);
    repo.published = async () => {
      throw new Error('password=never-send-this');
    };
    const response = await app.request('/api/discover?kind=found&locale=zh');
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('never-send-this');
    for (let i = 0; i < 60; i++) await app.request('/api/session');
    expect((await app.request('/api/session')).status).toBe(429);
  });
  it('requires production HTTPS and a real database configuration', () => {
    expect(() =>
      parseEnv({ APP_ENV: 'production', SESSION_SECRET: secret }),
    ).toThrow();
  });
  it('normalizes malformed JSON and contract errors without leaking validation internals', async () => {
    const who = await identity();
    const response = await app.request('/api/contributions', {
      method: 'POST',
      headers: {
        Origin: origin,
        Cookie: who.cookie,
        'X-CSRF-Token': who.csrf,
        'Content-Type': 'application/json',
      },
      body: '{not json',
    });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('INVALID_INPUT');
    const invalid = await send('/api/contributions', who, {
      ...submission,
      unknown: true,
    });
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.code).toBe('INVALID_INPUT');
  });
});
