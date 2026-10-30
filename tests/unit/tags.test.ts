import { seedTags } from '../../packages/database/src/tag-seeds';
import { expect, it } from 'vitest';
import { MemoryRepository } from '../../packages/database/src/memory';
import { GardenService } from '../../packages/domain/src';
import {
  adminTagSchema,
  contributionSchema,
  discoverSchema,
  profileSchema,
  tagQuerySchema,
  updateTagSchema,
  sharedTagLinks,
  termSearchScore,
} from '../../packages/contracts/src';

it('migrates legacy names from profiles and posts into one independent pending queue without changing posts', async () => {
  const old = new MemoryRepository().state;
  delete old.tags;
  const id = crypto.randomUUID();
  old.sessions = [
    {
      id,
      tokenHash: 'migration',
      createdAt: 1,
      expiresAt: 1,
      profile: profileSchema.parse({
        origin: { mode: 'custom', label: '浙江' },
        terms: { mood: ['晚风慢一点', '晚风慢一点！'] },
      }),
    },
  ];
  old.content = [
    {
      ...contributionSchema.parse({
        kind: 'found',
        locale: 'ko',
        title: '작은 발견',
        body: '햇빛이 벽에 비쳤어요.',
        category: 'custom:나의 하루',
      }),
      id: crypto.randomUUID(),
      ownerId: id,
      createdAt: 1,
      availableAt: 1,
      status: 'published',
      seed: false,
    },
  ];
  const original = structuredClone(old.content);
  const repo = new MemoryRepository(old);
  expect(repo.state.content).toEqual(original);
  const pending = await repo.tags.list(
    tagQuerySchema.parse({ status: 'pending' }),
  );
  expect(pending.items.map((row) => row.label).sort()).toEqual(
    ['晚风慢一点', '나의 하루'].sort(),
  );
  expect(
    pending.items.every((row) => !('ownerId' in row) && !('sessionId' in row)),
  ).toBe(true);
  expect((await repo.profile(id)).profile).toEqual(
    profileSchema.parse({ origin: { mode: 'custom', label: '浙江' } }),
  );
  await repo.forget(id);
  expect(
    (await repo.tags.list(tagQuerySchema.parse({ status: 'pending' }))).total,
  ).toBe(2);
  expect(new MemoryRepository(repo.state).state.tags).toHaveLength(
    seedTags().length + 2,
  );
});

it('applies admin aliases and mapping changes to existing posts while preserving independent labels and moderation safeguards', async () => {
  const repo = new MemoryRepository();
  const service = new GardenService(repo);
  let tag = await repo.tags.create(
    adminTagSchema.parse({
      scope: 'mood',
      label: '路上捡到光',
      aliases: ['闪光的一刻'],
    }),
  );
  expect(
    termSearchScore(
      'mood',
      tag.value,
      tag.label,
      '闪光的一刻',
      sharedTagLinks(await repo.tags.published()),
    ),
  ).toBeGreaterThan(0);
  const post = await service.submit(
    contributionSchema.parse({
      kind: 'borrow',
      locale: 'zh',
      title: '靠着窗休息',
      body: '坐在窗边看一会儿天空。',
      moods: [tag.value],
    }),
    crypto.randomUUID(),
  );
  const query = discoverSchema.parse({
    kind: 'borrow',
    locale: 'zh',
    mood: 'custom:闪光的一刻',
  });
  expect((await service.discover(query))?.id).toBe(post.id);
  tag = await repo.tags.update(
    tag.id,
    updateTagSchema.parse({
      label: tag.label,
      aliases: tag.aliases,
      target: 'tired',
      status: 'published',
      version: tag.version,
    }),
  );
  expect(
    (
      await service.discover(
        discoverSchema.parse({ kind: 'borrow', locale: 'zh' }),
      )
    )?.topics?.mood,
  ).toEqual(['tired']);
  await repo.tags.update(
    tag.id,
    updateTagSchema.parse({
      label: tag.label,
      status: 'hidden',
      target: 'tired',
      version: tag.version,
    }),
  );
  expect(await repo.content(post.id)).toBeDefined();
  await expect(
    service.submit(
      contributionSchema.parse({
        kind: 'borrow',
        locale: 'zh',
        title: '再次靠着窗',
        body: '再坐在窗边看一会儿天空。',
        moods: [tag.value],
      }),
      crypto.randomUUID(),
    ),
  ).rejects.toMatchObject({ code: 'TAG_NOT_APPROVED' });
  const risky = await repo.tags.suggest({
    scope: 'mood',
    value: 'https://a.test',
    locale: 'en',
  });
  expect(risky.reviewFlags.length).toBeGreaterThan(0);
  await expect(
    repo.tags.update(
      risky.id,
      updateTagSchema.parse({
        label: risky.label,
        status: 'published',
        version: 0,
      }),
    ),
  ).rejects.toMatchObject({ code: 'TAG_RISK_CONFIRMATION' });
});
