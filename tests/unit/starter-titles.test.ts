import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seedContent } from '../../packages/database/src/seed';
import { contributionSchema } from '../../packages/contracts/src';
import {
  reviseStarterTitles,
  starterTitleRevisions,
} from '../../packages/database/src/starter-titles';

describe('optional starter titles', () => {
  it('covers every missing source title and preserves all supplied titles', () => {
    const files = {
      borrow: 'activity_recommendations',
      patch: 'bug_and_patch',
      found: 'daily_shares',
      letter: 'future_messages',
    };
    const revisions = new Map(starterTitleRevisions.map((r) => [r.id, r]));
    let missing = 0;
    let supplied = 0;
    for (const locale of ['zh', 'en', 'ja', 'ko']) {
      for (const [kind, file] of Object.entries(files)) {
        const source = readFileSync(
          `content/initial-20261030/${locale}/${file}.md`,
          'utf8',
        );
        const headings = [
          ...source.matchAll(/^###\s+(\d+)(?:｜([^\r\n]+))?\s*$/gm),
        ];
        const rows = seedContent.filter(
          (r) => r.kind === kind && r.locale === locale,
        );
        expect(headings).toHaveLength(60);
        headings.forEach((heading, i) => {
          const row = rows[i]!;
          if (heading[2]) {
            expect(row.title).toBe(heading[2].trim());
            expect(revisions.has(row.id)).toBe(false);
            supplied++;
          } else {
            const revision = revisions.get(row.id)!;
            expect(revision).toBeDefined();
            expect(row.title).toBe(revision.title);
            expect(row.title).not.toBe(revision.previous);
            expect(row.title.length).toBeLessThanOrEqual(80);
            expect(row.title).not.toContain('…');
            expect(row.title).not.toBe(row.body);
            missing++;
          }
        });
      }
    }
    expect(missing).toBe(708);
    expect(supplied).toBe(252);
    expect(revisions.size).toBe(missing);
    expect(starterTitleRevisions.filter((r) => r.title === '')).toHaveLength(
      612,
    );
    expect(starterTitleRevisions.filter((r) => r.title !== '')).toHaveLength(
      96,
    );
    expect(
      seedContent.filter((r) => r.kind === 'borrow' && r.locale === 'zh')[34]
        ?.title,
    ).toBe('这三天吃了什么');
  });

  it('accepts an absent, blank or single-character title without relaxing body validation', () => {
    for (const kind of ['borrow', 'found', 'patch', 'letter'] as const) {
      const input = {
        kind,
        body: '今天出门忘带伞了。',
        bug: kind === 'patch' ? '忘带雨伞' : '',
      };
      expect(contributionSchema.parse(input).title).toBe('');
      expect(contributionSchema.parse({ ...input, title: '  ' }).title).toBe(
        '',
      );
      expect(contributionSchema.parse({ ...input, title: '雨' }).title).toBe(
        '雨',
      );
      expect(
        contributionSchema.safeParse({ ...input, title: 'a'.repeat(81) })
          .success,
      ).toBe(false);
      expect(contributionSchema.safeParse({ ...input, body: '' }).success).toBe(
        false,
      );
    }
  });

  it('changes only the matching generated title and version, once', () => {
    const revision = starterTitleRevisions[0]!;
    const original = seedContent.find((r) => r.id === revision.id)!;
    const row = {
      ...structuredClone(original),
      title: revision.previous,
      version: 7,
    };
    const before = structuredClone(row);
    reviseStarterTitles([row]);
    expect(row).toEqual({ ...before, title: revision.title, version: 8 });
    reviseStarterTitles([row]);
    expect(row.version).toBe(8);

    const edited = { ...before, title: 'An administrator wrote this' };
    const user = { ...before, seed: false };
    const removed = { ...before, id: crypto.randomUUID() };
    const untouched = structuredClone([edited, user, removed]);
    reviseStarterTitles([edited, user, removed]);
    expect([edited, user, removed]).toEqual(untouched);
  });
});
