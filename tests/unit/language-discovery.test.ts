import { describe, expect, it } from 'vitest';
import {
  contentLocaleSchema,
  contributionSchema,
  discoverSchema,
  type ContentLocale,
  type ContentRecord,
} from '../../packages/contracts/src';
import { siteConfigSchema } from '../../packages/contracts/src/admin';
import { MemoryRepository } from '../../packages/database/src/memory';
import { GardenService } from '../../packages/domain/src';

const now = 1000;
const query = discoverSchema.parse({ kind: 'found', locale: 'zh' });
function post(locale: ContentLocale): ContentRecord {
  const {
    website: _trap,
    delayDays: _delay,
    ...fields
  } = contributionSchema.parse({
    kind: 'found',
    locale,
    title: '路边的小花',
    body: '路边有一朵刚刚开的小花。',
  });
  return {
    ...fields,
    id: crypto.randomUUID(),
    ownerId: null,
    status: 'published',
    seed: false,
    createdAt: now,
    availableAt: now,
  };
}
function setup(percent = 80) {
  const repo = new MemoryRepository();
  repo.state.content = contentLocaleSchema.options.map(post);
  repo.state.siteControls = {
    version: 0,
    config: siteConfigSchema.parse({ sameLanguagePercent: percent }),
  };
  return repo;
}
function draw(repo: MemoryRepository, rolls: number[], options = query) {
  return new GardenService(
    repo,
    () => now,
    () => rolls.shift() ?? 0,
  ).discover(options);
}

describe('language probabilities in discovery', () => {
  it('keeps interface locales at four and accepts five stored content locales', () => {
    expect(
      contributionSchema.safeParse({
        kind: 'found',
        locale: 'other',
        title: 'Test',
        body: 'Some text here',
      }).success,
    ).toBe(true);
    expect(
      discoverSchema.safeParse({ kind: 'found', locale: 'other' }).success,
    ).toBe(false);
    expect(siteConfigSchema.parse({}).sameLanguagePercent).toBe(80);
  });
  it('uses the configured share regardless of foreign post counts and reaches every other language', async () => {
    const repo = setup(80);
    repo.state.content.push(...Array.from({ length: 50 }, () => post('en')));
    let preferred = 0;
    // Deterministic draws test the exact threshold without a flaky statistical test.
    for (let i = 0; i < 100; i++) {
      if ((await draw(repo, [(i + 0.5) / 100, 0, 0]))?.locale === 'zh')
        preferred++;
    }
    expect(preferred).toBe(80);
    for (const [index, locale] of ['en', 'ja', 'ko', 'other'].entries()) {
      expect((await draw(repo, [0.9, (index + 0.5) / 4, 0]))?.locale).toBe(
        locale,
      );
    }
  });
  it('applies a saved setting immediately, supports endpoints, and falls back when a group is empty', async () => {
    const repo = setup(100);
    expect((await draw(repo, [0.99, 0]))?.locale).toBe('zh');
    await repo.admin.setControls(
      { id: 'owner', username: 'owner', role: 'owner' },
      0,
      siteConfigSchema.parse({ sameLanguagePercent: 0 }),
      '',
    );
    expect((await draw(repo, [0, 0, 0]))?.locale).toBe('en');
    repo.state.content = [post('zh')];
    expect((await draw(repo, [0]))?.locale).toBe('zh');
    repo.state.siteControls!.config.sameLanguagePercent = 100;
    repo.state.content = [post('other')];
    for (const locale of ['zh', 'en', 'ja', 'ko'] as const) {
      expect((await draw(repo, [0], { ...query, locale }))?.locale).toBe(
        'other',
      );
    }
    repo.state.content = [];
    expect(await draw(repo, [0])).toBeNull();
  });
  it('still respects moderation, timing, topic and budget filters in other languages', async () => {
    const repo = setup(0);
    repo.state.content = [
      { ...post('en'), status: 'pending' },
      { ...post('ja'), status: 'deleted' },
      { ...post('ko'), availableAt: now + 1 },
    ];
    expect(await draw(repo, [0])).toBeNull();
    repo.state.content = [{ ...post('other'), category: 'food' }];
    expect(await draw(repo, [0], { ...query, category: 'animals' })).toBeNull();
    repo.state.content = [
      {
        ...post('other'),
        kind: 'borrow',
        outdoors: true,
        minutes: 30,
        cost: 10,
      },
    ];
    const borrowQuery = discoverSchema.parse({ kind: 'borrow', locale: 'zh' });
    expect(await draw(repo, [0], borrowQuery)).toBeNull();
    expect(
      (
        await draw(repo, [0], {
          ...borrowQuery,
          outdoors: 'yes',
          minutes: 30,
          cost: 10,
        })
      )?.locale,
    ).toBe('other');
  });
  it('avoids the previous item within a language and ranks exact matches within each language', async () => {
    const repo = setup(100);
    const first = post('zh'),
      second = post('zh');
    repo.state.content = [first, second];
    expect(
      (await draw(repo, [0, 0], { ...query, exclude: first.id }))?.id,
    ).toBe(second.id);
    repo.state.content = [
      { ...post('zh'), kind: 'letter', condition: 'any' },
      { ...post('zh'), kind: 'letter', condition: 'birthday' },
      { ...post('other'), kind: 'letter', condition: 'any' },
    ];
    const letterQuery = discoverSchema.parse({
      kind: 'letter',
      locale: 'zh',
      condition: 'birthday',
    });
    expect((await draw(repo, [0, 0], letterQuery))?.condition).toBe('birthday');
    repo.state.siteControls!.config.sameLanguagePercent = 0;
    expect((await draw(repo, [0, 0, 0], letterQuery))?.locale).toBe('other');
  });
});
