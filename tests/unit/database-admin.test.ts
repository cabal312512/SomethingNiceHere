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
  // Keep generated identifiers out of moderated text: random digit sequences
  // can correctly trigger contact or keyword rules and make tests flaky.
  const title = '管理器测试：窗边的叶子';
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
  it('detects admin content language, permits explicit other and preserves language on non-text edits', async () => {
    const initialTitle = '语言识别测试：窗台上的猫';
    await explorer.mutate(
      owner,
      'public.content',
      input('insert', 'public.content', {
        kind: 'found',
        title: initialTitle,
        body: '今天回家的路上，看到邻居家的猫趴在窗台上睡觉。',
      }),
    );
    let row = (await rows('public.content', initialTitle)).items[0]!;
    const id = String(row.key.id);
    ids.push(id);
    expect(row.values.locale).toBe('zh');
    const update = async (values: Record<string, unknown>) => {
      await explorer.mutate(
        owner,
        'public.content',
        input('update', 'public.content', values, row.key, row.revision),
      );
      row = (await rows('public.content', id)).items[0]!;
      return row;
    };
    const spanish = {
      title: 'Una pequeña pausa',
      body: 'Hoy he dejado el teléfono en casa y he salido a caminar por el parque. Me senté junto a un árbol y escuché a los pájaros durante un rato.',
    };
    await update({ payload: spanish });
    expect(row.values.locale).toBe('other');
    await update({ locale: 'en' });
    await update({ owner_id: sessionId });
    expect(row.values.locale).toBe('en');
    await update({ locale: 'auto' });
    expect(row.values.locale).toBe('other');
    await update({
      locale: 'other',
      payload: {
        title: 'A short walk',
        body: 'I left my phone at home and went for a short walk in the park. There was a cat sleeping on a bench by the entrance.',
      },
    });
    expect(row.values.locale).toBe('other');
    await update({ locale: 'auto' });
    expect(row.values.locale).toBe('en');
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
    await connection.client`insert into receipts(id,borrow_id,body,created_at) values (${borrowId},${borrowId},'原来的回执',${Date.now()})`;
    let receipt = (await rows('public.receipts', borrowId)).items[0]!;
    await explorer.mutate(
      owner,
      'public.receipts',
      input(
        'update',
        'public.receipts',
        { body: '今天的小小尝试完成了。' },
        receipt.key,
        receipt.revision,
      ),
    );
    receipt = (await rows('public.receipts', borrowId)).items[0]!;
    expect(receipt.values.status).toBe('published');
    expect(receipt.provenance).toMatchObject({
      origin: 'user',
      adminEdited: true,
    });
    await explorer.mutate(
      owner,
      'public.receipts',
      input('delete', 'public.receipts', {}, receipt.key, receipt.revision),
    );
    receipt = (await rows('public.receipts', borrowId)).items[0]!;
    expect(receipt.values.body).toBe('今天的小小尝试完成了。');
    expect((await rows('public.borrows', borrowId)).total).toBe(1);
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
      'public.receipts',
      input('restore', 'public.receipts', {}, receipt.key, receipt.revision),
    );
    receipt = (await rows('public.receipts', borrowId)).items[0]!;
    expect(receipt.values.status).toBe('published');
    expect(receipt.values.body).toBe('今天的小小尝试完成了。');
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
      await connection.client`insert into borrows (id,content_id,session_id,created_at) values (${receiptId},${seedId},${sessionId},${Date.now()})`;
      await connection.client`insert into receipts(id,borrow_id,body,created_at,status) values (${receiptId},${receiptId},'回收站测试回执',${Date.now()},'published')`;
      let receipt = (await rows('public.receipts', receiptId)).items[0]!;
      await explorer.mutate(
        owner,
        'public.receipts',
        input('delete', 'public.receipts', {}, receipt.key, receipt.revision),
      );
      receipt = (await rows('public.receipts', receiptId)).items[0]!;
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
      expect((await rows('public.receipts', receiptId)).total).toBe(1);
      await connection.repo.admin.purge(owner, [change]);
      expect((await rows('public.receipts', receiptId)).total).toBe(0);
      expect(
        await connection.repo.admin.detail('receipt', receiptId),
      ).toBeUndefined();
      expect(
        (
          await connection.client`select id from admin_audit where target_id=${receiptId}`
        ).length,
      ).toBe(0);

      expect((await rows('public.borrows', receiptId)).total).toBe(1);
      await connection.client`insert into receipts(id,borrow_id,body,created_at,status) values (${receiptId},${receiptId},'随投稿一起删除的回执',${Date.now()},'published')`;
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
      expect((await rows('public.receipts', receiptId)).total).toBe(0);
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
    // This case owns its fixture rather than relying on edits in an earlier test.
    const orderingTitle = '排序测试：窗边的小花';
    await explorer.mutate(
      owner,
      'public.content',
      input('insert', 'public.content', {
        kind: 'found',
        title: orderingTitle,
        body: '窗边的一片叶子接住了柔和的阳光。',
      }),
    );
    let own = (await rows('public.content', orderingTitle)).items[0]!;
    ids.push(String(own.key.id));
    await explorer.mutate(
      owner,
      'public.content',
      input(
        'update',
        'public.content',
        { payload: { body: '窗台上又长出了一片新的叶子。' } },
        own.key,
        own.revision,
      ),
    );
    own = (await rows('public.content', orderingTitle)).items[0]!;
    await explorer.mutate(
      owner,
      'public.content',
      input('delete', 'public.content', {}, own.key, own.revision),
    );
    own = (await rows('public.content', orderingTitle)).items[0]!;
    expect(own.values.status).toBe('deleted');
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
      databaseQuerySchema.parse({ q: orderingTitle }),
    );
    expect(latest.items.map((r) => r.key.id)).toEqual([own.key.id, markedSeed]);
    const oldest = await explorer.rows(
      'public.content',
      databaseQuerySchema.parse({ q: orderingTitle, sort: 'oldest' }),
    );
    expect(oldest.items.map((r) => r.key.id)).toEqual([markedSeed, own.key.id]);
    const updated = await explorer.rows(
      'public.content',
      databaseQuerySchema.parse({ q: orderingTitle, sort: 'admin_updated' }),
    );
    expect(updated.items[0]!.key.id).toBe(markedSeed);
    for (const sort of ['id_asc', 'id_desc', 'status']) {
      const result = await explorer.rows(
        'public.content',
        databaseQuerySchema.parse({ q: orderingTitle, sort }),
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
  it('edits account contacts, protects hashes and resets passwords without losing identity data', async () => {
    const identity = crypto.randomUUID(),
      otherIdentity = crypto.randomUUID();
    const account = crypto.randomUUID(),
      otherAccount = crypto.randomUUID();
    const post = crypto.randomUUID(),
      name = 'u' + account.replaceAll('-', '').slice(0, 20);
    const otherName = 'u' + otherAccount.replaceAll('-', '').slice(0, 20);
    const fakeHash =
      '$argon2id$v=19$m=65536,t=3,p=1$fixture$nonsecret-test-fixture';
    try {
      for (const user of [identity, otherIdentity])
        await connection.client`insert into sessions(id,token_hash,created_at,expires_at) values(${user},${'fixture:' + user},${Date.now()},0)`;
      for (const [id, user, username] of [
        [account, identity, name],
        [otherAccount, otherIdentity, otherName],
      ])
        await connection.client`insert into accounts(id,user_id,username,password_hash,recovery_hash,created_at,updated_at,password_changed_at,recovery_updated_at) values(${id!},${user!},${username!},${fakeHash},'old-recovery-fixture',1,1,1,1)`;
      await connection.client`insert into content(id,owner_id,kind,locale,status,created_at,available_at,payload) values(${post},${identity},'found','zh','published',1,0,'{"title":"账号资料测试","body":"今天窗边有一片很好看的叶子。","moods":["tired"],"category":"little","minutes":10,"cost":0,"energy":"low","outdoors":false,"condition":"any","bug":""}')`;
      for (let i = 0; i < 2; i++) {
        const login = crypto.randomUUID();
        await connection.client`insert into auth_sessions(id,token_hash,account_id,credential_version,device,created_at,last_seen_at,expires_at) values(${login},${'login:' + login},${account},0,'test device',1,1,9999999999999)`;
      }
      await connection.client`insert into credentials(token_hash,session_id,kind,created_at) values(${crypto.randomUUID()},${identity},'recovery',1)`;
      let row = (await rows('public.accounts', account)).items[0]!;
      expect(row.values.password_hash).toBe('[已隐藏]');
      expect(JSON.stringify(row)).not.toContain(fakeHash);
      await explorer.mutate(
        owner,
        'public.accounts',
        input(
          'update',
          'public.accounts',
          { username: name.toUpperCase(), email: 'owner@example.com' },
          row.key,
          row.revision,
        ),
      );
      row = (await rows('public.accounts', account)).items[0]!;
      expect(row.values.username).toBe(name);
      expect(row.values.email).toBe('owner@example.com');
      expect(row.identity).toEqual({ kind: 'account', username: name });
      expect((await rows('public.content', post)).items[0]!.identity).toEqual({
        kind: 'account',
        username: name,
      });
      expect((await rows('public.auth_sessions', account)).total).toBe(2);
      expect(
        (await rows('public.auth_sessions', account)).items[0]!.key.id,
      ).toBeTruthy();
      await expect(
        explorer.mutate(
          owner,
          'public.accounts',
          input(
            'update',
            'public.accounts',
            { username: otherName },
            row.key,
            row.revision,
          ),
        ),
      ).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
      await expect(
        explorer.mutate(
          owner,
          'public.accounts',
          input(
            'update',
            'public.accounts',
            { password_hash: fakeHash },
            row.key,
            row.revision,
          ),
        ),
      ).rejects.toMatchObject({ code: 'PROTECTED_FIELD' });
      await explorer.resetPassword(
        owner,
        account,
        row.revision,
        fakeHash + '-changed',
      );
      const [stored] =
        await connection.client`select recovery_hash,version from accounts where id=${account}`;
      expect(stored!.recovery_hash).not.toBe('old-recovery-fixture');
      expect(stored!.version).toBe(1);
      expect((await rows('public.auth_sessions', account)).total).toBe(0);
      expect(
        (
          await connection.client`select token_hash from credentials where session_id=${identity} and kind='recovery'`
        ).length,
      ).toBe(0);
      expect(
        (await rows('public.content', post)).items[0]!.values.owner_id,
      ).toBe(identity);
      await expect(
        explorer.resetPassword(owner, account, row.revision, fakeHash),
      ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
      row = (await rows('public.accounts', account)).items[0]!;
      const deletion = input(
        'delete',
        'public.accounts',
        {},
        row.key,
        row.revision,
      );
      const preview = await explorer.impact('public.accounts', deletion);
      await explorer.mutate(owner, 'public.accounts', {
        ...deletion,
        impactToken: preview.token,
      });
      expect((await rows('public.accounts', account)).total).toBe(0);
      expect((await rows('public.sessions', identity)).total).toBe(1);
      expect((await rows('public.content', post)).total).toBe(1);
      expect((await rows('public.content', post)).items[0]!.identity).toEqual({
        kind: 'anonymous',
      });
      const audit =
        await connection.client`select "before","after" from admin_audit where actor=${owner.username}`;
      expect(JSON.stringify(audit)).not.toContain('owner@example.com');
      expect(JSON.stringify(audit)).not.toContain(fakeHash);
    } finally {
      await connection.client`delete from sessions where id in (${identity},${otherIdentity})`;
    }
  });
  it('rejects a stale dependency preview and permanently deletes only the selected interaction and receipts', async () => {
    const post = crypto.randomUUID(),
      borrow = crypto.randomUUID(),
      first = crypto.randomUUID(),
      second = crypto.randomUUID();
    await connection.client`insert into content(id,kind,locale,status,created_at,available_at,payload) select ${post},kind,locale,'published',1,0,payload from content where id=${ids[0]!}`;
    await connection.client`insert into borrows(id,content_id,session_id,created_at) values(${borrow},${post},${sessionId},1)`;
    try {
      await connection.client`insert into receipts(id,borrow_id,body,created_at) values(${first},${borrow},'第一条回执',1)`;
      const row = (await rows('public.borrows', borrow)).items[0]!;
      const deletion = input(
        'delete',
        'public.borrows',
        {},
        row.key,
        row.revision,
      );
      await expect(
        explorer.mutate(owner, 'public.borrows', deletion),
      ).rejects.toMatchObject({ code: 'IMPACT_CHANGED' });
      const oldPreview = await explorer.impact('public.borrows', deletion);
      expect(oldPreview.effects).toContainEqual(
        expect.objectContaining({
          table: 'public.receipts',
          count: 1,
          action: 'delete',
        }),
      );
      await connection.client`insert into receipts(id,borrow_id,body,created_at) values(${second},${borrow},'第二条回执',1)`;
      await expect(
        explorer.mutate(owner, 'public.borrows', {
          ...deletion,
          impactToken: oldPreview.token,
        }),
      ).rejects.toMatchObject({ code: 'IMPACT_CHANGED' });
      expect((await rows('public.receipts', borrow)).total).toBe(2);
      const freshPreview = await explorer.impact('public.borrows', deletion);
      await explorer.mutate(owner, 'public.borrows', {
        ...deletion,
        impactToken: freshPreview.token,
      });
      expect((await rows('public.borrows', borrow)).total).toBe(0);
      expect((await rows('public.receipts', borrow)).total).toBe(0);
      expect((await rows('public.content', post)).total).toBe(1);
    } finally {
      await connection.client`delete from borrows where id=${borrow}`;
      await connection.client`delete from content where id=${post}`;
    }
  });
  it('preserves detached post origin or cascades account data with an exact preview', async () => {
    for (const mode of ['keep', 'cascade'] as const) {
      const identity = crypto.randomUUID(),
        alias = crypto.randomUUID(),
        account = crypto.randomUUID();
      const post = crypto.randomUUID(),
        ownBorrow = crypto.randomUUID(),
        otherBorrow = crypto.randomUUID(),
        receipt = crypto.randomUUID();
      try {
        await connection.client`insert into sessions(id,token_hash,created_at,expires_at,profile) values(${identity},${'fixture:' + identity},1,0,'{"origin":{"mode":"custom","label":"窗边"},"terms":{"mood":[],"category":[],"condition":[]},"termLinks":[]}')`;
        // Searches include merged_into_id. Keep the alias newer so selecting
        // the first fuzzy match would consistently target the wrong identity.
        await connection.client`insert into sessions(id,token_hash,created_at,expires_at,merged_into_id) values(${alias},${'fixture:' + alias},2,0,${identity})`;
        if (mode === 'cascade')
          await connection.client`insert into accounts(id,user_id,username,password_hash,recovery_hash,created_at,updated_at,password_changed_at,recovery_updated_at) values(${account},${identity},${'u' + account.replaceAll('-', '').slice(0, 20)},'test-hash','test-recovery',1,1,1,1)`;
        await connection.client`insert into content(id,owner_id,kind,locale,status,created_at,available_at,payload) select ${post},${identity},kind,locale,'published',1,0,payload from content where id=${ids[0]!}`;
        await connection.client`insert into borrows(id,content_id,session_id,created_at) values(${ownBorrow},${post},${identity},1),(${otherBorrow},${post},${sessionId},1)`;
        await connection.client`insert into receipts(id,borrow_id,body,created_at) values(${receipt},${otherBorrow},'其他人的回执',1)`;
        const table = mode === 'keep' ? 'public.sessions' : 'public.accounts';
        const identities = await rows('public.sessions', identity);
        expect(identities.items[0]!.key.id).toBe(alias);
        const identityRow = identities.items.find(
          (item) => item.key.id === identity,
        )!;
        expect(identityRow).toBeDefined();
        const row =
          mode === 'keep'
            ? identityRow
            : (await rows(table, account)).items.find(
                (item) => item.key.id === account,
              )!;
        const deletion = {
          ...input('delete', table, {}, row.key, row.revision),
          deletionMode: mode,
        };
        if (mode === 'cascade') {
          await expect(
            explorer.impact(
              'public.sessions',
              input(
                'delete',
                'public.sessions',
                {},
                identityRow.key,
                identityRow.revision,
              ),
            ),
          ).rejects.toMatchObject({ code: 'IDENTITY_HAS_ACCOUNT' });
        }
        const preview = await explorer.impact(table, deletion);
        expect(preview.effects).toContainEqual(
          expect.objectContaining({
            table: 'public.sessions',
            count: 2,
            action: 'delete',
          }),
        );
        expect(preview.effects).toContainEqual(
          expect.objectContaining({
            table: 'public.content',
            count: 1,
            action: mode === 'keep' ? 'update' : 'delete',
          }),
        );
        await explorer.mutate(owner, table, {
          ...deletion,
          impactToken: preview.token,
        });
        expect((await rows('public.sessions', identity)).total).toBe(0);
        expect((await rows('public.sessions', alias)).total).toBe(0);
        expect((await rows('public.borrows', ownBorrow)).total).toBe(0);
        if (mode === 'keep') {
          const preserved = (await rows('public.content', post)).items[0]!;
          expect(preserved.values.owner_id).toBeNull();
          expect(
            (preserved.values.payload as Record<string, unknown>)
              .originSnapshot,
          ).toEqual({ label: '窗边', custom: true });
          expect((await rows('public.borrows', otherBorrow)).total).toBe(1);
          expect((await rows('public.receipts', receipt)).total).toBe(1);
        } else {
          expect((await rows('public.content', post)).total).toBe(0);
          expect((await rows('public.borrows', otherBorrow)).total).toBe(0);
          expect((await rows('public.receipts', receipt)).total).toBe(0);
        }
      } finally {
        await connection.client`delete from content where id=${post}`;
        await connection.client`delete from sessions where id in (${identity},${alias})`;
      }
    }
  });
});
