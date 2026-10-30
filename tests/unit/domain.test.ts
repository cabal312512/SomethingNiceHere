import { describe, expect, it } from 'vitest';
import {
  contributionSchema,
  discoverSchema,
} from '../../packages/contracts/src';
import { GardenService, matches, toPublic } from '../../packages/domain/src';
import { MemoryRepository } from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';

describe('content safety and matching', () => {
  it('validates strict text, honeypot, limits and patch-specific requirements', () => {
    const input = {
      kind: 'borrow',
      locale: 'zh',
      title: '小事情',
      body: '刚才看到了一束小小的光。',
    };
    expect(contributionSchema.safeParse(input).success).toBe(true);
    expect(
      contributionSchema.safeParse({ ...input, body: 'a'.repeat(1201) })
        .success,
    ).toBe(false);
    expect(
      contributionSchema.safeParse({
        ...input,
        website: 'https://spam.example',
      }).success,
    ).toBe(false);
    expect(
      contributionSchema.safeParse({ ...input, ownerId: 'pretend' }).success,
    ).toBe(false);
    expect(
      contributionSchema.safeParse({ ...input, kind: 'patch' }).success,
    ).toBe(false);
    expect(
      contributionSchema.safeParse({ ...input, body: 'hidden\u202Etext' })
        .success,
    ).toBe(false);
  });
  it('never silently exceeds money, time or outside limits', () => {
    const row = seedContent.find(
      (item) => item.kind === 'borrow' && item.outdoors,
    )!;
    const query = discoverSchema.parse({
      kind: 'borrow',
      locale: row.locale,
      mood: row.moods[0],
    });
    expect(matches(row, query, Date.now())).toBe(false);
    expect(
      matches(
        row,
        { ...query, minutes: 30, cost: 50, outdoors: 'yes' },
        Date.now(),
      ),
    ).toBe(true);
  });
  it('allows every language while excluding pending and future content', () => {
    const row = seedContent[0]!;
    const query = discoverSchema.parse({
      kind: 'borrow',
      locale: 'zh',
      mood: row.moods[0],
      minutes: row.minutes,
      cost: row.cost,
      outdoors: row.outdoors ? 'yes' : 'no',
    });
    expect(matches({ ...row, status: 'pending' }, query, Date.now())).toBe(
      false,
    );
    expect(matches({ ...row, locale: 'ja' }, query, Date.now())).toBe(true);
    expect(matches({ ...row, locale: 'other' }, query, Date.now())).toBe(true);
    expect(
      matches({ ...row, availableAt: Date.now() + 10000 }, query, Date.now()),
    ).toBe(false);
  });
  it('checks time-specific letters rather than trusting a selected condition alone', () => {
    const row = {
      ...seedContent[0]!,
      kind: 'letter' as const,
      condition: 'late' as const,
    };
    const query = discoverSchema.parse({
      kind: 'letter',
      locale: 'zh',
      condition: 'late',
      localHour: 12,
    });
    expect(matches(row, query, Date.now())).toBe(false);
    expect(matches(row, { ...query, localHour: 23 }, Date.now())).toBe(true);
    expect(
      matches(
        { ...row, condition: 'monday' },
        { ...query, condition: 'monday', localDay: 1, localHour: 9 },
        Date.now(),
      ),
    ).toBe(true);
    expect(
      matches(
        { ...row, condition: 'monday' },
        { ...query, condition: 'monday', localDay: 2, localHour: 9 },
        Date.now(),
      ),
    ).toBe(false);
  });
  it('never leaks ownership through the public contract', () => {
    const publicRow = toPublic({
      ...seedContent[0]!,
      ownerId: crypto.randomUUID(),
    });
    expect(publicRow).not.toHaveProperty('ownerId');
    expect(publicRow).not.toHaveProperty('status');
  });
  it('automatically approves clean submissions and calculates future availability on the server', async () => {
    const repo = new MemoryRepository();
    const service = new GardenService(repo, () => 1000);
    const input = contributionSchema.parse({
      kind: 'letter',
      locale: 'zh',
      title: '给未来',
      body: '未来的你，今天也可以慢一点。',
      delayDays: 90,
    });
    const result = await service.submit(input, crypto.randomUUID());
    const row = await repo.content(result.id);
    expect(row?.status).toBe('published');
    expect(row?.availableAt).toBe(1000 + 90 * 86400000);
  });
});
