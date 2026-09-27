import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import { content } from '../../packages/database/src/schema';
import { seedContent } from '../../packages/database/src/seed';
import { eq } from 'drizzle-orm';
import {
  databaseMutationSchema,
  databaseQuerySchema,
  adminQuerySchema,
  type AdminActor,
} from '../../packages/contracts/src/admin';

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('protected database explorer', () => {
  const connection = createPostgresRepository(url ?? 'postgres://unused');
  const explorer = connection.repo.admin.database!;
  const owner: AdminActor = {
    id: 'owner',
    username: 'database-test',
    role: 'owner',
  };
  const ids: string[] = [];
  const sessionId = crypto.randomUUID();
  const title = `管理器测试 ${crypto.randomUUID()}`;
  const input = (
    operation: 'insert' | 'update' | 'delete' | 'restore',
    _table: string,
    values: Record<string, unknown> = {},
    key = {},
    revision?: string,
  ) =>
    databaseMutationSchema.parse({
      operation,
      values,
      key,
      revision,
    });
  const rows = (table: string, q = '') =>
    explorer.rows(table, databaseQuerySchema.parse({ q }));
  beforeAll(async () => {
    await connection.initialize();
    await connection.repo.saveSession({
      id: sessionId,
      tokenHash: 'private-test-hash-' + sessionId,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
    });
  });
  afterAll(async () => {
    for (const id of ids)
      await connection.client`delete from content where id=${id}`;
    await connection.client`delete from sessions where id=${sessionId}`;
    await connection.client`delete from admin_audit where actor=${owner.username}`;
    await connection.close();
  });
  it('reads live counts, fields and foreign keys, masks credentials and refuses unknown tables', async () => {
    const catalog = await explorer.catalog();
    expect(catalog.tables.length).toBeGreaterThanOrEqual(10);
    expect(
      catalog.tables.find((t) => t.id === 'public.content')!.count,
    ).toBeGreaterThan(0);
    expect(catalog.relations).toContainEqual(
      expect.objectContaining({
        from: 'public.content',
        to: 'public.sessions',
        columns: ['owner_id'],
        onDelete: 'CASCADE',
      }),
    );
    const page = await rows('public.sessions', sessionId);
    expect(page.items[0]!.values.token_hash).toBe('[已隐藏]');
    expect(JSON.stringify(page)).not.toContain('private-test-hash');
    expect(
      (await rows('public.sessions', 'private-test-hash-' + sessionId)).total,
    ).toBe(0);
    await expect(rows('public.content;delete')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
  it('blocks protected tables, identity fields and moderator access', async () => {
    for (const table of [
      'credentials',
      'admin_sessions',
      'admin_audit',
      'rate_limits',
    ]) {
      await expect(
        explorer.mutate(
          owner,
          `public.${table}`,
          input('delete', `public.${table}`),
        ),
      ).rejects.toMatchObject({ code: 'READ_ONLY_TABLE' });
    }
    const row = (await rows('public.sessions', sessionId)).items[0]!;
    await expect(
      explorer.mutate(
        owner,
        'public.sessions',
        input(
          'update',
          'public.sessions',
          { token_hash: 'bad' },
          row.key,
          row.revision,
        ),
      ),
    ).rejects.toMatchObject({ code: 'PROTECTED_FIELD' });
    await expect(
      explorer.mutate(
        { ...owner, role: 'moderator' },
        'public.content',
        input('insert', 'public.content'),
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(databaseMutationSchema.parse({ operation: 'delete' }).reason).toBe(
      '',
    );
    expect(
      databaseQuerySchema.safeParse({ sort: 'id; delete from content' })
        .success,
    ).toBe(false);
  });
  it('creates, searches, edits with review and concurrency protection, soft deletes and audits atomically', async () => {
    await explorer.mutate(
      owner,
      'public.content',
      input('insert', 'public.content', {
        kind: 'found',
        locale: 'zh',
        title,
        body: '窗边的一片叶子接住了柔和的阳光。',
      }),
    );
    let row = (await rows('public.content', title)).items[0]!;
    ids.push(String(row.key.id));
    expect(row.values.status).toBe('published');
    expect(row.provenance).toMatchObject({
      origin: 'admin',
      adminEdited: false,
    });
    const stale = row;
    await explorer.mutate(
      owner,
      'public.content',
      input(
        'update',
        'public.content',
        { payload: { body: '访问 https://example.com 获取更多内容' } },
        row.key,
        row.revision,
      ),
    );
    row = (await rows('public.content', title)).items[0]!;
    expect(row.values.status).toBe('pending');
    expect(row.provenance).toMatchObject({
      origin: 'admin',
      adminEdited: true,
    });
    expect(
      (await connection.repo.admin.detail('content', String(row.key.id)))?.item
        .provenance,
    ).toMatchObject({ origin: 'admin', adminEdited: true });
    expect(
      (await connection.repo.admin.items(adminQuerySchema.parse({ q: title })))
        .items[0]!.provenance?.origin,
    ).toBe('admin');
    await expect(
      explorer.mutate(
        owner,
        'public.content',
        input(
          'update',
          'public.content',
          { payload: { body: '今天又见到了窗边的一朵小花。' } },
          stale.key,
          stale.revision,
        ),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    await expect(
      explorer.mutate(
        owner,
        'public.content',
        input(
          'update',
          'public.content',
          { payload: { seed: true } },
          row.key,
          row.revision,
        ),
      ),
    ).rejects.toMatchObject({ code: 'PROTECTED_FIELD' });
    await explorer.mutate(
      owner,
      'public.content',
      input('delete', 'public.content', {}, row.key, row.revision),
    );
    row = (await rows('public.content', title)).items[0]!;
    expect(row.values.status).toBe('deleted');
    await explorer.mutate(
      owner,
      'public.content',
      input(
        'update',
        'public.content',
        { payload: { body: '窗台上又长出了一片新的叶子。' } },
        row.key,
        row.revision,
      ),
    );
    expect((await rows('public.content', title)).items[0]!.values.status).toBe(
      'deleted',
    );
    const history =
      await connection.client`select action from admin_audit where target_id=${String(row.key.id)} and actor=${owner.username}`;
    expect(history.map((r) => r.action)).toEqual([
      'database.insert',
      'database.update',
      'database.delete',
      'database.update',
    ]);
  });
  it('validates editable profiles, receipts, report reasons and singleton settings', async () => {
    const session = (await rows('public.sessions', sessionId)).items[0]!;
    await explorer.mutate(
      owner,
      'public.sessions',
      input(
        'update',
        'public.sessions',
        { profile: { origin: { mode: 'custom', label: '窗边' } } },
        session.key,
        session.revision,
      ),
    );
    const updated = (await rows('public.sessions', sessionId)).items[0]!;
    expect(
      (updated.values.profile as { origin: { label: string } }).origin.label,
    ).toBe('窗边');
    await expect(
      explorer.mutate(
        owner,
        'public.sessions',
        input(
          'update',
          'public.sessions',
          {
            profile: {
              origin: { mode: 'custom', label: 'https://example.com' },
            },
          },
          updated.key,
          updated.revision,
        ),
      ),
    ).rejects.toMatchObject({ code: 'CONTENT_REQUIRES_REVIEW' });
    const contentId = ids[0]!;
    const borrowId = crypto.randomUUID();
    await connection.client`insert into borrows (id,content_id,session_id,created_at) values (${borrowId},${contentId},${sessionId},${Date.now()})`;
    let receipt = (await rows('public.borrows', borrowId)).items[0]!;
    await explorer.mutate(
      owner,
      'public.borrows',
      input(
        'update',
        'public.borrows',
        { receipt: '今天的小小尝试完成了。', completed: true },
        receipt.key,
        receipt.revision,
      ),
    );
    receipt = (await rows('public.borrows', borrowId)).items[0]!;
    expect(receipt.values.status).toBe('published');
    expect(receipt.provenance).toMatchObject({
      origin: 'user',
      adminEdited: true,
    });
    await explorer.mutate(
      owner,
      'public.borrows',
      input('delete', 'public.borrows', {}, receipt.key, receipt.revision),
    );
    receipt = (await rows('public.borrows', borrowId)).items[0]!;
    expect(receipt.values.receipt).toBe('今天的小小尝试完成了。');
    expect(receipt.values.completed).toBe(true);
    expect(
      (
        await connection.repo.admin.items(
          adminQuerySchema.parse({
            target: 'receipt',
            status: 'deleted',
            q: borrowId,
          }),
        )
      ).total,
    ).toBe(1);
    await explorer.mutate(
      owner,
      'public.borrows',
      input('restore', 'public.borrows', {}, receipt.key, receipt.revision),
    );
    receipt = (await rows('public.borrows', borrowId)).items[0]!;
    expect(receipt.values.status).toBe('published');
    expect(receipt.values.receipt).toBe('今天的小小尝试完成了。');
    await connection.client`insert into reports (content_id,session_id,reason) values (${contentId},${sessionId},'other')`;
    const report = (await rows('public.reports', sessionId)).items[0]!;
    await explorer.mutate(
      owner,
      'public.reports',
      input(
        'update',
        'public.reports',
        { reason: 'spam' },
        report.key,
        report.revision,
      ),
    );
    expect(
      (await rows('public.reports', sessionId)).items[0]!.values.reason,
    ).toBe('spam');
    await connection.repo.admin.controls();
    const controls = (await rows('public.site_controls')).items[0]!;
    await explorer.mutate(
      owner,
      'public.site_controls',
      input(
        'update',
        'public.site_controls',
        { config: controls.values.config },
        controls.key,
        controls.revision,
      ),
    );
    expect((await rows('public.site_controls')).items[0]!.values.version).toBe(
      Number(controls.values.version) + 1,
    );
    const log =
      await connection.client`select "before","after" from admin_audit where actor=${owner.username}`;
    expect(JSON.stringify(log)).not.toContain('private-test-hash');
  });
  it('purges only deleted records, cascades related data and removes audit copies without resurrecting a seed', async () => {
    const seedId = seedContent[0]!.id;
    const [original] = await connection.db
      .select()
      .from(content)
      .where(eq(content.id, seedId));
    expect(original).toBeDefined();
    const receiptId = crypto.randomUUID();
    try {
      await connection.client`insert into borrows (id,content_id,session_id,created_at,receipt,status) values (${receiptId},${seedId},${sessionId},${Date.now()},'回收站测试回执','published')`;
      let receipt = (await rows('public.borrows', receiptId)).items[0]!;
      await explorer.mutate(
        owner,
        'public.borrows',
        input('delete', 'public.borrows', {}, receipt.key, receipt.revision),
      );
      receipt = (await rows('public.borrows', receiptId)).items[0]!;
      const change = {
        target: 'receipt' as const,
        id: receiptId,
        version: Number(receipt.values.version),
      };
      await expect(
        connection.repo.admin.purge({ ...owner, role: 'moderator' }, [change]),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
      await expect(
        connection.repo.admin.purge(owner, [
          change,
          { target: 'content', id: seedId, version: original!.version },
        ]),
      ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
      expect((await rows('public.borrows', receiptId)).total).toBe(1);
      await connection.repo.admin.purge(owner, [change]);
      expect((await rows('public.borrows', receiptId)).total).toBe(0);
      expect(
        await connection.repo.admin.detail('receipt', receiptId),
      ).toBeUndefined();
      expect(
        (
          await connection.client`select id from admin_audit where target_id=${receiptId}`
        ).length,
      ).toBe(0);

      await connection.client`insert into borrows (id,content_id,session_id,created_at,receipt,status) values (${receiptId},${seedId},${sessionId},${Date.now()},'随投稿一起删除的回执','published')`;
      await connection.client`insert into reports (content_id,session_id,reason) values (${seedId},${sessionId},'other')`;
      const report = (await rows('public.reports', seedId)).items[0]!;
      await explorer.mutate(
        owner,
        'public.reports',
        input(
          'update',
          'public.reports',
          { reason: 'spam' },
          report.key,
          report.revision,
        ),
      );
      const post = (await rows('public.content', seedId)).items[0]!;
      await explorer.mutate(
        owner,
        'public.content',
        input('delete', 'public.content', {}, post.key, post.revision),
      );
      await expect(
        connection.repo.admin.purge(owner, [
          { target: 'content', id: seedId, version: original!.version },
        ]),
      ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
      await connection.repo.admin.purge(owner, [
        { target: 'content', id: seedId, version: original!.version + 1 },
      ]);
      await connection.initialize();
      expect((await rows('public.content', seedId)).total).toBe(0);
      expect((await rows('public.borrows', receiptId)).total).toBe(0);
      expect((await rows('public.reports', seedId)).total).toBe(0);
      expect(
        (
          await connection.client`select id from admin_audit where strpos(concat_ws(' ',target_id,"before"::text,"after"::text),${seedId})>0 or target_id=${receiptId}`
        ).length,
      ).toBe(0);
    } finally {
      // Restore this shared test fixture, never the owner's database.
      await connection.client`delete from borrows where id=${receiptId}`;
      await connection.client`delete from reports where content_id=${seedId} and session_id=${sessionId}`;
      await connection.db
        .insert(content)
        .values(original!)
        .onConflictDoUpdate({ target: content.id, set: original! });
    }
  });
  it('defaults to chronological order, accepts stable alternate ordering and preserves seeded provenance after an edit', async () => {
    const own = (await rows('public.content', title)).items[0]!;
    const markedSeed = crypto.randomUUID();
    ids.push(markedSeed);
    await connection.client`insert into content (id,kind,locale,status,created_at,available_at,payload,provenance) select ${markedSeed},kind,locale,'pending',1,0,payload || '{"seed":true}'::jsonb,'{"origin":"seed","adminEdited":false,"editedAt":null}'::jsonb from content where id=${String(own.key.id)}`;
    let seed = (await rows('public.content', markedSeed)).items[0]!;
    expect(seed.provenance?.origin).toBe('seed');
    await explorer.mutate(
      owner,
      'public.content',
      input(
        'update',
        'public.content',
        { payload: { body: '这条用于验证初始内容编辑后的标记。' } },
        seed.key,
        seed.revision,
      ),
    );
    seed = (await rows('public.content', markedSeed)).items[0]!;
    expect(seed.provenance).toMatchObject({
      origin: 'seed',
      adminEdited: true,
    });
    await connection.client`delete from admin_audit where actor=${owner.username} and target_id in (${String(own.key.id)}, ${markedSeed})`;
    expect(
      (await rows('public.content', markedSeed)).items[0]!.provenance,
    ).toMatchObject({ origin: 'seed', adminEdited: true });
    expect(
      (await rows('public.content', String(own.key.id))).items[0]!.provenance,
    ).toMatchObject({ origin: 'admin', adminEdited: true });
    const latest = await explorer.rows(
      'public.content',
      databaseQuerySchema.parse({ q: title }),
    );
    expect(latest.items.map((r) => r.key.id)).toEqual([own.key.id, markedSeed]);
    const oldest = await explorer.rows(
      'public.content',
      databaseQuerySchema.parse({ q: title, sort: 'oldest' }),
    );
    expect(oldest.items.map((r) => r.key.id)).toEqual([markedSeed, own.key.id]);
    const updated = await explorer.rows(
      'public.content',
      databaseQuerySchema.parse({ q: title, sort: 'admin_updated' }),
    );
    expect(updated.items[0]!.key.id).toBe(markedSeed);
    for (const sort of ['id_asc', 'id_desc', 'status']) {
      const result = await explorer.rows(
        'public.content',
        databaseQuerySchema.parse({ q: title, sort }),
      );
      expect(result.total).toBe(2);
      if (sort.startsWith('id_'))
        expect(result.items.map((r) => r.key.id)).toEqual(
          [String(own.key.id), markedSeed].sort((a, b) =>
            sort === 'id_asc' ? a.localeCompare(b) : b.localeCompare(a),
          ),
        );
      else expect(result.items[0]!.key.id).toBe(markedSeed);
    }
  });
});
