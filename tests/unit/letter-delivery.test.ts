import { describe, expect, it } from 'vitest';
import {
  contributionSchema,
  discoverSchema,
} from '../../packages/contracts/src';
import {
  GardenService,
  deliveryTime,
  visibleInPocket,
} from '../../packages/domain/src';
import { MemoryRepository } from '../../packages/database/src/memory';

const now = 1800000000000;
const input = contributionSchema.parse({
  kind: 'letter',
  title: '留给以后的自己',
  body: '到时候看看这件事做完了没有。',
  letterToSelf: true,
  deliverAt: now + 120000,
});
describe('scheduled personal letters', () => {
  it('accepts custom dates and delays, but rejects dates in the past and private non-letters', () => {
    expect(deliveryTime(input, now)).toBe(now + 120000);
    expect(
      deliveryTime({ ...input, deliverAt: undefined, delayDays: 12 }, now),
    ).toBe(now + 12 * 86400000);
    expect(() => deliveryTime({ ...input, deliverAt: now }, now)).toThrow();
    expect(() =>
      deliveryTime({ ...input, deliverAt: now + 40000 * 86400000 }, now),
    ).toThrow();
    expect(
      contributionSchema.safeParse({ ...input, kind: 'found' }).success,
    ).toBe(false);
  });
  it('delivers at the exact boundary and never exposes private letters through public matching or lookups', async () => {
    let clock = now;
    const repo = new MemoryRepository();
    repo.state.content = [];
    const service = new GardenService(
      repo,
      () => clock,
      () => 0,
    );
    const response = await service.submit(input, 'owner');
    const row = (await repo.content(response.id))!;
    expect(row.availableAt).toBe(input.deliverAt);
    expect(visibleInPocket(row, clock)).toBe(false);
    clock = row.availableAt;
    expect(visibleInPocket(row, clock)).toBe(true);
    expect(
      await service.discover(
        discoverSchema.parse({ kind: 'letter', locale: 'zh' }),
      ),
    ).toBeNull();
    await expect(service.available(row.id, true)).rejects.toMatchObject({
      status: 404,
    });
    expect(visibleInPocket({ ...row, letterToSelf: false }, now)).toBe(true);
  });
});
