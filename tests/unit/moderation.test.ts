import { describe, expect, it } from 'vitest';
import {
  reviewFlags,
  assessText,
  assessContribution,
} from '../../packages/domain/src/moderation';
import {
  contributionSchema,
  profileSchema,
} from '../../packages/contracts/src';
import { MemoryRepository } from '../../packages/database/src/memory';
import { GardenService, publicOrigin } from '../../packages/domain/src';
import { createApp } from '../../apps/api/src/app';
import { parseEnv } from '../../packages/config/src/env';
import { seedContent } from '../../packages/database/src/seed';
// Fixtures contain code points, never a plaintext copy of the production dictionary.
const topic = String.fromCodePoint(0x4e60, 0x8fd1, 0x5e73);
const traditional = String.fromCodePoint(0x7fd2, 0x8fd1, 0x5e73);
const alias = String.fromCodePoint(0x5e86, 0x4e30, 0x5e1d);
const digits = String.fromCharCode(56, 57, 54, 52);
describe('automatic moderation', () => {
  it('catches priority aliases, traditional characters, separators, zero-width and compatibility forms', () => {
    for (const value of [
      topic,
      traditional,
      alias,
      topic.split('').join(' · '),
      topic.split('').join('\u200b'),
      digits,
      digits.split('').join('-'),
      String.fromCharCode(0xff18, 0xff19, 0xff16, 0xff14),
    ])
      expect(reviewFlags(value).length).toBeGreaterThan(0);
    const pinyin = String.fromCodePoint(
      120,
      237,
      32,
      106,
      236,
      110,
      32,
      112,
      237,
      110,
      103,
    );
    expect(reviewFlags(pinyin).length).toBeGreaterThan(0);
  });
  it('automatically approves ordinary multilingual writing without mistaking substrings or common words for sensitive terms', () => {
    for (const value of [
      '今天太阳很好，拍了一张小花的照片。',
      'I found a beautiful little flower beside the classroom.',
      '今日は小さな花の写真を撮りました。',
      '오늘 작은 꽃을 보았어요.',
    ])
      expect(assessText(value).status).toBe('published');
    expect(assessText('看看 https://example.test 这个网站').status).toBe(
      'pending',
    );
    expect(assessText('hello@example.test').status).toBe('pending');
    expect(assessText('a'.repeat(15)).status).toBe('pending');
    expect(
      assessContribution({
        ...contributionSchema.parse({
          kind: 'found',
          locale: 'zh',
          title: '路边的小花',
          body: '今天发现了一朵很好看的花。',
        }),
        category: `custom:${topic}`,
      }).status,
    ).toBe('pending');
  });
  it('publishes clean posts/receipts but withholds flagged receipts and scheduled letters', async () => {
    const repo = new MemoryRepository(),
      service = new GardenService(repo);
    repo.state.content = structuredClone(seedContent);
    const input = contributionSchema.parse({
      kind: 'found',
      locale: 'zh',
      title: '路边的小花',
      body: '今天发现了一朵很好看的花。',
    });
    expect((await service.submit(input, crypto.randomUUID())).status).toBe(
      'published',
    );
    expect(
      (
        await service.submit(
          { ...input, body: topic + '需要确认的文字。' },
          crypto.randomUUID(),
        )
      ).status,
    ).toBe('pending');
    const letter = await service.submit(
      { ...input, kind: 'letter', delayDays: 90 },
      crypto.randomUUID(),
    );
    expect(letter.status).toBe('published');
    await expect(service.available(letter.id, true)).rejects.toThrow(
      'NOT_FOUND',
    );
    const person = crypto.randomUUID(),
      post = seedContent.find((row) => row.kind === 'borrow')!;
    await service.feedback(post.id, person, { action: 'borrow', receipt: '' });
    await service.feedback(post.id, person, {
      action: 'complete',
      receipt: '今天确实轻松了一点。',
    });
    const publishedReceipts = (await repo.stats(post.id)).receipts;
    expect(publishedReceipts).toHaveLength(1);
    expect(publishedReceipts[0]!.body).toBe('今天确实轻松了一点。');
    await service.feedback(post.id, person, {
      action: 'complete',
      receipt: topic,
    });
    expect((await repo.stats(post.id)).receipts).toEqual(publishedReceipts);
    expect(
      (
        await repo.admin.items({
          page: 1,
          limit: 20,
          target: 'receipt',
          status: 'pending',
          q: '',
          risk: 'flagged',
          reported: 'all',
          sort: 'newest',
        })
      ).total,
    ).toBe(1);
  });
  it('checks imports, custom terms and displayed origins on the server', async () => {
    const repo = new MemoryRepository();
    const origin = 'https://moderation.test';
    const app = createApp({
      repo,
      config: parseEnv({
        APP_ORIGIN: origin,
        SESSION_SECRET: 'test-only-moderation-secret-32-characters',
      }),
    });
    const response = await app.request('/api/session');
    const cookie = response.headers.get('set-cookie')!.split(';')[0]!,
      csrf = (await response.json()).csrf;
    const send = (path: string, data: unknown, method = 'POST') =>
      app.request(path, {
        method,
        headers: {
          Origin: origin,
          Cookie: cookie,
          'X-CSRF-Token': csrf,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
    expect(
      (await send('/api/pocket/terms', { scope: 'mood', value: topic })).status,
    ).toBe(200);
    const proposed = repo.state.tags!.find((row) => row.label === topic)!;
    expect(proposed.status).toBe('pending');
    expect(proposed.reviewFlags.length).toBeGreaterThan(0);
    expect(
      (await repo.tags.published()).some((row) => row.value === proposed.value),
    ).toBe(false);
    const profile = profileSchema.parse({
      origin: { mode: 'custom', label: topic },
    });
    expect((await send('/api/pocket/profile', profile, 'PUT')).status).toBe(
      400,
    );
    expect(publicOrigin(profile, {})).toBeUndefined();
    const clean = contributionSchema.parse({
      kind: 'found',
      locale: 'zh',
      title: '路边的小花',
      body: '今天发现了一朵很好看的花。',
    });
    const imported = await send('/api/pocket/import', {
      profile: profileSchema.parse({}),
      contributions: [clean, { ...clean, title: topic + '需要确认' }],
    });
    expect(imported.status).toBe(200);
    expect(repo.state.content.map((c) => c.status).sort()).toEqual([
      'pending',
      'published',
    ]);
  });
});
