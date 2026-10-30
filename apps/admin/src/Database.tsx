import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  DatabaseCatalog,
  DatabaseTable,
  DatabaseRows,
  DatabaseRow,
  DatabaseMutation,
  DatabaseQuery,
  DatabaseImpact,
} from '@snh/contracts/admin';
import { request, explain, AdminError } from './api';
import { SourceBadges, StatusTag } from './DataBadges';
import { Loading } from './AdminUI';
import { routeRelationships } from './database-routes';
import './database.css';
import { AccountCreator } from './AccountCreator';

const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const text = (v: unknown): string =>
  v == null ? 'NULL' : typeof v === 'object' ? JSON.stringify(v) : String(v);
const languageNames: Record<string, string> = {
  auto: '自动识别',
  zh: '中文',
  en: '英文',
  ja: '日文',
  ko: '韩文',
  other: '其他',
};
const payloadFields = [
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
function CellValue({ name, value }: { name: string; value: unknown }) {
  if (name === 'locale' && typeof value === 'string')
    return <span className="db-cell">{languageNames[value] ?? value}</span>;
  if ((name === 'status' || name === 'resolution') && typeof value === 'string')
    return <StatusTag status={value} raw />;
  if (name === 'payload' && value && typeof value === 'object') {
    const payload = value as Record<string, unknown>;
    return (
      <span className="db-content-cell" title={String(payload.body ?? '')}>
        {!!payload.title && <strong>{String(payload.title)}</strong>}
        <span>{String(payload.body ?? '')}</span>
      </span>
    );
  }
  const stamp = Number(value);
  if (
    name.endsWith('_at') &&
    value !== null &&
    Number.isFinite(stamp) &&
    stamp > 0 &&
    stamp < 8640000000000000
  )
    return (
      <span className="db-time" title={String(value)}>
        {new Date(stamp).toLocaleString('zh-CN', { hour12: false })}
        <small>{String(value)}</small>
      </span>
    );
  return <span className="db-cell">{text(value)}</span>;
}
function draftFor(table: DatabaseTable, row: DatabaseRow) {
  return Object.fromEntries(
    table.columns
      .filter((c) => c.editable)
      .map((c) => [
        c.name,
        c.name === 'payload'
          ? Object.fromEntries(
              Object.entries(
                row.values.payload as Record<string, unknown>,
              ).filter(([k]) => payloadFields.includes(k)),
            )
          : row.values[c.name],
      ]),
  );
}
function RelationshipMap({
  data,
  selected,
  onSelect,
}: {
  data: DatabaseCatalog;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const known: Record<string, [number, number]> = {
    sessions: [0, 0],
    content: [1, 0],
    borrows: [2, 0],
    credentials: [0, 1],
    accounts: [0, 2],
    auth_sessions: [0, 3],
    receipts: [2, 2],
    reports: [2, 1],
  };
  const nodes = useMemo(() => {
    let other = 0;
    return data.tables.map((t) => {
      const p = known[t.name] ?? [other % 3, 4 + Math.floor(other++ / 3)];
      return {
        ...t,
        x: 22 + p[0]! * 285,
        y: 20 + p[1]! * 90,
        width: 230,
        height: 70,
      };
    });
  }, [data.tables]);
  const height = Math.max(200, ...nodes.map((n) => n.y + 86));
  const routes = useMemo(
    () =>
      routeRelationships(
        nodes,
        data.relations.map((relation, index) => ({
          key: `${relation.from}-${relation.to}-${relation.columns.join(',')}-${index}`,
          from: relation.from,
          to: relation.to,
        })),
        { width: 860, height },
      ),
    [nodes, data.relations, height],
  );
  return (
    <div
      className="db-map-scroll"
      tabIndex={0}
      aria-label="数据库关系图，可横向滚动"
    >
      <div className="db-map" style={{ height }}>
        <svg width="860" height={height} aria-hidden="true">
          <defs>
            <marker
              id="db-arrow"
              markerWidth="7"
              markerHeight="7"
              refX="7"
              refY="3.5"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0 0 7 3.5 0 7" fill="none" stroke="currentColor" />
            </marker>
          </defs>
          {routes.map((route) => (
            <path
              key={route.key}
              d={route.path}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
              markerEnd="url(#db-arrow)"
            />
          ))}
        </svg>
        {nodes.map((n) => (
          <button
            key={n.id}
            className={`db-node ${selected === n.id ? 'selected' : ''}`}
            style={{ left: n.x, top: n.y }}
            onClick={() => onSelect(n.id)}
            aria-pressed={selected === n.id}
          >
            <strong>
              {n.title} <span>{n.count} 行</span>
            </strong>
            <code>{n.id}</code>
            <small>{n.update ? '部分字段可编辑' : '系统维护 · 只读'}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
export type DatabaseFocus = { table: string; id: string };
export default function Database({ focus }: { focus?: DatabaseFocus }) {
  const [catalog, setCatalog] = useState<DatabaseCatalog>();
  const [selected, setSelected] = useState(focus?.table ?? 'public.content');
  const [refresh, setRefresh] = useState(0),
    [auto, setAuto] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    if (!auto) return;
    const tick = () => {
      if (document.visibilityState === 'visible') setRefresh((n) => n + 1);
    };
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [auto]);
  useEffect(() => {
    const controller = new AbortController();
    request<DatabaseCatalog>('/database', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setCatalog(data);
          setError('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(explain(e));
      });
    return () => controller.abort();
  }, [refresh]);
  return (
    <section className="database-page">
      <div className="db-toolbar">
        <span>PostgreSQL · 表结构与数据</span>
        <label>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          每 15 秒更新
        </label>
        <button onClick={() => setRefresh((n) => n + 1)}>刷新数据库</button>
        {catalog?.tables.some((table) => table.name === 'accounts') && (
          <button onClick={() => setSelected('public.accounts')}>
            管理注册账号
          </button>
        )}
        {catalog?.tables.some((table) => table.name === 'sessions') && (
          <button onClick={() => setSelected('public.sessions')}>
            身份数据
          </button>
        )}
        <small>
          {catalog &&
            `更新于 ${new Date(catalog.updatedAt).toLocaleTimeString()}`}
        </small>
      </div>
      <p className="db-note">
        表结构、主键及身份凭据锁定。修改原因选填；所有改动仍记录在操作记录中。
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!catalog ? (
        <p role="status">正在读取数据库…</p>
      ) : !catalog.available ? (
        <p>当前没有连接 PostgreSQL。连接真实数据库后，此处显示实际的数据表。</p>
      ) : (
        <>
          <details className="db-map-panel" open>
            <summary>
              表关系图 · {catalog.tables.length} 张表（点击表查看数据）
            </summary>
            <RelationshipMap
              data={catalog}
              selected={selected}
              onSelect={setSelected}
            />
            <p className="db-note">
              箭头从引用表指向被引用表。独立表没有数据库外键；审计的 target /
              target_id 仅记录逻辑关联。
            </p>
          </details>
          <div className="db-toolbar">
            <label>
              数据表
              <select
                aria-label="选择数据表"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {catalog.tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} · {t.id} ({t.count})
                  </option>
                ))}
              </select>
            </label>
          </div>
          {catalog.tables.some((t) => t.id === selected) && (
            <TableBrowser
              key={`${selected}:${selected === focus?.table ? focus.id : ''}`}
              table={catalog.tables.find((t) => t.id === selected)!}
              focusId={selected === focus?.table ? focus.id : undefined}
              refresh={refresh}
              onSaved={() => setRefresh((n) => n + 1)}
            />
          )}
          <details className="db-relations">
            <summary>外键详细说明（{catalog.relations.length} 条）</summary>
            <ul>
              {catalog.relations.map((r) => (
                <li key={`${r.from}-${r.columns.join()}`}>
                  <code>
                    {r.from}.{r.columns.join(', ')}
                  </code>{' '}
                  →{' '}
                  <code>
                    {r.to}.{r.references.join(', ')}
                  </code>
                  ；
                  {r.onDelete === 'CASCADE'
                    ? '删除被引用记录可能级联删除引用记录；操作前预览实际数量，并选择允许的保留范围。'
                    : `删除规则 ${r.onDelete}`}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}
function TableBrowser({
  table,
  refresh,
  onSaved,
  focusId,
}: {
  table: DatabaseTable;
  refresh: number;
  onSaved: () => void;
  focusId?: string;
}) {
  const [data, setData] = useState<DatabaseRows>();
  const [page, setPage] = useState(1),
    [query, setQuery] = useState(focusId ?? ''),
    [search, setSearch] = useState(focusId ?? '');
  const openedFocus = useRef(false);
  const [sort, setSort] = useState<DatabaseQuery['sort']>('newest');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const priorities = [
    'status',
    'resolution',
    'username',
    'email',
    'user_id',
    'body',
    'payload',
    'receipt',
    'reason',
    'profile',
    'config',
    'action',
    'provenance',
    'kind',
    'locale',
    'completed',
    'created_at',
    'available_at',
    'resolved_at',
    'expires_at',
  ];
  const displayColumns = table.columns.some(
    (column) => column.name === 'provenance',
  )
    ? table.columns
    : [
        ...table.columns,
        {
          name: 'provenance',
          type: '来源展示信息',
          nullable: false,
          primary: false,
          editable: false,
          secret: false,
          description:
            '服务端计算的来源标记和当前关联身份；这张表没有独立的 provenance 存储列。',
        },
      ];
  const columns = [...displayColumns].sort((a, b) => {
    const rank = (name: string) =>
      priorities.includes(name) ? priorities.indexOf(name) : priorities.length;
    return rank(a.name) - rank(b.name);
  });
  const [selected, setSelected] = useState<DatabaseRow | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<{
    operation: DatabaseMutation['operation'];
    row: DatabaseRow | null;
  } | null>(null);
  const [passwordRow, setPasswordRow] = useState<DatabaseRow | null>(null);
  const recyclable = ['content', 'receipts'].includes(table.name);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    if (selected)
      detailRef.current?.scrollIntoView({
        block: 'start',
        behavior: 'instant',
      });
  }, [selected]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    request<DatabaseRows>(
      `/database/${encodeURIComponent(table.id)}?page=${page}&limit=20&q=${encodeURIComponent(search)}&sort=${sort}`,
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        if (page > 1 && !result.items.length) {
          setPage(Math.max(1, Math.ceil(result.total / 20)));
          return;
        }
        setData(result);
        setError('');
        if (focusId && !openedFocus.current) {
          openedFocus.current = true;
          const row = result.items.find(
            (item) => String(item.key.id) === focusId,
          );
          setSelected(row ?? null);
          if (!row) setNotice('这条记录已不存在，可能已被彻底删除。');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(explain(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [table.id, page, search, sort, refresh, focusId]);
  return (
    <section className="db-table-panel" aria-label={`${table.title}数据`}>
      <header>
        <h2>
          {table.title} <code>{table.id}</code>
        </h2>
        <p>{table.description}</p>
        <p className="db-warning">{table.warning}</p>
      </header>
      <details className="db-fields">
        <summary>字段说明与编辑权限（{table.columns.length} 个字段）</summary>
        <dl>
          {table.columns.map((c) => (
            <div key={c.name}>
              <dt>
                <code>{c.name}</code> · {c.type} {c.primary && ' · 主键'}{' '}
                {c.nullable && ' · 可空'}
                <b>{c.secret ? '已隐藏' : c.editable ? '可编辑' : '只读'}</b>
              </dt>
              <dd>{c.description}</dd>
            </div>
          ))}
        </dl>
      </details>
      <div className="db-toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query);
            setPage(1);
            setSelected(null);
          }}
        >
          <input
            aria-label="搜索数据库记录"
            placeholder="搜索内容、ID 或字段值"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
          />
          <button>搜索</button>
          {search && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearch('');
                setPage(1);
                setSelected(null);
              }}
            >
              查看全部记录
            </button>
          )}
        </form>
        <label>
          排序
          <select
            aria-label="数据库记录排序"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as DatabaseQuery['sort']);
              setPage(1);
              setSelected(null);
            }}
          >
            <option value="newest">
              {table.columns.some((c) => c.name === 'created_at')
                ? '最新创建在前'
                : '默认顺序'}
            </option>
            {table.columns.some((c) => c.name === 'created_at') && (
              <option value="oldest">最早创建在前</option>
            )}
            {table.update && (
              <option value="admin_updated">最近后台修改在前</option>
            )}
            <option value="id_asc">主键升序</option>
            <option value="id_desc">主键降序</option>
            {table.columns.some((c) =>
              ['status', 'resolution'].includes(c.name),
            ) && <option value="status">状态分组（待处理优先）</option>}
          </select>
        </label>
        <span>{data?.total ?? table.count} 行</span>
        {loading && <Loading compact label="正在更新" />}
        <button
          disabled={!table.insert && table.name !== 'accounts'}
          title={
            table.name === 'accounts'
              ? '创建独立注册账号'
              : table.insert
                ? '新增无访客归属的内容，正常自动审核'
                : '此表由系统创建记录'
          }
          onClick={() =>
            table.name === 'accounts'
              ? setCreatingAccount(true)
              : setEditor({ operation: 'insert', row: null })
          }
        >
          新增记录
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
      <div className="source-legend" aria-label="来源标记说明">
        <span>来源：</span>
        <span className="data-tag source-seed">初始内容</span>
        <span className="data-tag source-admin">后台添加</span>
        <span className="data-tag source-user">用户投稿</span>
        <span className="data-tag identity-anonymous">匿名用户</span>
        <span className="data-tag identity-account">注册账号</span>
        <span className="data-tag source-edited">后台修改</span>
        <span>修改标记保留原始来源；仅审核通过不算改写。</span>
      </div>
      <div
        className="db-grid-scroll"
        tabIndex={0}
        aria-label="数据表格，可横向滚动"
      >
        <table className="db-grid">
          <thead>
            <tr>
              <th>操作</th>
              {columns.map((c) => (
                <th key={c.name} title={c.description}>
                  {c.name === 'provenance'
                    ? '来源 / 标记'
                    : c.name === 'payload'
                      ? '标题 / 正文 (payload)'
                      : c.name}
                  {c.primary ? ' [PK]' : c.secret ? ' [隐藏]' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.items.map((r, index) => (
              <tr key={`${JSON.stringify(r.key)}-${index}`}>
                <td>
                  <button onClick={() => setSelected(r)}>查看 / 编辑</button>
                </td>
                {columns.map((c) => (
                  <td key={c.name}>
                    {c.name === 'provenance' && r.provenance ? (
                      <SourceBadges
                        provenance={r.provenance}
                        context={table.name}
                        identity={r.identity}
                      />
                    ) : (
                      <CellValue name={c.name} value={r.values[c.name]} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data?.items.length === 0 && <p className="db-note">没有匹配记录。</p>}
      <div className="db-pagination">
        <button
          disabled={page <= 1 || loading}
          onClick={() => setPage((p) => p - 1)}
        >
          上一页
        </button>
        <span>
          {page} / {Math.max(1, Math.ceil((data?.total ?? 0) / 20))} · 每页20行
        </span>
        <button
          disabled={page * 20 >= (data?.total ?? 0) || loading}
          onClick={() => setPage((p) => p + 1)}
        >
          下一页
        </button>
      </div>
      {selected && (
        <div className="db-row-view" ref={detailRef}>
          <header className="db-toolbar">
            <h3>记录详情</h3>
            {selected.provenance && (
              <SourceBadges
                provenance={selected.provenance}
                context={table.name}
                identity={selected.identity}
              />
            )}
            <button onClick={() => setSelected(null)}>收起</button>
            <button
              disabled={!table.update}
              onClick={() => setEditor({ operation: 'update', row: selected })}
            >
              编辑数据
            </button>
            {table.name === 'accounts' && (
              <button onClick={() => setPasswordRow(selected)}>
                重设用户密码
              </button>
            )}
            {recyclable &&
              table.delete &&
              selected.values.status === 'deleted' && (
                <button
                  onClick={() =>
                    setEditor({ operation: 'restore', row: selected })
                  }
                >
                  恢复发布
                </button>
              )}
            <button
              disabled={!table.delete || selected.values.status === 'deleted'}
              onClick={() => setEditor({ operation: 'delete', row: selected })}
            >
              {recyclable
                ? '移入回收站'
                : table.name === 'auth_sessions'
                  ? '撤销这次登录'
                  : '删除数据'}
            </button>
          </header>
          <p className="db-note">
            这是打开时的快照；保存时校验版本，避免覆盖后来更新的记录。
          </p>
          <dl>
            {columns.map((c) => (
              <div key={c.name}>
                <dt>
                  <strong>{c.name}</strong> · {c.editable ? '可编辑' : '只读'}
                  <small>{c.description}</small>
                </dt>
                <dd>
                  {c.name === 'provenance' && selected.provenance ? (
                    <SourceBadges
                      provenance={selected.provenance}
                      context={table.name}
                      identity={selected.identity}
                    />
                  ) : ['status', 'resolution'].includes(c.name) ? (
                    <StatusTag status={String(selected.values[c.name])} raw />
                  ) : (
                    <pre>{pretty(selected.values[c.name])}</pre>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {editor && (
        <RowEditor
          table={table}
          operation={editor.operation}
          row={editor.row}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setSelected(null);
            setNotice(
              editor.operation === 'restore'
                ? '已恢复发布。'
                : editor.operation === 'delete' && recyclable
                  ? '已移入回收站，可从左侧回收站恢复或彻底删除。'
                  : editor.operation === 'delete'
                    ? '已删除选定数据。'
                    : '已保存。',
            );
            onSaved();
          }}
        />
      )}
      {passwordRow && (
        <PasswordEditor
          row={passwordRow}
          onClose={() => setPasswordRow(null)}
          onSaved={() => {
            setPasswordRow(null);
            setSelected(null);
            setNotice('密码已重设，旧登录和旧账号恢复码已撤销。');
            onSaved();
          }}
        />
      )}
      {creatingAccount && (
        <AccountCreator
          onClose={() => setCreatingAccount(false)}
          onCreated={(id) => {
            setQuery(id);
            setSearch(id);
            setPage(1);
            setSelected(null);
            setNotice('账号已创建。');
            onSaved();
          }}
        />
      )}
    </section>
  );
}
function ImpactSummary({ impact }: { impact: DatabaseImpact }) {
  const actions = {
    delete: '永久删除',
    update: '更新',
    recycle: '移入回收站',
    restore: '恢复',
    insert: '新增',
  };
  return (
    <section className="db-impact" aria-label="本次操作影响">
      <h3>本次操作影响</h3>
      {impact.messages.map((message, i) => (
        <p key={i}>{message}</p>
      ))}
      {impact.effects.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>数据</th>
              <th>数量</th>
              <th>处理方式</th>
            </tr>
          </thead>
          <tbody>
            {impact.effects.map((effect, i) => (
              <tr key={i}>
                <td>
                  {effect.title} <code>{effect.table}</code>
                </td>
                <td>{effect.count}</td>
                <td>{actions[effect.action]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {impact.preserved.length > 0 && (
        <div>
          <strong>保留 / 不受影响</strong>
          <ul>
            {impact.preserved.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
function PasswordEditor({
  row,
  onClose,
  onSaved,
}: {
  row: DatabaseRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function submit() {
    if (password !== repeat) {
      setError('两次输入的密码不一致。');
      return;
    }
    if (!confirmed) {
      setConfirmed(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await request(
        `/accounts/${encodeURIComponent(String(row.key.id))}/password`,
        {
          method: 'POST',
          body: { password, revision: row.revision },
        },
      );
      setPassword('');
      setRepeat('');
      onSaved();
    } catch (error) {
      setError(explain(error));
      setConfirmed(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="db-editor"
      aria-labelledby="db-password-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit();
        }}
      >
        <header>
          <h2 id="db-password-title">
            重设密码 · {String(row.values.username)}
          </h2>
          <button type="button" disabled={busy} onClick={onClose}>
            关闭
          </button>
        </header>
        <p className="db-warning">
          原密码只保存为不可逆哈希，无法查看。这里可单独设置新密码；明文不会写入数据库或操作记录。
        </p>
        <label>
          新密码
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            value={password}
            disabled={busy || confirmed}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          再输入一次
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            value={repeat}
            disabled={busy || confirmed}
            onChange={(event) => setRepeat(event.target.value)}
          />
        </label>
        <label className="db-inline-check">
          <input
            type="checkbox"
            checked={show}
            onChange={(event) => setShow(event.target.checked)}
          />
          显示本次输入的新密码
        </label>
        {confirmed && (
          <section className="db-impact">
            <h3>确认影响</h3>
            <p>
              将撤销该账号在所有设备上的登录，旧密码和旧账号恢复码立即失效。
            </p>
            <p>
              用户名、邮箱、投稿、回执及个人资料保留。修改后用户用新密码登录，并可重新生成恢复码。
            </p>
          </section>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <footer>
          {confirmed && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmed(false)}
            >
              返回修改
            </button>
          )}
          <button type="submit" disabled={busy}>
            {busy ? '重设中…' : confirmed ? '确认重设密码' : '查看影响'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
function RowEditor({
  table,
  row,
  operation,
  onClose,
  onSaved,
}: {
  table: DatabaseTable;
  row: DatabaseRow | null;
  operation: DatabaseMutation['operation'];
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const contentEdit = table.name === 'content' && operation === 'update';
  const recyclable = ['content', 'receipts'].includes(table.name);
  const directAction = operation === 'delete' || operation === 'restore';
  const initial = row
    ? contentEdit
      ? {
          ...(draftFor(table, row).payload as Record<string, unknown>),
          ...Object.fromEntries(
            Object.entries(draftFor(table, row)).filter(
              ([key]) => key !== 'payload',
            ),
          ),
        }
      : draftFor(table, row)
    : {
        kind: 'found',
        locale: 'auto',
        title: '',
        body: '',
        bug: '',
        moods: ['tired'],
        category: 'little',
        minutes: 10,
        cost: 0,
        energy: 'low',
        outdoors: false,
        condition: 'any',
        delayDays: 0,
      };
  const [draft, setDraft] = useState<Record<string, unknown>>(initial);
  const [localeChanged, setLocaleChanged] = useState(false);
  const [json, setJson] = useState(() =>
    Object.fromEntries(
      Object.entries(initial)
        .filter(([, v]) => v !== null && typeof v === 'object')
        .map(([k, v]) => [k, pretty(v)]),
    ),
  );
  const [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [impact, setImpact] = useState<DatabaseImpact | null>(null);
  const [deletionMode, setDeletionMode] = useState<'keep' | 'cascade'>('keep');
  const packed = (values: Record<string, unknown>) =>
    contentEdit
      ? {
          payload: Object.fromEntries(
            Object.entries(values).filter(([key]) =>
              payloadFields.includes(key),
            ),
          ),
          ...Object.fromEntries(
            Object.entries(values).filter(
              ([key]) => !payloadFields.includes(key),
            ),
          ),
        }
      : values;
  const body = (values: Record<string, unknown> = {}) => ({
    operation,
    key: row?.key ?? {},
    revision: row?.revision,
    values: directAction ? {} : packed(values),
    reason,
    deletionMode,
    ...(impact ? { impactToken: impact.token } : {}),
  });
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function save() {
    if ((!preview && !directAction) || !impact || busy) return;
    setBusy(true);
    setError('');
    try {
      await request(`/database/${encodeURIComponent(table.id)}`, {
        method: 'POST',
        body: body(preview ?? {}),
      });
      onSaved();
    } catch (e) {
      setError(
        e instanceof AdminError && e.code === 'VERSION_CONFLICT'
          ? '这条记录已被更新，本次未写入。请关闭编辑，刷新后重新打开记录再修改。'
          : explain(e),
      );
      setPreview(null);
      setImpact(null);
    } finally {
      setBusy(false);
    }
  }
  async function prepare() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const values = directAction
        ? {}
        : {
            ...draft,
            ...Object.fromEntries(
              Object.entries(json).map(([key, value]) => [
                key,
                JSON.parse(value),
              ]),
            ),
          };
      for (const column of table.columns) {
        if (column.nullable && values[column.name] === '')
          values[column.name] = null;
      }
      // An unchanged field is not an instruction to override detection.
      if (contentEdit && !localeChanged) delete values.locale;
      const result = await request<DatabaseImpact>(
        `/database/${encodeURIComponent(table.id)}/preview`,
        {
          method: 'POST',
          body: body(values),
        },
      );
      setPreview(values);
      setImpact(result);
    } catch (error) {
      setError(
        error instanceof SyntaxError
          ? 'JSON 格式不正确，请检查引号、逗号和括号。'
          : explain(error),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="db-editor"
      aria-labelledby="db-editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          if (impact) {
            void save();
            return;
          }
          void prepare();
        }}
      >
        <header>
          <h2 id="db-editor-title">
            {operation === 'insert'
              ? '新增记录'
              : operation === 'delete'
                ? '删除确认'
                : operation === 'restore'
                  ? '恢复确认'
                  : '编辑记录'}{' '}
            · {table.title}
          </h2>
          <button type="button" disabled={busy} onClick={onClose}>
            关闭
          </button>
        </header>
        <p className="db-warning">{table.warning}</p>
        {operation === 'delete' &&
          ['accounts', 'sessions'].includes(table.name) && (
            <fieldset className="db-delete-options" disabled={busy}>
              <legend>关联数据怎么处理</legend>
              <label>
                <input
                  type="radio"
                  name="delete-mode"
                  checked={deletionMode === 'keep'}
                  onChange={() => {
                    setDeletionMode('keep');
                    setImpact(null);
                    setPreview(null);
                  }}
                />
                {table.name === 'accounts'
                  ? '删除账号，保留投稿和互动'
                  : '删除身份，保留其投稿'}
              </label>
              <label>
                <input
                  type="radio"
                  name="delete-mode"
                  checked={deletionMode === 'cascade'}
                  onChange={() => {
                    setDeletionMode('cascade');
                    setImpact(null);
                    setPreview(null);
                  }}
                />
                连同该身份的投稿、互动、回执和举报一起删除
              </label>
            </fieldset>
          )}
        {impact && <ImpactSummary impact={impact} />}
        {directAction ? (
          <div className="deletion-preview">
            <strong>
              {operation === 'restore'
                ? '要恢复的记录'
                : recyclable
                  ? '要移入回收站的记录'
                  : '要删除的记录'}
            </strong>
            <pre>
              {table.name === 'content'
                ? String(
                    (row?.values.payload as Record<string, unknown>)?.title ||
                      (row?.values.payload as Record<string, unknown>)?.body ||
                      '无标题内容',
                  )
                : String(
                    row?.values.username ??
                      row?.values.body ??
                      JSON.stringify(row?.key),
                  )}
            </pre>
            <small>记录键：{text(row?.key.id ?? row?.key)}</small>
            <p>
              {operation === 'restore'
                ? '恢复后状态为已发布，网站会按原有模块和展示时间显示。'
                : recyclable
                  ? '保留原始内容和关联数据，可从查看 / 编辑页面或左侧回收站恢复。'
                  : '这是永久删除。预览会列出关联影响，确认后无法在回收站恢复。'}
            </p>
          </div>
        ) : preview ? (
          <div className="db-change-preview">
            <h3>即将保存的数据</h3>
            {Object.keys(preview).map((k) => (
              <section key={k}>
                <strong>{k}</strong>
                <div>
                  {row && <pre>原值：{pretty(initial[k])}</pre>}
                  <pre>新值：{pretty(preview[k])}</pre>
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="db-edit-fields">
            {Object.entries(draft).map(([key, value]) => (
              <label key={key}>
                <strong>{key}</strong>
                <small>
                  {key === 'locale' && table.name === 'content'
                    ? contentEdit
                      ? '修改标题、正文或问题描述后会重新识别语言；只改其他字段会保留原语言。需要人工指定时，请在这里重新选择。'
                      : '默认按投稿文字自动识别；可以手动指定中文、英文、日文、韩文或其他。'
                    : (table.columns.find((c) => c.name === key)?.description ??
                      (
                        {
                          title: '标题，2–80字',
                          body: '正文，5–1200字',
                          bug: '补丁描述的问题，2–400字；其他模块可空',
                          moods: '心情 ID 数组，例如 ["tired"]',
                          condition: '信件条件，默认 any',
                          category: '分类，默认 little',
                          minutes: '3–60分钟',
                          cost: '0–100',
                          energy: 'low 或 medium',
                          outdoors: '是否需要到户外',
                          delayDays: '信件延迟：0、7、30、90天',
                        } as Record<string, string>
                      )[key])}
                </small>
                {key in json ? (
                  <textarea
                    aria-label={key}
                    rows={
                      ['payload', 'profile', 'config'].includes(key) ? 13 : 3
                    }
                    spellCheck={false}
                    value={json[key]}
                    onChange={(e) =>
                      setJson((j) => ({ ...j, [key]: e.target.value }))
                    }
                  />
                ) : typeof value === 'boolean' ? (
                  <select
                    aria-label={key}
                    value={String(value)}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        [key]: e.target.value === 'true',
                      }))
                    }
                  >
                    <option value="true">是 / true</option>
                    <option value="false">否 / false</option>
                  </select>
                ) : ['kind', 'locale', 'status', 'resolution'].includes(key) ? (
                  <select
                    value={
                      key === 'locale' && contentEdit && !localeChanged
                        ? 'keep'
                        : String(value)
                    }
                    onChange={(e) => {
                      const keepLocale =
                        key === 'locale' && e.target.value === 'keep';
                      if (key === 'locale') setLocaleChanged(!keepLocale);
                      setDraft((d) => ({
                        ...d,
                        [key]: keepLocale ? initial.locale : e.target.value,
                      }));
                    }}
                  >
                    {key === 'locale' && contentEdit && (
                      <option value="keep">
                        当前：
                        {languageNames[String(initial.locale)] ??
                          String(initial.locale)}
                        （改正文时自动识别）
                      </option>
                    )}
                    {(key === 'kind'
                      ? ['found', 'borrow', 'patch', 'letter']
                      : key === 'locale'
                        ? table.name === 'content'
                          ? ['auto', 'zh', 'en', 'ja', 'ko', 'other']
                          : ['zh', 'en', 'ja', 'ko', 'other']
                        : key === 'status'
                          ? [
                              'pending',
                              'published',
                              'rejected',
                              'hidden',
                              'deleted',
                            ]
                          : ['open', 'resolved']
                    ).map((v) => (
                      <option key={v} value={v}>
                        {key === 'locale' ? languageNames[v] : v}
                      </option>
                    ))}
                  </select>
                ) : typeof value === 'number' ? (
                  <input
                    type="number"
                    value={value}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [key]: e.target.valueAsNumber }))
                    }
                    required
                  />
                ) : (
                  <textarea
                    aria-label={key}
                    rows={key === 'body' ? 4 : 2}
                    value={String(value ?? '')}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [key]: e.target.value }))
                    }
                  />
                )}
              </label>
            ))}
          </div>
        )}
        <label>
          修改原因（选填）
          <textarea
            maxLength={300}
            placeholder="可以留空；最多 300 字"
            value={reason}
            disabled={busy}
            onChange={(e) => {
              setReason(e.target.value);
            }}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer>
          {impact && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setImpact(null);
              }}
            >
              返回修改
            </button>
          )}
          <button
            disabled={busy}
            type="submit"
            className={operation === 'delete' ? 'delete-submit' : 'primary'}
          >
            {busy
              ? '处理中…'
              : !impact
                ? '预览变更与影响'
                : operation === 'delete'
                  ? recyclable
                    ? '确认移入回收站'
                    : '确认永久删除'
                  : operation === 'restore'
                    ? '确认恢复发布'
                    : preview
                      ? '确认并写入数据库'
                      : '预览变更'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
