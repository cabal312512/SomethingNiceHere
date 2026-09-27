import { sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import {
  contributionSchema,
  contentTopics,
  profileSchema,
  feedbackSchema,
  reportSchema,
  idSchema,
} from '@snh/contracts';
import {
  siteConfigSchema,
  databaseMutationSchema,
  databaseQuerySchema,
  type DatabaseTable,
  type DatabaseRelation,
  type DatabaseRow,
  type RecordProvenance,
} from '@snh/contracts/admin';
import {
  DomainError,
  assessContribution,
  assessText,
  reviewFlags,
} from '@snh/domain';
import { auditEntry, canAdmin, type AdminRepository } from '@snh/domain/admin';
import { adminAudit } from './schema';
import { provenanceSql } from './provenance';

type Policy = {
  title: string;
  description: string;
  warning: string;
  fields?: string[];
  insert?: boolean;
  delete?: boolean;
};
const policies: Record<string, Policy> = {
  sessions: {
    title: '访客身份',
    description:
      '浏览器保存的匿名身份，不是人数统计。同一个人使用不同浏览器、无痕窗口、清除 Cookie 或进行浏览器测试，都可能产生新身份。投稿、回执、举报通过它找到所属用户。',
    warning:
      '只允许修改个人资料。删除身份会级联删除该用户的数据，因此此处禁止新增和删除身份。身份 ID、凭据哈希和 IP 地区不可改。',
    fields: ['profile'],
  },
  content: {
    title: '投稿内容',
    description:
      '四个模块的投稿及演示内容。payload 保存标题、正文和筛选条件；owner_id 为空表示没有关联访客。',
    warning:
      '修改后重新自动审核；已经隐藏、拒绝或删除的内容不会因编辑自动公开。删除仅放入回收站，关联回执、举报保留。可从详情恢复发布，或在左侧回收站彻底删除。归属、模块、语言、种子标记和审核字段锁定。',
    fields: ['payload'],
    insert: true,
    delete: true,
  },
  borrows: {
    title: '互动与回执',
    description:
      '访客借用、完成或认为补丁有帮助的记录。一位访客对一条投稿最多一条记录，receipt 是用户写下的回执。',
    warning:
      '允许修正完成状态和回执；回执保存后重新自动审核。删除移入回收站并保留文字，可在详情或回收站恢复。回收站彻底删除会连同本条互动一起移除。此处不能伪造新的用户互动。',
    fields: ['completed', 'receipt'],
    delete: true,
  },
  reports: {
    title: '举报记录',
    description:
      '由投稿 ID 和举报者身份 ID 共同标识一条举报。处理状态与处理时间由举报工作台维护。',
    warning:
      '可修正举报原因；举报证据不能删除，关联 ID 和处理状态不能直接修改。请在举报处理模块解决举报。',
    fields: ['reason'],
  },
  credentials: {
    title: '身份恢复凭据',
    description:
      '浏览器凭据和导入导出时使用的恢复凭据，关联访客身份。数据库保存的是哈希。',
    warning:
      '系统维护，全部只读。凭据哈希不返回浏览器；错误修改会导致用户失去原来的投稿归属。',
  },
  admin_sessions: {
    title: '管理员登录会话',
    description: '后台登录有效期、角色以及凭据版本，用于验证管理员会话。',
    warning:
      '系统维护，全部只读。会话哈希和凭据版本隐藏。撤销登录请使用运营开关里的会话功能。',
  },
  admin_audit: {
    title: '管理员操作记录',
    description:
      '记录修改人、操作、前后数据和原因。移入回收站时保留；彻底删除时清除该内容及关联数据的快照。target / target_id 是逻辑关联。',
    warning: '证据记录，禁止新增、修改和删除。敏感键值在展示及记录时隐藏。',
  },
  site_controls: {
    title: '网站运营设置',
    description:
      '唯一一行站点设置，控制各模块是否开放、投稿是否开启等。version 用来防止并发覆盖。',
    warning:
      '修改会立即影响整个网站。只能编辑 config，不能新增或删除设置行；也可使用更直观的运营开关。',
    fields: ['config'],
  },
  rate_limits: {
    title: '请求频率计数',
    description:
      '限制接口请求、投稿与管理员登录的频率。过期计数由程序清理，不是用户内容。',
    warning: '安全防护数据，系统维护，只读。计数键隐藏，不能通过这里解除限流。',
  },
  seed_batches: {
    title: '初始内容批次',
    description: '只记录初始内容是否已填充，不保存被彻底删除的投稿或其编号。',
    warning: '系统只读。避免服务器重启时把已彻底删除的演示内容重新加入。',
  },
  __drizzle_migrations: {
    title: '数据库升级记录',
    description: '记录已经执行的数据库结构迁移，防止重复或漏执行升级。',
    warning: '基础设施数据，只读；任何改动都可能使下次启动或升级失败。',
  },
};
const common: Record<string, string> = {
  id: '主键：本行永久标识，由系统生成，不可修改。',
  owner_id:
    '投稿所属访客的 sessions.id；空值表示无关联访客，不能重新指定归属。',
  session_id: '关联 sessions.id，标识这条记录所属的访客。',
  content_id: '关联 content.id，标识对应的投稿。',
  created_at: '创建时间，Unix 毫秒；由系统维护。',
  expires_at: '有效期，Unix 毫秒；访客身份的旧有效期字段不再用于自动删除身份。',
  available_at: '开始展示的时间，Unix 毫秒；延迟信件在此时间前不可发现。',
  token_hash: '凭据的不可逆哈希，隐藏且禁止编辑。',
  credential_version: '管理员凭据版本校验值，隐藏且禁止编辑。',
  version: '并发版本，保存时自动递增；不可手动指定。',
  kind: '投稿模块（borrow / found / patch / letter）或凭据用途（browser / recovery）。',
  locale: '内容语言：zh 中文、en 英文、ja 日文、ko 韩文。',
  status:
    '审核状态：pending 待审、published 公开、rejected 拒绝、hidden 隐藏、deleted 回收站。',
  payload:
    '内容 JSON。可修改 title 标题、body 正文、bug 困扰、moods 心情、category 类别、minutes 分钟、cost 花费、energy 精力、outdoors 户外、condition 条件。seed 演示标记、topics 归类及 reviewFlags 审核结果由系统维护。',
  profile:
    '个人资料 JSON：origin 的 mode 为 auto/custom/hidden、label 为自定义地区（≤40字）；terms 保存心情/类别/条件词条；termLinks 保存个人词条到预设词条的映射。保存时执行格式与敏感内容校验。',
  geo: '平台从请求提供的国家和省级地区，不含完整 IP；只读。',
  completed: '是否已完成这次借用或互动；布尔值 true / false。',
  receipt: '用户完成后的回执，最多180字，空字符串表示没有回执。',
  review_flags: '自动审核原因列表，由服务器计算。',
  reason:
    '举报分类 harmful有害内容 / spam推广 / private隐私 / other其他；审计表中此字段为操作原因。',
  resolution: '举报处理结果：open 未处理、resolved 已处理。',
  resolved_at: '举报处理时间，Unix 毫秒；未处理时为空。',
  actor: '执行操作的管理员；会话表内还包含账户 ID 和角色。',
  action: '操作类型，例如 approve 通过、database.update 数据编辑。',
  target: '操作对象类型或数据表名。',
  target_id: '操作对象标识；移入回收站保留，彻底删除时清除相关记录。',
  before: '操作前的数据快照，敏感字段隐藏。',
  after: '操作后的数据快照，敏感字段隐藏。',
  config:
    '运营设置 JSON：readOnly（只读）、submissions（允许投稿）及 modules 中各模块的 enabled/submissions。未知字段或错误类型会被服务器拒绝。',
  key: '内部限流键，包含哈希与时间窗口，隐藏。',
  count: '当前时间窗口内的请求次数。',
  hash: '数据库迁移文件的校验值，由迁移工具维护。',
  provenance:
    '来源信息，随本行保存和备份：origin 为 seed初始/admin后台添加/user访客/system系统/test测试/unknown未知；adminEdited 表示后台改写过，editedAt 为最近后台改写时间。由系统维护，不能手动伪造。',
};
const sensitive =
  /password|secret|token|credential_version|recovery|private_key|^key$/i;
function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [
        key,
        sensitive.test(key) ? '[已隐藏]' : redact(v),
      ]),
    );
  return value;
}
const tableSql = (table: DatabaseTable) =>
  sql`${sql.identifier(table.schema)}.${sql.identifier(table.name)}`;
const writablePayload = [
  'title',
  'body',
  'bug',
  'moods',
  'category',
  'minutes',
  'cost',
  'energy',
  'outdoors',
  'condition',
];
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new DomainError('INVALID_INPUT', 400);
  return value as Record<string, unknown>;
};
const rejectFields = (value: Record<string, unknown>, allowed: string[]) => {
  if (Object.keys(value).some((key) => !allowed.includes(key)))
    throw new DomainError('PROTECTED_FIELD', 403);
};

export function createDatabaseAdmin(
  db: PostgresJsDatabase,
): NonNullable<AdminRepository['database']> {
  async function structure() {
    // Introspect application and migration schemas only, never pg_catalog roles or secrets.
    const columns =
      await db.execute(sql`select n.nspname as schema, c.relname as table,
      a.attname as name, format_type(a.atttypid,a.atttypmod) as type, not a.attnotnull as nullable,
      exists(select 1 from pg_constraint p where p.conrelid=c.oid and p.contype='p' and a.attnum=any(p.conkey)) as primary
      from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid
      where n.nspname in ('public','drizzle') and c.relkind in ('r','p') and a.attnum>0 and not a.attisdropped
      order by n.nspname,c.relname,a.attnum`);
    const tables = new Map<string, DatabaseTable>();
    for (const c of columns) {
      const id = `${c.schema}.${c.table}`,
        name = String(c.table);
      const policy =
        c.schema === 'public' || name === '__drizzle_migrations'
          ? policies[name]
          : undefined;
      if (!tables.has(id))
        tables.set(id, {
          id,
          schema: String(c.schema),
          name,
          title: policy?.title ?? name,
          description:
            policy?.description ??
            '数据库中新发现的表；尚未配置业务说明，默认只读。',
          warning:
            policy?.warning ??
            '未定义编辑规则。需要在代码中明确字段校验和权限后才能修改。',
          columns: [],
          count: 0,
          insert: !!policy?.insert,
          update: !!policy?.fields?.length,
          delete: !!policy?.delete,
        });
      const secret = sensitive.test(String(c.name));
      tables.get(id)!.columns.push({
        name: String(c.name),
        type: String(c.type),
        nullable: Boolean(c.nullable),
        primary: Boolean(c.primary),
        secret,
        editable: !secret && !!policy?.fields?.includes(String(c.name)),
        description:
          common[String(c.name)] ??
          '此字段尚未配置业务说明，由程序维护；当前只读。',
      });
    }
    const relations =
      await db.execute(sql`select ns.nspname||'.'||src.relname as "from", nt.nspname||'.'||dst.relname as "to",
      to_jsonb(array(select a.attname from unnest(k.conkey) with ordinality u(num,ord) join pg_attribute a on a.attrelid=src.oid and a.attnum=u.num order by u.ord)) as columns,
      to_jsonb(array(select a.attname from unnest(k.confkey) with ordinality u(num,ord) join pg_attribute a on a.attrelid=dst.oid and a.attnum=u.num order by u.ord)) as references,
      case k.confdeltype when 'c' then 'CASCADE' when 'n' then 'SET NULL' when 'r' then 'RESTRICT' when 'd' then 'SET DEFAULT' else 'NO ACTION' end as "onDelete"
      from pg_constraint k join pg_class src on src.oid=k.conrelid join pg_namespace ns on ns.oid=src.relnamespace
      join pg_class dst on dst.oid=k.confrelid join pg_namespace nt on nt.oid=dst.relnamespace
      where k.contype='f' and ns.nspname in ('public','drizzle') and nt.nspname in ('public','drizzle')`);
    return {
      tables: [...tables.values()],
      relations: relations as unknown as DatabaseRelation[],
    };
  }
  async function findTable(id: string) {
    const table = (await structure()).tables.find((t) => t.id === id);
    if (!table) throw new DomainError('NOT_FOUND', 404);
    return table;
  }
  function publicRow(
    table: DatabaseTable,
    raw: Record<string, unknown>,
  ): DatabaseRow {
    const values = redact(raw.data) as Record<string, unknown>;
    const key = Object.fromEntries(
      table.columns
        .filter((c) => c.primary && !c.secret)
        .map((c) => [c.name, values[c.name] as string | number]),
    );
    return {
      key,
      revision: String(raw.revision),
      values,
      provenance: raw.provenance as RecordProvenance,
    };
  }
  return {
    async catalog() {
      const meta = await structure();
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local statement_timeout = '4000ms'`);
        for (const table of meta.tables) {
          const [row] = await tx.execute(
            sql`select count(*)::int as n from ${tableSql(table)}`,
          );
          table.count = Number(row!.n);
        }
      });
      return { available: true, updatedAt: Date.now(), ...meta };
    },
    async rows(id, input) {
      const q = databaseQuerySchema.parse(input),
        table = await findTable(id);
      const visible = table.columns.filter((c) => !c.secret);
      const fields = visible.map((c) => sql`t.${sql.identifier(c.name)}::text`);
      const search = q.q
        ? sql`concat_ws(' ',${sql.join(fields, sql`, `)}) ilike ${'%' + q.q.replace(/[\\%_]/g, '\\$&') + '%'}`
        : sql`true`;
      const primary = table.columns.filter((c) => c.primary);
      const keys = primary.length
        ? sql.join(
            primary.map(
              (c) =>
                sql`t.${sql.identifier(c.name)} ${q.sort === 'id_desc' ? sql`desc` : sql`asc`}`,
            ),
            sql`, `,
          )
        : sql`t.ctid`;
      const hasCreated = table.columns.some((c) => c.name === 'created_at');
      const timeOrder = hasCreated
        ? sql`t.created_at ${q.sort === 'oldest' ? sql`asc` : sql`desc`} nulls last, ${keys}`
        : keys;
      const provenance = provenanceSql(table.id, 't');
      const statusColumn = table.columns.find((c) =>
        ['status', 'resolution'].includes(c.name),
      );
      const order =
        q.sort === 'id_asc' || q.sort === 'id_desc'
          ? keys
          : q.sort === 'admin_updated'
            ? sql`((${provenance})->>'editedAt')::bigint desc nulls last, ${timeOrder}`
            : q.sort === 'status' && statusColumn
              ? sql`case t.${sql.identifier(statusColumn.name)} when 'pending' then 0 when 'open' then 0 when 'published' then 1 when 'resolved' then 1 when 'rejected' then 2 when 'hidden' then 3 when 'deleted' then 4 else 5 end, ${timeOrder}`
              : timeOrder;
      return db.transaction(async (tx) => {
        await tx.execute(
          sql`set transaction isolation level repeatable read, read only`,
        );
        await tx.execute(sql`set local statement_timeout = '4000ms'`);
        const [count] = await tx.execute(
          sql`select count(*)::int as n from ${tableSql(table)} t where ${search}`,
        );
        const rows = await tx.execute(
          sql`select to_jsonb(t) as data, t.xmin::text as revision, ${provenance} as provenance from ${tableSql(table)} t where ${search} order by ${order} limit ${q.limit} offset ${(q.page - 1) * q.limit}`,
        );
        return {
          table,
          items: rows.map((row) => publicRow(table, row)),
          total: Number(count!.n),
          page: q.page,
          limit: q.limit,
        };
      });
    },
    async mutate(actor, id, rawInput) {
      canAdmin(actor, 'database');
      const input = databaseMutationSchema.parse(rawInput),
        table = await findTable(id);
      if (
        !table[
          input.operation === 'insert'
            ? 'insert'
            : input.operation === 'update'
              ? 'update'
              : 'delete'
        ]
      )
        throw new DomainError('READ_ONLY_TABLE', 403);
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local statement_timeout = '4000ms'`);
        await tx.execute(sql`set local lock_timeout = '2000ms'`);
        let before: Record<string, unknown> | null = null;
        let after: Record<string, unknown>;
        let where: SQL = sql`false`;
        if (input.operation !== 'insert') {
          const pk = table.columns.filter((c) => c.primary);
          if (!pk.length || Object.keys(input.key).length !== pk.length)
            throw new DomainError('INVALID_INPUT', 400);
          const clauses = pk.map((c) => {
            const value = input.key[c.name];
            if (c.type === 'uuid') idSchema.parse(value);
            else if (table.name === 'site_controls' && value === 1) {
              /* Only the singleton settings row. */
            } else throw new DomainError('PROTECTED_FIELD', 403);
            return sql`${sql.identifier(c.name)}=${value}`;
          });
          where = sql.join(clauses, sql` and `);
          const [row] = await tx.execute(
            sql`select to_jsonb(t) as data, t.xmin::text as revision from ${tableSql(table)} t where ${where} for update`,
          );
          if (!row) throw new DomainError('NOT_FOUND', 404);
          if (String(row.revision) !== input.revision)
            throw new DomainError('VERSION_CONFLICT', 409);
          before = row.data as Record<string, unknown>;
        }
        if (input.operation === 'insert') {
          if (table.id !== 'public.content')
            throw new DomainError('READ_ONLY_TABLE', 403);
          const {
            website: _website,
            delayDays,
            kind,
            locale,
            ...payload
          } = contributionSchema.parse(input.values);
          const reviewed = assessContribution({ ...payload });
          const record = {
            ...payload,
            seed: false,
            topics: contentTopics(payload),
            reviewFlags: reviewed.reviewFlags,
          };
          const [row] =
            await tx.execute(sql`insert into public.content (id,owner_id,kind,locale,status,created_at,available_at,payload,version,provenance)
            values (${crypto.randomUUID()},null,${kind},${locale},${reviewed.status},${Date.now()},${Date.now() + (kind === 'letter' ? delayDays : 0) * 86400000},${JSON.stringify(record)}::jsonb,0,'{"origin":"admin","adminEdited":false,"editedAt":null}'::jsonb) returning to_jsonb(content) as data`);
          after = row!.data as Record<string, unknown>;
        } else {
          const values = input.values;
          rejectFields(
            values,
            ['delete', 'restore'].includes(input.operation)
              ? []
              : table.columns.filter((c) => c.editable).map((c) => c.name),
          );
          if (input.operation === 'update' && !Object.keys(values).length)
            throw new DomainError('INVALID_INPUT', 400);
          const updates: SQL[] = [];
          const set = (field: string, value: unknown, json = false) =>
            updates.push(
              json
                ? sql`${sql.identifier(field)}=${JSON.stringify(value)}::jsonb`
                : sql`${sql.identifier(field)}=${value}`,
            );
          const bump = () => updates.push(sql`version=version+1`);
          if (input.operation === 'delete') {
            if (before!.status === 'deleted')
              throw new DomainError('INVALID_TRANSITION', 409);
            set('status', 'deleted');
            bump();
          } else if (input.operation === 'restore') {
            if (before!.status !== 'deleted')
              throw new DomainError('INVALID_TRANSITION', 409);
            set('status', 'published');
            bump();
          } else if (table.name === 'content') {
            const patch = object(values.payload);
            rejectFields(patch, writablePayload);
            const old = object(before!.payload);
            const {
              website: _website,
              delayDays: _delay,
              kind: _kind,
              locale: _locale,
              ...payload
            } = contributionSchema.parse({
              ...Object.fromEntries(writablePayload.map((k) => [k, old[k]])),
              ...patch,
              kind: before!.kind,
              locale: before!.locale,
            });
            const reviewed = assessContribution(payload);
            const [identity] = before!.owner_id
              ? await tx.execute(
                  sql`select profile from public.sessions where id=${before!.owner_id}`,
                )
              : [];
            const links = identity
              ? profileSchema.parse(identity.profile).termLinks
              : [];
            set(
              'payload',
              {
                ...old,
                ...payload,
                topics: contentTopics(payload, links),
                reviewFlags: reviewed.reviewFlags,
              },
              true,
            );
            if (['pending', 'published'].includes(String(before!.status)))
              set('status', reviewed.status);
            bump();
          } else if (table.name === 'borrows') {
            if ('completed' in values) {
              if (typeof values.completed !== 'boolean')
                throw new DomainError('INVALID_INPUT', 400);
              set('completed', values.completed);
            }
            if ('receipt' in values) {
              const receipt = feedbackSchema.parse({
                action: 'complete',
                receipt: values.receipt,
              }).receipt;
              const reviewed = assessText(receipt);
              set('receipt', receipt);
              set('review_flags', reviewed.reviewFlags, true);
              if (['pending', 'published'].includes(String(before!.status)))
                set('status', receipt ? reviewed.status : 'pending');
            }
            bump();
          } else if (table.name === 'sessions') {
            const profile = profileSchema.parse(values.profile);
            if (reviewFlags(JSON.stringify(profile)).length)
              throw new DomainError('CONTENT_REQUIRES_REVIEW', 400);
            set('profile', profile, true);
          } else if (table.name === 'reports') {
            set('reason', reportSchema.parse({ reason: values.reason }).reason);
          } else if (table.name === 'site_controls') {
            set('config', siteConfigSchema.parse(values.config), true);
            bump();
          } else throw new DomainError('READ_ONLY_TABLE', 403);
          if (!updates.length) throw new DomainError('INVALID_INPUT', 400);
          if (input.operation === 'update')
            set(
              'provenance',
              {
                ...object(before!.provenance),
                adminEdited: true,
                editedAt: Date.now(),
              },
              true,
            );
          const [row] = await tx.execute(
            sql`update ${tableSql(table)} set ${sql.join(updates, sql`, `)} where ${where} returning to_jsonb(${sql.identifier(table.name)}) as data`,
          );
          after = row!.data as Record<string, unknown>;
        }
        await tx
          .insert(adminAudit)
          .values(
            auditEntry(
              actor.username,
              `database.${input.operation}`,
              table.id,
              String(after?.id ?? JSON.stringify(input.key)),
              redact(before),
              redact(after),
              input.reason,
            ),
          );
      });
    },
  };
}
