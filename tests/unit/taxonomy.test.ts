import { describe, expect, it } from 'vitest';
import {
  contentTopics,
  adminTagSchema,
  contributionSchema,
  discoverSchema,
  normalizeTerm,
  profileSchema,
  resolveTopics,
  suggestTopics,
  termMatch,
  termSearchScore,
} from '../../packages/contracts/src';
import { GardenService, matches } from '../../packages/domain/src';
import { MemoryRepository } from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';

describe('curated topics and shared wording', () => {
  it('normalizes presentation differences and recognizes multilingual phrases', () => {
    expect(normalizeTerm('custom: ＣＡＴＳ！ ')).toBe('cats');
    for (const word of [
      '好累啊',
      '今天很疲惫',
      'I feel tired',
      '疲れた',
      '피곤해요',
    ])
      expect(resolveTopics('mood', `custom:${word}`)).toEqual(['tired']);
    for (const word of ['猫咪', 'ＣＡＴＳ', '猫ちゃん', '고양이'])
      expect(resolveTopics('category', `custom:${word}`)).toEqual(['animals']);
    expect(resolveTopics('category', 'custom:晚霞')).toEqual(['sky']);
    expect(resolveTopics('condition', 'custom:周一')).toEqual(['monday']);
  });
  it('does not guess ambiguous phrases, match substrings in Latin words or erase negations', () => {
    expect(suggestTopics('category', '天空和美食')).toEqual(['food', 'sky']);
    expect(resolveTopics('category', 'custom:天空和美食')).toEqual([]);
    expect(resolveTopics('category', 'custom:vacation')).toEqual([]);
    for (const word of ['今天不累', 'not tired', '不想看动物'])
      expect(
        resolveTopics(
          word.includes('动物') ? 'category' : 'mood',
          `custom:${word}`,
        ),
      ).toEqual([]);
    expect(termMatch('mood', ['tired'], 'custom:不累')).toBe(0);
    expect(resolveTopics('mood', 'custom:猫咪')).toEqual([]);
  });
  it('searches aliases and tolerates one typo without auto-classifying unrelated words', () => {
    expect(
      termSearchScore('category', 'animals', '小动物', '猫咪'),
    ).toBeGreaterThan(0);
    expect(
      termSearchScore('mood', 'tired', '有点累', 'tiredd'),
    ).toBeGreaterThan(0);
    expect(termSearchScore('category', 'food', '好吃的', '天空')).toBe(0);
    expect(
      termMatch('category', ['custom:慢慢等风'], 'custom:慢慢等风啊'),
    ).toBeGreaterThan(0);
    expect(termMatch('category', ['custom:森'], 'custom:木')).toBe(0);
  });
  it('keeps private associations separate from the global vocabulary and supports opting out', () => {
    const links = [
      { scope: 'mood' as const, term: '电量见底', target: 'tired' },
    ];
    expect(resolveTopics('mood', 'custom:电量见底', links)).toEqual(['tired']);
    expect(resolveTopics('mood', 'custom:电量见底')).toEqual([]);
    expect(
      resolveTopics('mood', 'custom:有点累', [
        { scope: 'mood', term: '有点累', target: null },
      ]),
    ).toEqual([]);
    expect(
      profileSchema.safeParse({
        terms: { mood: ['电量见底'] },
        termLinks: links,
      }).success,
    ).toBe(true);
    expect(
      profileSchema.safeParse({
        terms: { mood: ['电量见底'] },
        termLinks: [{ ...links[0], target: 'animals' }],
      }).success,
    ).toBe(false);
    expect(profileSchema.safeParse({ termLinks: links }).success).toBe(false);
  });
  it('matches old and new custom posts to canonical choices while enforcing all original constraints', async () => {
    const repo = new MemoryRepository();
    const service = new GardenService(repo);
    const id = crypto.randomUUID();
    const profile = profileSchema.parse({
      terms: { mood: ['电量见底'] },
      termLinks: [{ scope: 'mood', term: '电量见底', target: 'tired' }],
    });
    await repo.saveSession({
      id,
      tokenHash: 'test',
      createdAt: 1,
      expiresAt: 1,
      profile,
    });
    await repo.tags.create(
      adminTagSchema.parse({
        scope: 'mood',
        label: '电量见底',
        target: 'tired',
      }),
    );
    const { id: postId } = await service.submit(
      contributionSchema.parse({
        kind: 'borrow',
        locale: 'zh',
        title: '坐在窗边',
        body: '看一小会儿窗外的天空。',
        moods: ['custom:电量见底'],
      }),
      id,
    );
    const post = (await repo.content(postId))!;
    expect(post.moods).toEqual(['custom:电量见底']);
    expect(post.topics?.mood).toEqual(['tired']);
    expect(
      (
        await service.discover(
          discoverSchema.parse({ kind: 'borrow', locale: 'zh' }),
        )
      )?.id,
    ).toBe(postId);
    await repo.moderate(postId, 'content', 'published');
    const query = discoverSchema.parse({ kind: 'borrow', locale: 'zh' });
    expect((await service.discover(query))?.id).toBe(postId);
    expect(await service.discover({ ...query, minutes: 3 })).toBeNull();
    expect((await service.discover({ ...query, locale: 'en' }))?.id).toBe(
      postId,
    );
    expect(
      (await service.discover({ ...query, mood: 'custom:今天很疲惫' }))?.id,
    ).toBe(postId);
    expect(
      contentTopics({
        moods: ['custom:好累啊'],
        category: 'custom:猫咪',
        condition: 'any',
      }),
    ).toEqual({ mood: ['tired'], category: ['animals'], condition: ['any'] });
    expect(
      matches(
        {
          ...seedContent[0]!,
          moods: ['custom:今天很疲惫'],
          minutes: 3,
          cost: 0,
          outdoors: false,
        },
        query,
        Date.now(),
      ),
    ).toBe(true);
  });
  it('applies timed-letter restrictions to aliases too and ranks specific letters ahead of general ones', async () => {
    const base = {
      ...seedContent[0]!,
      kind: 'letter' as const,
      condition: 'custom:深夜',
    };
    const query = discoverSchema.parse({
      kind: 'letter',
      locale: 'zh',
      condition: 'custom:深夜',
      localHour: 12,
    });
    expect(matches(base, query, Date.now())).toBe(false);
    expect(matches(base, { ...query, localHour: 23 }, Date.now())).toBe(true);
    const repo = new MemoryRepository();
    repo.state.content = [
      { ...base, condition: 'any' },
      { ...base, id: crypto.randomUUID(), condition: 'birthday' },
    ];
    expect(
      (
        await new GardenService(repo).discover({
          ...query,
          condition: 'birthday',
        })
      )?.condition,
    ).toBe('birthday');
  });
});
