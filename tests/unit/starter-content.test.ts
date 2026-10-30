import { describe, expect, it } from 'vitest';
import {
  contributionSchema,
  contentTopics,
  discoverSchema,
} from '../../packages/contracts/src';
import { seedContent } from '../../packages/database/src/seed';
import { seedTags } from '../../packages/database/src/tag-seeds';
import { matches, matchScore } from '../../packages/domain/src';
import { tagLinks } from '../../packages/domain/src/tags';
import { readFileSync } from 'node:fs';

describe('four-language starter replacement', () => {
  it('preserves all 960 entries within the supported text limits', () => {
    expect(seedContent).toHaveLength(960);
    expect(new Set(seedContent.map((row) => row.id)).size).toBe(960);
    const invalid = [];
    for (const row of seedContent) {
      const {
        id,
        ownerId,
        status,
        seed,
        seedBatch,
        createdAt,
        availableAt,
        categoryTags,
        conditionTags,
        ...input
      } = row;
      if (!contributionSchema.safeParse(input).success)
        invalid.push({ id, locale: row.locale, title: row.title });
    }
    expect(invalid).toEqual([]);
    for (const locale of ['zh', 'en', 'ja', 'ko'])
      for (const kind of ['borrow', 'found', 'patch', 'letter'])
        expect(
          seedContent.filter(
            (row) => row.kind === kind && row.locale === locale,
          ),
        ).toHaveLength(60);
  });
  it('keeps every supplied tag in all four languages', () => {
    for (const locale of ['zh', 'en', 'ja', 'ko']) {
      const text = readFileSync(
        `content/initial-20261030/${locale}/tags.md`,
        'utf8',
      );
      const labels = [...text.matchAll(/^- (.+)$/gm)].map((match) =>
        match[1]!.trim(),
      );
      expect(labels).toHaveLength(76);
      for (const label of labels)
        expect(
          seedTags().some((tag) =>
            Object.values(tag.translations).includes(label),
          ),
        ).toBe(true);
    }
  });
  it('matches secondary category tags and keeps default discovery usable', () => {
    const links = tagLinks(seedTags());
    const row = seedContent.find(
      (row) =>
        row.kind === 'found' &&
        row.locale === 'zh' &&
        row.categoryTags!.length > 1,
    )!;
    expect(
      matchScore(
        { ...row, topics: contentTopics(row, links) },
        discoverSchema.parse({
          kind: 'found',
          locale: 'zh',
          category: row.categoryTags![1],
        }),
        Date.now(),
        links,
      ),
    ).toBe(90);
    const query = discoverSchema.parse({
      kind: 'borrow',
      locale: 'zh',
      mood: 'custom:闲着没事',
    });
    expect(
      seedContent.some((row) =>
        matches(
          { ...row, topics: contentTopics(row, links) },
          query,
          Date.now(),
        ),
      ),
    ).toBe(true);
  });
});
