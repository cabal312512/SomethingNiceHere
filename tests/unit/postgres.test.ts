import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import {
  contributionSchema,
  profileSchema,
} from '../../packages/contracts/src';
import { GardenService } from '../../packages/domain/src';
import { seedContent } from '../../packages/database/src/seed';
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('real PostgreSQL lifecycle', () => {
  const connection = createPostgresRepository(url ?? 'postgres://unused');
  const service = new GardenService(connection.repo);
  const ids: string[] = [];
  beforeAll(async () => {
    await Promise.all([connection.initialize(), connection.initialize()]);
  });
  afterAll(async () => {
    for (const id of ids) await connection.repo.forget(id);
    await connection.close();
  });
  async function identity() {
    const row = {
      id: crypto.randomUUID(),
      tokenHash: crypto.randomUUID(),
      createdAt: Date.now(),
      expiresAt: 1,
    };
    ids.push(row.id);
    await connection.repo.saveSession(row);
    return row;
  }
  it('automatically creates the schema and inserts each seed only once', async () => {
    const rows = await connection.client<
      { n: number }[]
    >`SELECT count(*)::integer AS n FROM content WHERE payload->>'seed'='true'`;
    expect(rows[0]?.n).toBe(seedContent.length);
    expect(
      (await connection.repo.published('found', 'ko')).length,
    ).toBeGreaterThan(20);
  });
  it('preserves an old identity, uses aliases for recovery, and imports copies once', async () => {
    const person = await identity();
    expect((await connection.repo.session(person.tokenHash))?.id).toBe(
      person.id,
    );
    const profile = profileSchema.parse({
      origin: { mode: 'custom', label: '月球背面' },
      terms: { mood: ['小小的开心'] },
    });
    await connection.repo.updateProfile(person.id, profile);
    expect((await connection.repo.profile(person.id)).profile).toEqual(profile);
    await connection.repo.saveCredential({
      tokenHash: 'recovery-' + person.id,
      sessionId: person.id,
      kind: 'recovery',
      createdAt: Date.now(),
    });
    expect((await connection.repo.recovery('recovery-' + person.id))?.id).toBe(
      person.id,
    );
    expect(
      await connection.repo.session('recovery-' + person.id),
    ).toBeUndefined();
    await connection.repo.saveCredential({
      tokenHash: 'browser-' + person.id,
      sessionId: person.id,
      kind: 'browser',
      createdAt: Date.now(),
    });
    expect((await connection.repo.session('browser-' + person.id))?.id).toBe(
      person.id,
    );
    const post = await service.submit(
      contributionSchema.parse({
        kind: 'found',
        locale: 'zh',
        title: '数据库检查内容',
        body: '这个记录检查真实数据库的保存和归属。',
      }),
      person.id,
    );
    const row = (await connection.repo.content(post.id))!;
    const results = await Promise.all([
      connection.repo.importContent(person.id, profile, [
        { ...row, id: crypto.randomUUID(), title: '导入的副本' },
      ]),
      connection.repo.importContent(person.id, profile, [
        { ...row, id: crypto.randomUUID(), title: '导入的副本' },
      ]),
    ]);
    expect(results.sort()).toEqual([0, 1]);
    await connection.repo.revokeRecovery(person.id);
    expect(
      await connection.repo.recovery('recovery-' + person.id),
    ).toBeUndefined();
  });
  it('serializes reports and records patch help without a borrowing step', async () => {
    const owner = await identity();
    const reporters = await Promise.all([identity(), identity(), identity()]);
    const patch = await service.submit(
      contributionSchema.parse({
        kind: 'patch',
        locale: 'zh',
        title: '测试一条小方法',
        body: '先把小困扰写在纸上，再想一个可以试的步骤。',
        bug: '不知道从哪里开始。',
      }),
      owner.id,
    );
    await connection.repo.moderate(patch.id, 'content', 'published');
    await service.feedback(patch.id, reporters[0]!.id, {
      action: 'helpful',
      receipt: '',
    });
    expect((await connection.repo.stats(patch.id)).completed).toBe(1);
    await Promise.all(
      reporters.map((person) =>
        connection.repo.report(patch.id, person.id, 'other'),
      ),
    );
    expect((await connection.repo.content(patch.id))?.status).toBe('hidden');
    await connection.repo.forget(owner.id);
    expect(await connection.repo.content(patch.id)).toBeUndefined();
  });
  it('persists personal classification and updates only its owner’s posts', async () => {
    const person = await identity();
    const other = await identity();
    const input = contributionSchema.parse({
      kind: 'found',
      locale: 'zh',
      title: '数据库词条测试',
      body: '给自定义词条关联一个分类。',
      category: 'custom:毛茸茸星球',
    });
    const a = await service.submit(input, person.id);
    const b = await service.submit(input, other.id);
    await connection.repo.moderate(a.id, 'content', 'published');
    const profile = profileSchema.parse({
      terms: { category: ['毛茸茸星球'] },
      termLinks: [{ scope: 'category', term: '毛茸茸星球', target: 'animals' }],
    });
    await connection.repo.updateProfile(person.id, profile);
    expect(
      (await connection.repo.profile(person.id)).profile.termLinks,
    ).toEqual(profile.termLinks);
    expect((await connection.repo.content(a.id))?.topics?.category).toEqual([
      'animals',
    ]);
    expect((await connection.repo.content(b.id))?.topics?.category).toEqual([]);
    expect((await connection.repo.content(a.id))?.category).toBe(
      'custom:毛茸茸星球',
    );
  });
});
