import { sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import {
  contributionSchema,
  contentTopics,
  profileSchema,
  feedbackSchema,
  reportSchema,
  idSchema,
  statusSchema,
  kindSchema,
  contentLocaleSchema,
} from '@snh/contracts';
import { usernameSchema, accountEmailSchema } from '@snh/contracts/account';
import {
  siteConfigSchema,
  databaseMutationSchema,
  databaseQuerySchema,
  databaseGeoSchema,
  type DatabaseTable,
  type DatabaseRelation,
  type DatabaseRow,
  type RecordProvenance,
  type DatabaseMutation,
  type DatabaseImpact,
} from '@snh/contracts/admin';
import { DomainError } from '@snh/domain/errors';
import { assessContribution, assessText, reviewFlags, publicOrigin, resolveContentLocale } from '@snh/domain';
import { auditEntry, canAdmin, type AdminRepository } from '@snh/domain/admin';
import { adminAudit, tags, relayWorkspace } from './schema';
import { eraseRelayAccount } from '@snh/domain/relay';
import { eq } from 'drizzle-orm';
import { assertApprovedTags, tagLinks } from '@snh/domain/tags';
import { provenanceSql } from './provenance';
import { postgresCanvasIdentity } from './canvas-identity';

type Policy = {
  title: string;
  description: string;
  warning: string;
  fields?: string[];
  insert?: boolean;
  delete?: boolean;
};
const policies: Record<string, Policy> = {
  shared_canvas: {
    title: '一起画 · 状态与限制',
    description: '全站公共画布的版本、开关与操作限制。',
    warning:
      '请使用“一起画”专页冻结、关闭、保存和恢复；直接改版本会破坏实时同步。整站备份包含此表。',
  },
  canvas_objects: {
    title: '一起画 · 作品',
    description: '公共画布上的笔迹、便签、摆件及删除标记。',
    warning:
      '请从“一起画”管理页修改或擦除。删除标记用于断线补齐，不能直接删除数据库行。',
  },
  canvas_snapshots: {
    title: '一起画 · 快照',
    description: '最近八份站长保存的完整画布快照。',
    warning: '请从“一起画”专页保存、下载和恢复。恢复前会自动保存当前画布。',
  },
  daily_habitats: {
    title: '每日扭蛋与小伙伴',
    description:
      '每个账号每天的陪伴位、伙伴种类、状态和场景碎片。与小记正文分开自动保存，删除小记不会删除伙伴。',
    warning:
      '修改 state 会影响当天小伙伴与场景。保留 generation 和成员 ID；注销账号会一并删除，整站备份包含此表。',
    fields: ['state'],
    delete: true,
  },
  journal_entries: {
    title: '心情小记（私人）',
    description:
      '每个账号每天一份：心情、精力、天气、活动、短句、贴纸和涂鸦。只有本人和站长可见，不参与公开投稿或审核。',
    warning:
      '请在左侧“心情小记”管理记录。删除账号会永久删除该账号的全部小记，包括选择保留匿名投稿的情况；其他人的小记不受影响。整站备份包含此表。',
  },
  relay_workspace: {
    title: '下一句接力',
    description: '接龙故事、段落、独占任务、参与状态和接力设置。',
    warning:
      '此表由接力事务维护，请从“下一句接力”审核、编辑正文、调整设置、收回任务或删除故事。整站备份包含此表。',
  },
  tags: {
    title: '全站标签',
    description:
      '全站共用的心情、类别和受众标签，独立保存，不关联任何访客。包含预设、用户提议和后台添加。',
    warning:
      '此表只读。请使用左侧“标签管理”审核、添加、编辑、隐藏或删除标签；标识不可改，预设标签不能删除，已使用标签隐藏后不会删除投稿。',
  },
  sessions: {
    title: '数据身份（匿名 / 账号）',
    description:
      '浏览器保存的匿名身份，不是人数统计。同一个人使用不同浏览器、无痕窗口、清除 Cookie 或进行浏览器测试，都可能产生新身份。投稿、回执、举报通过它找到所属用户。',
    warning:
      '可修改个人资料和国家/省级地区。删除前可选择保留投稿（解除归属）或连同投稿删除；身份的互动、回执、举报和登录会被清除。有关联账号时不能只删身份；请从账号表删除。身份 ID、凭据和合并指向由系统维护。',
    fields: ['profile', 'geo'],
    delete: true,
  },
  content: {
    title: '投稿内容',
    description:
      '四个模块的投稿及演示内容。payload 保存标题、正文和筛选条件；owner_id 为空表示没有关联访客。',
    warning:
      '正文修改后重新自动审核；已经隐藏、拒绝或删除的内容不会因正文编辑自动公开。可调整状态、归属、模块、语言和公开时间；设为公开代表管理员确认。删除仅放入回收站，关联回执、举报保留。种子标记、编号、创建时间和审核原因由系统维护。',
    fields: ['payload', 'owner_id', 'status', 'kind', 'locale', 'available_at'],
    insert: true,
    delete: true,
  },
  accounts: {
    title: '注册账号',
    description:
      '用户名、联系邮箱、密码哈希和绑定的数据身份。可用“新增记录”创建账号，正常注册显示注册账号，后台创建显示后台添加。邮箱无法用于验证。投稿仍在原有表中。',
    warning:
      '可修改用户名、联系邮箱；密码通过单独的重设入口更改，旧密码不可还原。删除可只移除账号并保留匿名数据身份，或连同身份及投稿删除。密码、恢复码哈希和身份绑定由系统维护。',
    fields: ['username', 'email'],
    delete: true,
  },
  auth_sessions: {
    title: '用户登录会话',
    description: '独立于匿名凭据的账号登录设备，最长30天。',
    warning:
      '可删除以撤销该设备的登录；不会删除账号或任何投稿。登录令牌和有效期由系统维护。',
    delete: true,
  },
  receipts: {
    title: '文字回执',
    description:
      '关联互动 borrows.id；一个互动可保留多份不同回执，合并账号不会覆盖原文字。',
    warning:
      '正文修改后重新审核。删除放入回收站；彻底删除只移除回执，保留原互动。',
    fields: ['body', 'status'],
    delete: true,
  },
  borrows: {
    title: '用户互动',
    description:
      '每个数据身份对每条投稿最多一条互动；文字回执独立存于 receipts 表。',
    warning:
      '可修正完成状态。删除互动会同时彻底删除它的所有文字回执，但不会删除原投稿或用户。旧 receipt/status 为兼容列，不再代表回执。',
    fields: ['completed'],
    delete: true,
  },
  reports: {
    title: '举报记录',
    description:
      '由投稿 ID 和举报者身份 ID 共同标识一条举报。处理状态与处理时间由举报工作台维护。',
    warning:
      '可修改举报原因和处理状态。删除将彻底清除此举报；不会隐藏投稿或删除举报者。关联 ID、不同原因的合并快照和处理时间由系统维护。',
    fields: ['reason', 'resolution'],
    delete: true,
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
  user_id: '关联统一数据身份 sessions.id，注册与匿名投稿共用此归属。',
  account_id: '关联账号 accounts.id。',
  borrow_id: '关联互动 borrows.id；互动删除会级联移除此回执。',
  username:
    '账号登录名，3–24个英文字母/数字及 _.-；自动转成小写，不能与已有账号重复。',
  email: '供管理员联系使用，无法用于验证、登录或密码恢复。',
  device: '设备概况，不保存原始浏览器标识或完整IP。',
  last_seen_at: '最近活跃时间，Unix毫秒。',
  updated_at: '最近更新时间，Unix毫秒。',
  merged_into_id: '匿名身份合并后的目标身份；旧身份停用，仅用于避免重复合并。',
  origin_snapshot: '合并前展示地区快照，防止合并后改变原投稿的来源。',
  reason_details: '身份合并时保留的不同举报原因。',
  body: '回执正文，最多180字。',
  password_changed_at: '最近修改密码的时间。',
  id: '主键：本行永久标识，由系统生成，不可修改。',
  owner_id:
    '投稿所属统一数据身份 sessions.id；可填写仍有效的身份 ID 或 null 解除归属。改归属不会转移已有互动、回执和举报。',
  session_id: '关联 sessions.id，标识这条记录所属的访客。',
  content_id: '关联 content.id，标识对应的投稿。',
  created_at: '创建时间，Unix 毫秒；由系统维护。',
  expires_at: '有效期，Unix 毫秒；访客身份的旧有效期字段不再用于自动删除身份。',
  available_at: '开始展示的时间，Unix 毫秒；延迟信件在此时间前不可发现。',
  token_hash: '凭据的不可逆哈希，隐藏且禁止编辑。',
  credential_version: '管理员凭据版本校验值，隐藏且禁止编辑。',
  version: '并发版本，保存时自动递增；不可手动指定。',
  kind: '投稿模块（borrow / found / patch / letter）或凭据用途（browser / recovery）。',
  locale:
    '内容语言：zh 中文、en 英文、ja 日文、ko 韩文、other 其他。新增默认自动识别；改动标题、正文或困扰后自动重新识别，也可明确指定语言或选 auto 自动识别。界面语言不决定投稿语言。',
  status:
    '审核状态：pending 待审、published 公开、rejected 拒绝、hidden 隐藏、deleted 回收站。',
  scope: '标签分类：mood心情、category展厅类别、condition信件受众。',
  value: '固定标签标识；投稿用此标识关联。改显示名不会更改此值。',
  label: '标签显示名称，最多24字。',
  normalized:
    '去除全半角、大小写、空格和标点差异后的名称，用于去重；系统生成。',
  translations:
    '四语显示名：zh中文、en英文、ja日文、ko韩文。未填写的语言显示原名称。',
  aliases: '同义别名，管理员统一维护；用于搜索和分类匹配。',
  payload:
    '内容 JSON。可修改 title 标题、body 正文、bug 困扰、moods 心情、category 类别、minutes 分钟、cost 花费、energy 精力、outdoors 户外、condition 条件。seed 演示标记、topics 归类及 reviewFlags 审核结果由系统维护。',
  profile:
    '个人资料 JSON：origin 的 mode 为 auto/custom/hidden、label 为自定义地区（≤40字）；terms 和 termLinks 是旧版兼容字段，不再用于全站标签管理。',
  geo: '国家和省级地区 JSON：country 为两位国家代码、region 为地区名；不含完整 IP。修改会影响使用自动地区的展示。',
  completed: '是否已完成这次借用或互动；布尔值 true / false。',
  receipt: '用户完成后的回执，最多180字，空字符串表示没有回执。',
  review_flags: '自动审核原因列表，由服务器计算。',
  reason:
    '举报分类 harmful有害内容 / spam推广 / private隐私 / other其他；审计表中此字段为操作原因。',
  resolution: '举报处理结果：open 未处理、resolved 已处理。',
  resolved_at: '举报处理时间，Unix 毫秒；未处理时为空。',
  actor: '执行操作的管理员；会话表内还包含账户 ID 和角色。',
  action: '操作类型，例如 approve 通过、database.update 数据编辑。',
  target:
    '标签表中表示关联的同类预设主题，空值表示独立标签；审计表中表示操作对象类型或数据表名。',
  target_id: '操作对象标识；移入回收站保留，彻底删除时清除相关记录。',
  before: '操作前的数据快照，敏感字段隐藏。',
  after: '操作后的数据快照，敏感字段隐藏。',
  config:
    '运营设置 JSON：readOnly（只读）、submissions（允许投稿）、sameLanguagePercent（优先当前界面语言的抽取概率，0–100 整数，默认 80），及 modules 中各模块的 enabled/submissions。未知字段或错误类型会被服务器拒绝。',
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
type QueryDb = Pick<PostgresJsDatabase, 'execute'>;
const recycleTables = ['public.content', 'public.receipts'];
function rowKeys(table: DatabaseTable) {
  // The physical primary key is a secret login token. Use its unique public ID instead.
  return table.id === 'public.auth_sessions'
    ? table.columns.filter((column) => column.name === 'id')
    : table.columns.filter((column) => column.primary && !column.secret);
}
function identitySql(table: DatabaseTable): SQL {
  if (['public.journal_entries', 'public.daily_habitats'].includes(table.id))
    return sql`(select jsonb_build_object('kind','account','username',a.username) from public.accounts a where a.id=t.account_id)`;
  if (table.id === 'public.accounts')
    return sql`jsonb_build_object('kind','account','username',t.username)`;
  if (table.id === 'public.auth_sessions')
    return sql`(select jsonb_build_object('kind','account','username',a.username) from public.accounts a where a.id=t.account_id)`;
  const owner =
    table.id === 'public.sessions'
      ? sql`t.id`
      : table.id === 'public.content'
        ? sql`t.owner_id`
        : ['public.borrows', 'public.reports'].includes(table.id)
          ? sql`t.session_id`
          : table.id === 'public.receipts'
            ? sql`(select b.session_id from public.borrows b where b.id=t.borrow_id)`
            : undefined;
  if (!owner) return sql`null::jsonb`;
  return sql`case when ${owner} is null then null else coalesce((select jsonb_build_object('kind','account','username',a.username) from public.accounts a where a.user_id=${owner}),jsonb_build_object('kind','anonymous')) end`;
}
function rowWhere(table: DatabaseTable, input: DatabaseMutation) {
  const pk = rowKeys(table);
  if (!pk.length || Object.keys(input.key).length !== pk.length)
    throw new DomainError('INVALID_INPUT', 400);
  return sql.join(
    pk.map((column) => {
      const value = input.key[column.name];
      if (column.type === 'uuid') idSchema.parse(value);
      else if (table.name !== 'site_controls' || value !== 1)
        throw new DomainError('PROTECTED_FIELD', 403);
      return sql`${sql.identifier(column.name)}=${value}`;
    }),
    sql` and `,
  );
}
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)]),
    );
  return value;
}
async function digest(value: unknown) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(canonical(value))),
  );
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
const idList = (ids: string[]) =>
  ids.length
    ? sql`(${sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})`
    : sql`(null::uuid)`;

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
  function assertOperation(table: DatabaseTable, input: DatabaseMutation) {
    if (
      (input.operation === 'restore' && !recycleTables.includes(table.id)) ||
      !table[
        input.operation === 'insert'
          ? 'insert'
          : input.operation === 'update'
            ? 'update'
            : 'delete'
      ]
    )
      throw new DomainError('READ_ONLY_TABLE', 403);
  }
  async function readRecord(
    tx: QueryDb,
    table: DatabaseTable,
    input: DatabaseMutation,
    lock = false,
  ) {
    const [row] = await tx.execute(
      sql`select to_jsonb(t) as data, t.xmin::text as revision from ${tableSql(table)} t where ${rowWhere(table, input)} ${lock ? sql`for update` : sql``}`,
    );
    if (!row) throw new DomainError('NOT_FOUND', 404);
    if (String(row.revision) !== input.revision)
      throw new DomainError('VERSION_CONFLICT', 409);
    return row.data as Record<string, unknown>;
  }
  async function relatedIds(
    tx: QueryDb,
    name: string,
    condition: SQL,
    lock: boolean,
  ) {
    const rows = await tx.execute(
      sql`select id::text from public.${sql.identifier(name)} where ${condition} order by id ${lock ? sql`for update` : sql``}`,
    );
    return rows.map((row) => String(row.id));
  }
  async function buildImpact(
    tx: QueryDb,
    table: DatabaseTable,
    input: DatabaseMutation,
    before: Record<string, unknown> | null,
    lock = false,
  ) {
    const effects: DatabaseImpact['effects'] = [];
    const preserved: string[] = [];
    const messages: string[] = [];
    let identities: string[] = [];
    let detached: { id: string; origin: unknown }[] = [];
    const erasedIds: string[] = [];
    const add = (
      name: string,
      count: number,
      action: DatabaseImpact['effects'][number]['action'],
    ) => {
      if (count)
        effects.push({
          table: `public.${name}`,
          title: policies[name]!.title,
          count,
          action,
        });
    };
    if (input.operation === 'delete' && !recycleTables.includes(table.id)) {
      messages.push(
        '本次是永久删除，无法从回收站恢复。提交前会重新检查关联数量，数据变化后需要重新预览。',
      );
      if (table.name === 'accounts' && input.deletionMode === 'keep') {
        messages.push(
          '接力任务会收回，接力段落保留并解除账号关联；私人心情小记将永久删除，不能保留为匿名记录。',
        );
        const logins = await relatedIds(
          tx,
          'auth_sessions',
          sql`account_id=${before!.id}`,
          lock,
        );
        add('accounts', 1, 'delete');
        const notes = await relatedIds(
          tx,
          'journal_entries',
          sql`account_id=${before!.id}`,
          lock,
        );
        add('journal_entries', notes.length, 'delete');
        erasedIds.push(...notes);
        const habitats = await relatedIds(
          tx,
          'daily_habitats',
          sql`account_id=${before!.id}`,
          lock,
        );
        add('daily_habitats', habitats.length, 'delete');
        erasedIds.push(...habitats);
        add('auth_sessions', logins.length, 'delete');
        erasedIds.push(String(before!.id), ...logins);
        preserved.push(
          '原数据身份、所有投稿、互动、回执和举报；其他账号和其他用户的登录。',
          '一起画的作品和快照随原数据身份保留。',
        );
        messages.push(
          '删除用户名、联系邮箱和登录凭据，撤销该账号所有设备登录。数据保留在原身份中；账号删除后无法再使用旧用户名和密码取回。',
        );
      } else if (table.name === 'sessions' || table.name === 'accounts') {
        if (table.name === 'accounts')
          messages.push(
            '接力任务会收回；选择连带删除时，抹去该账号的接力正文并保留占位，其他人的后续段落不会删除。',
          );
        const root = String(
          table.name === 'accounts' ? before!.user_id : before!.id,
        );
        const identityRows =
          await tx.execute(sql`with recursive identities(id) as (
          select id from public.sessions where id=${root}::uuid
          union select s.id from public.sessions s join identities i on s.merged_into_id=i.id
        ) select s.id::text, s.profile, s.geo from public.sessions s join identities i on s.id=i.id order by s.id ${lock ? sql`for update of s` : sql``}`);
        identities = identityRows.map((row) => String(row.id));
        const identityList = idList(identities);
        const associatedAccounts = await relatedIds(
          tx,
          'accounts',
          sql`user_id in ${identityList}`,
          lock,
        );
        if (table.name === 'sessions' && associatedAccounts.length)
          throw new DomainError('IDENTITY_HAS_ACCOUNT', 409);
        const owned = await tx.execute(
          sql`select c.id::text, c.owner_id::text, c.payload from public.content c where c.owner_id in ${identityList} order by c.id ${lock ? sql`for update` : sql``}`,
        );
        const ownedIds = owned.map((row) => String(row.id));
        const cascade = input.deletionMode === 'cascade';
        // Canvas writers lock the singleton first, so use the same lock order.
        if (lock)
          await tx.execute(
            sql`select id from public.shared_canvas where id=1 for update`,
          );
        const canvasIds = await relatedIds(
          tx,
          'canvas_objects',
          sql`owner_id in ${identityList}`,
          lock,
        );
        const canvasBackups =
          await tx.execute(sql`select id::text from public.canvas_snapshots where exists(
          select 1 from jsonb_array_elements(objects) item where (item->>'ownerId')::uuid in ${identityList}
        ) order by id ${lock ? sql`for update` : sql``}`);
        add('canvas_objects', canvasIds.length, 'update');
        add('canvas_snapshots', canvasBackups.length, 'update');
        if (canvasIds.length || canvasBackups.length)
          messages.push(
            cascade
              ? '一起画中该身份的作品会删除，正文会抹除，保存过的画布快照也同步移除这些作品；其他人的画布作品不受影响。'
              : '一起画的作品和画布快照保留，解除作者归属；删除身份后不能再作为原作者修改或擦除。',
          );
        if (!cascade)
          detached = owned.map((row) => {
            const identity = identityRows.find(
              (item) => item.id === row.owner_id,
            )!;
            return {
              id: String(row.id),
              origin:
                publicOrigin(
                  profileSchema.parse(identity.profile),
                  object(identity.geo),
                ) ?? null,
            };
          });
        const interactionCondition = cascade
          ? sql`session_id in ${identityList} or content_id in ${idList(ownedIds)}`
          : sql`session_id in ${identityList}`;
        const interactionIds = await relatedIds(
          tx,
          'borrows',
          interactionCondition,
          lock,
        );
        const receiptIds = await relatedIds(
          tx,
          'receipts',
          sql`borrow_id in ${idList(interactionIds)}`,
          lock,
        );
        const reportCondition = cascade
          ? sql`session_id in ${identityList} or content_id in ${idList(ownedIds)}`
          : sql`session_id in ${identityList}`;
        const reportRows = await tx.execute(
          sql`select content_id::text, session_id::text from public.reports where ${reportCondition} order by content_id,session_id ${lock ? sql`for update` : sql``}`,
        );
        const loginIds = await relatedIds(
          tx,
          'auth_sessions',
          sql`account_id in ${idList(associatedAccounts)}`,
          lock,
        );
        const credentialRows = await tx.execute(
          sql`select token_hash from public.credentials where session_id in ${identityList} ${lock ? sql`for update` : sql``}`,
        );
        add('sessions', identities.length, 'delete');
        add('accounts', associatedAccounts.length, 'delete');
        const notes = await relatedIds(
          tx,
          'journal_entries',
          sql`account_id in ${idList(associatedAccounts)}`,
          lock,
        );
        add('journal_entries', notes.length, 'delete');
        erasedIds.push(...notes);
        const habitats = await relatedIds(
          tx,
          'daily_habitats',
          sql`account_id in ${idList(associatedAccounts)}`,
          lock,
        );
        add('daily_habitats', habitats.length, 'delete');
        erasedIds.push(...habitats);
        add('auth_sessions', loginIds.length, 'delete');
        add('credentials', credentialRows.length, 'delete');
        add('content', ownedIds.length, cascade ? 'delete' : 'update');
        add('borrows', interactionIds.length, 'delete');
        add('receipts', receiptIds.length, 'delete');
        add('reports', reportRows.length, 'delete');
        erasedIds.push(
          ...identities,
          ...associatedAccounts,
          ...loginIds,
          ...interactionIds,
          ...receiptIds,
          ...(cascade ? ownedIds : []),
        );
        messages.push(
          '移除身份及它的已合并旧身份、浏览器/恢复凭据，以及该身份的互动、文字回执和举报。',
        );
        if (cascade) {
          messages.push(
            '其投稿会永久删除；其他用户对这些投稿的互动、回执和举报也一起删除。',
          );
          preserved.push(
            '其他用户的账号、身份、投稿，以及与此次投稿无关的互动。',
          );
        } else {
          messages.push(
            '投稿解除用户归属，并保留原公开地区。其他用户对这些保留投稿的互动和举报继续存在。',
          );
          preserved.push(
            '投稿正文、状态、时间与公开地区；其他用户的数据和对这些投稿的互动。',
          );
        }
      } else if (table.name === 'borrows') {
        const receipts = await relatedIds(
          tx,
          'receipts',
          sql`borrow_id=${before!.id}`,
          lock,
        );
        add('borrows', 1, 'delete');
        add('receipts', receipts.length, 'delete');
        erasedIds.push(String(before!.id), ...receipts);
        messages.push(
          '与此互动关联的所有文字回执（包含回收站内的回执）将一起永久删除。',
        );
        preserved.push('原投稿、数据身份/账号、举报及其他用户互动。');
      } else if (table.name === 'reports') {
        add('reports', 1, 'delete');
        messages.push(
          '删除这一条举报及其合并的原因记录；不会自动隐藏或恢复投稿。',
        );
        preserved.push('原投稿、举报者账号和互动。');
      } else if (table.name === 'auth_sessions') {
        add('auth_sessions', 1, 'delete');
        erasedIds.push(String(before!.id));
        messages.push('该设备下次请求时需要重新登录。');
        preserved.push('账号、投稿、互动和其他设备登录。');
      }
    } else {
      add(
        table.name,
        1,
        input.operation === 'delete' ? 'recycle' : input.operation,
      );
      if (input.operation === 'delete') {
        messages.push('仅放入回收站，尚未永久删除；可以恢复。');
        preserved.push(
          table.name === 'content'
            ? '正文、关联互动、回执和举报。'
            : '回执正文、原互动和原投稿。',
        );
      } else if (table.name === 'content') {
        messages.push(
          '正文会重新自动审核，审核原因保留；修改公开时间、语言或模块会改变投稿的展示与筛选。',
          '新增默认自动识别语言；编辑标题、正文或困扰时，未明确指定语言则重新识别。选择自动识别会按当前全文重算，其他修改保留原语言。',
        );
        if ('status' in input.values && input.values.status !== before?.status)
          messages.push(
            '更改状态会直接改变公开、隐藏或回收站状态；选择公开代表管理员已确认内容。',
          );
        if (
          'owner_id' in input.values &&
          input.values.owner_id !== before?.owner_id
        )
          messages.push(
            '更改归属只转移这一条投稿，不会把旧作者的账号、互动、回执或举报转给新作者。',
          );
        preserved.push('投稿编号和创建时间；已有互动、回执和举报。');
      } else if (table.name === 'receipts') {
        messages.push(
          '正文编辑后重新自动审核；选择新的公开状态代表管理员确认。',
        );
        preserved.push('原互动、投稿、作者身份和创建时间。');
      } else if (table.name === 'accounts') {
        messages.push(
          '用户名修改后，下次登录使用新用户名。联系邮箱无法用于验证、登录或密码恢复。',
        );
        preserved.push('已有设备登录、密码、恢复码、数据身份、投稿和互动。');
      } else if (table.name === 'sessions') {
        messages.push(
          '地区和资料会更新此身份使用自动/自定义地区的展示；已有地区快照不会被覆盖。',
        );
        preserved.push('凭据、账号、投稿归属、互动和举报。');
      } else if (table.name === 'reports') {
        messages.push('处理状态只影响举报工作台，不会自动隐藏或删除投稿。');
        preserved.push('投稿、作者和举报关联。');
      } else if (table.name === 'site_controls') {
        messages.push('设置立即影响全站；不会删除已有投稿或用户数据。');
      }
    }
    const token = await digest({
      table: table.id,
      operation: input.operation,
      key: input.key,
      revision: input.revision,
      values: input.values,
      deletionMode: input.deletionMode,
      effects,
    });
    return {
      impact: { token, effects, preserved, messages },
      identities,
      detached,
      erasedIds,
    };
  }
  function publicRow(
    table: DatabaseTable,
    raw: Record<string, unknown>,
  ): DatabaseRow {
    const values = redact(raw.data) as Record<string, unknown>;
    const key = Object.fromEntries(
      rowKeys(table).map((c) => [c.name, values[c.name] as string | number]),
    );
    return {
      key,
      revision: String(raw.revision),
      values,
      provenance: raw.provenance as RecordProvenance,
      ...(raw.identity
        ? { identity: raw.identity as DatabaseRow['identity'] }
        : {}),
    };
  }
  return {
    async impact(id, rawInput) {
      const input = databaseMutationSchema.parse(rawInput),
        table = await findTable(id);
      assertOperation(table, input);
      return db.transaction(async (tx) => {
        await tx.execute(
          sql`set transaction isolation level repeatable read, read only`,
        );
        await tx.execute(sql`set local statement_timeout = '4000ms'`);
        const before =
          input.operation === 'insert'
            ? null
            : await readRecord(tx, table, input);
        return (await buildImpact(tx, table, input, before)).impact;
      });
    },
    async resetPassword(actor, id, revision, passwordHash) {
      canAdmin(actor, 'database');
      idSchema.parse(id);
      if (
        !/^\d{1,20}$/.test(revision) ||
        !passwordHash.startsWith('$argon2id$') ||
        passwordHash.length < 40 ||
        passwordHash.length > 500
      )
        throw new DomainError('INVALID_INPUT', 400);
      const table = await findTable('public.accounts');
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local statement_timeout = '4000ms'`);
        await tx.execute(sql`set local lock_timeout = '2000ms'`);
        const before = await readRecord(
          tx,
          table,
          databaseMutationSchema.parse({
            operation: 'update',
            key: { id },
            revision,
          }),
          true,
        );
        const logins = await relatedIds(
          tx,
          'auth_sessions',
          sql`account_id=${id}`,
          true,
        );
        const now = Date.now(),
          recoveryHash = await digest({
            unused: crypto.randomUUID(),
            another: crypto.randomUUID(),
          });
        await tx.execute(
          sql`update public.accounts set password_hash=${passwordHash}, recovery_hash=${recoveryHash}, version=version+1, updated_at=${now}, password_changed_at=${now}, recovery_updated_at=${now} where id=${id}`,
        );
        await tx.execute(
          sql`delete from public.auth_sessions where account_id=${id}`,
        );
        await tx.execute(
          sql`delete from public.credentials where session_id=${before.user_id} and kind='recovery'`,
        );
        await tx.insert(adminAudit).values(
          auditEntry(
            actor.username,
            'database.password_reset',
            'public.accounts',
            id,
            { version: before.version },
            {
              version: Number(before.version) + 1,
              loginsRevoked: logins.length,
              recoveryInvalidated: true,
            },
          ),
        );
      });
    },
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
      const primary = rowKeys(table);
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
          sql`select to_jsonb(t) as data, t.xmin::text as revision, ${provenance} as provenance, ${identitySql(table)} as identity from ${tableSql(table)} t where ${search} order by ${order} limit ${q.limit} offset ${(q.page - 1) * q.limit}`,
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
      assertOperation(table, input);
      await db
        .transaction(async (tx) => {
          await tx.execute(sql`set local statement_timeout = '4000ms'`);
          await tx.execute(sql`set local lock_timeout = '2000ms'`);
          let before: Record<string, unknown> | null = null;
          let after: Record<string, unknown> | null;
          let where: SQL = sql`false`;
          if (input.operation !== 'insert') {
            where = rowWhere(table, input);
            before = await readRecord(tx, table, input, true);
          }
          if (
            input.operation === 'delete' &&
            !recycleTables.includes(table.id)
          ) {
            rejectFields(input.values, []);
            const plan = await buildImpact(tx, table, input, before, true);
            if (!input.impactToken || input.impactToken !== plan.impact.token)
              throw new DomainError('IMPACT_CHANGED', 409);
            if (table.name === 'accounts') {
              const [relay] = await tx
                .select()
                .from(relayWorkspace)
                .where(eq(relayWorkspace.id, 1))
                .for('update');
              if (relay) {
                eraseRelayAccount(
                  relay.state,
                  String(before!.id),
                  input.deletionMode !== 'keep',
                );
                await tx
                  .update(relayWorkspace)
                  .set({ state: relay.state })
                  .where(eq(relayWorkspace.id, 1));
              }
            }
            // Remove old content/account snapshots, rather than archiving permanently deleted data again.
            const erased = [...plan.erasedIds, JSON.stringify(input.key)];
            await tx.execute(
              sql`delete from public.admin_audit a where exists(select 1 from unnest(array[${sql.join(
                erased.map((value) => sql`${value}`),
                sql`, `,
              )}]::text[]) erased(id) where strpos(concat_ws(' ',a.target_id,a.before::text,a.after::text,a.reason),erased.id)>0)`,
            );
            for (const post of plan.detached) {
              await tx.execute(
                sql`update public.content set owner_id=null, payload=case when payload ? 'originSnapshot' then payload else payload || jsonb_build_object('originSnapshot',${JSON.stringify(post.origin)}::jsonb) end,version=version+1,provenance=provenance || ${JSON.stringify({ adminEdited: true, editedAt: Date.now() })}::jsonb where id=${post.id}`,
              );
            }
            for (const identity of plan.identities)
              await postgresCanvasIdentity(
                tx,
                identity,
                undefined,
                input.deletionMode !== 'cascade',
              );
            if (plan.identities.length)
              await tx.execute(
                sql`delete from public.sessions where id in ${idList(plan.identities)}`,
              );
            else
              await tx.execute(
                sql`delete from ${tableSql(table)} where ${where}`,
              );
            // The event contains only counts and the operation, never deleted personal data or text.
            await tx
              .insert(adminAudit)
              .values(
                auditEntry(
                  actor.username,
                  'database.delete',
                  table.id,
                  null,
                  null,
                  { permanent: true, effects: plan.impact.effects },
                  input.reason,
                ),
              );
            return;
          }
          if (
            input.impactToken &&
            (await buildImpact(tx, table, input, before)).impact.token !==
              input.impactToken
          )
            throw new DomainError('IMPACT_CHANGED', 409);
          if (input.operation === 'insert') {
            if (table.id !== 'public.content')
              throw new DomainError('READ_ONLY_TABLE', 403);
            const requestedLocale = input.values.locale;
            const contribution = contributionSchema.parse({
              ...input.values,
              locale: requestedLocale === 'auto' ? undefined : requestedLocale,
            });
            const {
              website: _website,
              delayDays,
              kind,
              locale,
              ...payload
            } = {
              ...contribution,
              locale: resolveContentLocale(
                contribution,
                requestedLocale === undefined || requestedLocale === 'auto'
                  ? 'auto'
                  : contribution.locale,
              ),
            };
            const publishedTags = await tx
              .select()
              .from(tags)
              .where(sql`${tags.status} = 'published'`);
            assertApprovedTags({ ...payload, kind }, publishedTags);
            const reviewed = assessContribution({ ...payload });
            const record = {
              ...payload,
              seed: false,
              topics: contentTopics(payload, tagLinks(publishedTags)),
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
              const patch = 'payload' in values ? object(values.payload) : {};
              rejectFields(patch, writablePayload);
              const old = object(before!.payload);
              const kind =
                'kind' in values
                  ? kindSchema.parse(values.kind)
                  : kindSchema.parse(before!.kind);
              const contribution = contributionSchema.parse({
                ...Object.fromEntries(writablePayload.map((k) => [k, old[k]])),
                ...patch,
                kind,
                locale:
                  values.locale === 'auto'
                    ? undefined
                    : 'locale' in values
                      ? values.locale
                      : before!.locale,
              });
              const textChanged = (['title', 'body', 'bug'] as const).some(
                (key) => key in patch && contribution[key] !== old[key],
              );
              const locale = resolveContentLocale(
                contribution,
                'locale' in values
                  ? values.locale === 'auto'
                    ? 'auto'
                    : contribution.locale
                  : textChanged
                    ? 'auto'
                    : contentLocaleSchema.parse(before!.locale),
              );
              const {
                website: _website,
                delayDays: _delay,
                kind: _kind,
                locale: _locale,
                ...payload
              } = contribution;
              const reviewed = assessContribution(payload);
              const publishedTags = await tx
                .select()
                .from(tags)
                .where(sql`${tags.status} = 'published'`);
              // Preserve existing hidden/legacy tags while checking any changed choices.
              if (
                ['moods', 'category', 'condition'].some(
                  (key) =>
                    key in patch &&
                    JSON.stringify(patch[key]) !== JSON.stringify(old[key]),
                )
              )
                assertApprovedTags({ ...payload, kind }, publishedTags);
              const links = tagLinks(publishedTags);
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
              const statusChanged =
                'status' in values && values.status !== before!.status;
              if ('status' in values) statusSchema.parse(values.status);
              if (statusChanged) set('status', values.status);
              else if (
                ['pending', 'published'].includes(String(before!.status))
              )
                set('status', reviewed.status);
              if ('kind' in values) set('kind', kind);
              if ('locale' in values || textChanged) set('locale', locale);
              if ('available_at' in values) {
                if (
                  typeof values.available_at !== 'number' ||
                  !Number.isSafeInteger(values.available_at) ||
                  values.available_at < 0 ||
                  values.available_at > 8640000000000000
                )
                  throw new DomainError('INVALID_INPUT', 400);
                set('available_at', values.available_at);
              }
              if ('owner_id' in values) {
                if (values.owner_id !== null) {
                  const owner = idSchema.parse(values.owner_id);
                  const [identity] = await tx.execute(
                    sql`select id from public.sessions where id=${owner} and merged_into_id is null for key share`,
                  );
                  if (!identity) throw new DomainError('INVALID_OWNER', 400);
                }
                set('owner_id', values.owner_id);
              }
              bump();
            } else if (table.name === 'borrows') {
              if ('completed' in values) {
                if (typeof values.completed !== 'boolean')
                  throw new DomainError('INVALID_INPUT', 400);
                set('completed', values.completed);
                bump();
              }
            } else if (table.name === 'receipts') {
              if ('body' in values) {
                const body = feedbackSchema.parse({
                  action: 'complete',
                  receipt: values.body,
                }).receipt;
                const reviewed = assessText(body);
                set('body', body);
                set('review_flags', reviewed.reviewFlags, true);
                if (
                  ['published', 'pending'].includes(String(before!.status)) &&
                  !('status' in values && values.status !== before!.status)
                )
                  set('status', body ? reviewed.status : 'pending');
              }
              if ('status' in values) {
                const status = statusSchema.parse(values.status);
                if (status !== before!.status) set('status', status);
                // A status-only no-op is harmless; keep a physical revision and audit.
                else if (!('body' in values)) set('status', status);
              }
              bump();
            } else if (table.name === 'sessions') {
              if ('profile' in values) {
                const profile = profileSchema.parse(values.profile);
                if (reviewFlags(profile.origin.label).length)
                  throw new DomainError('CONTENT_REQUIRES_REVIEW', 400);
                set('profile', profile, true);
              }
              if ('geo' in values) {
                const geo = databaseGeoSchema.parse(values.geo);
                if (reviewFlags(geo.region ?? '').length)
                  throw new DomainError('CONTENT_REQUIRES_REVIEW', 400);
                set('geo', geo, true);
              }
            } else if (table.name === 'accounts') {
              if ('username' in values) {
                const username = usernameSchema.parse(values.username);
                const [duplicate] = await tx.execute(
                  sql`select id from public.accounts where username=${username} and id<>${before!.id}`,
                );
                if (duplicate) throw new DomainError('USERNAME_TAKEN', 409);
                set('username', username);
              }
              if ('email' in values) {
                const email = accountEmailSchema.parse({
                  email: values.email ?? '',
                }).email;
                set('email', email || null);
              }
              // Username/email changes preserve all existing login sessions. xmin protects concurrent edits.
              set('updated_at', Date.now());
            } else if (table.name === 'reports') {
              if ('reason' in values)
                set(
                  'reason',
                  reportSchema.parse({ reason: values.reason }).reason,
                );
              if ('resolution' in values) {
                if (!['open', 'resolved'].includes(String(values.resolution)))
                  throw new DomainError('INVALID_INPUT', 400);
                set('resolution', values.resolution);
                set(
                  'resolved_at',
                  values.resolution === 'resolved' ? Date.now() : null,
                );
              }
            } else if (table.name === 'daily_habitats') {
              const { habitatStateSchema } =
                await import('@snh/contracts/companions');
              set('state', habitatStateSchema.parse(values.state), true);
              set('updated_at', Date.now());
              bump();
            } else if (table.name === 'site_controls') {
              set('config', siteConfigSchema.parse(values.config), true);
              bump();
            } else throw new DomainError('READ_ONLY_TABLE', 403);
            if (!updates.length) throw new DomainError('INVALID_INPUT', 400);
            if (
              input.operation === 'update' &&
              table.columns.some((column) => column.name === 'provenance')
            )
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
        })
        .catch((error: unknown) => {
          const failure = error as { code?: string; cause?: { code?: string } };
          if (
            table.id === 'public.accounts' &&
            (failure.code ?? failure.cause?.code) === '23505'
          )
            throw new DomainError('USERNAME_TAKEN', 409);
          throw error;
        });
    },
  };
}
