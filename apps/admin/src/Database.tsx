import { useEffect, useRef, useState } from 'react';
import type {
  DatabaseCatalog,
  DatabaseTable,
  DatabaseRows,
  DatabaseRow,
  DatabaseMutation,
  DatabaseQuery,
} from '@snh/contracts/admin';
import { request, explain, AdminError } from './api';
import { SourceBadges, StatusTag } from './DataBadges';
import './database.css';

const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const text = (v: unknown): string =>
  v == null ? 'NULL' : typeof v === 'object' ? JSON.stringify(v) : String(v);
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
  if ((name === 'status' || name === 'resolution') && typeof value === 'string')
    return <StatusTag status={value} raw />;
  if (name === 'payload' && value && typeof value === 'object') {
    const payload = value as Record<string, unknown>;
    return (
      <span className="db-content-cell" title={String(payload.body ?? '')}>
        <strong>{String(payload.title ?? '')}</strong>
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
    reports: [2, 1],
  };
  let other = 0;
  const nodes = data.tables.map((t) => {
    const p = known[t.name] ?? [other % 3, 2 + Math.floor(other++ / 3)];
    return { ...t, x: 22 + p[0]! * 285, y: 20 + p[1]! * 90 };
  });
  const height = Math.max(200, ...nodes.map((n) => n.y + 86));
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
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M0 0 7 3.5 0 7" fill="none" stroke="currentColor" />
            </marker>
          </defs>
          {data.relations.map((r, i) => {
            const a = nodes.find((n) => n.id === r.from),
              b = nodes.find((n) => n.id === r.to);
            if (!a || !b) return null;
            const vertical = a.x === b.x;
            const sx = vertical ? a.x + 115 : a.x,
              sy = vertical ? a.y : a.y + 31 + (i % 3) * 10;
            const ex = vertical ? b.x + 115 : b.x + 230,
              ey = vertical ? b.y + 70 : b.y + 30 + (i % 3) * 6;
            const path = vertical
              ? `M${sx},${sy}L${ex},${ey}`
              : `M${sx},${sy}C${sx - 35},${sy} ${ex + 35},${ey} ${ex},${ey}`;
            return (
              <path
                key={`${r.from}-${r.columns.join()}`}
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                markerEnd="url(#db-arrow)"
              />
            );
          })}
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
export default function Database() {
  const [catalog, setCatalog] = useState<DatabaseCatalog>();
  const [selected, setSelected] = useState('public.content');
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
              key={selected}
              table={catalog.tables.find((t) => t.id === selected)!}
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
                    ? '删除被引用记录会级联删除引用记录，本管理器禁止这种硬删除。'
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
}: {
  table: DatabaseTable;
  refresh: number;
  onSaved: () => void;
}) {
  const [data, setData] = useState<DatabaseRows>();
  const [page, setPage] = useState(1),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState('');
  const [sort, setSort] = useState<DatabaseQuery['sort']>('newest');
  const priorities = [
    'status',
    'resolution',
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
  const columns = [...table.columns].sort((a, b) => {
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
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(explain(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [table.id, page, search, sort, refresh]);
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
        {loading && <small role="status">更新中…</small>}
        <button
          disabled={!table.insert}
          title={
            table.insert
              ? '新增无访客归属的内容，正常自动审核'
              : '此表由系统创建记录'
          }
          onClick={() => setEditor({ operation: 'insert', row: null })}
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
              />
            )}
            <button onClick={() => setSelected(null)}>收起</button>
            <button
              disabled={!table.update}
              onClick={() => setEditor({ operation: 'update', row: selected })}
            >
              编辑数据
            </button>
            {table.delete && selected.values.status === 'deleted' && (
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
              {table.name === 'borrows' ? '删除回执' : '移入回收站'}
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
                  {['status', 'resolution'].includes(c.name) ? (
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
                : editor.operation === 'delete'
                  ? '已移入回收站，可从左侧回收站恢复或彻底删除。'
                  : '已保存。',
            );
            onSaved();
          }}
        />
      )}
    </section>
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
  const directAction = operation === 'delete' || operation === 'restore';
  const initial = row
    ? contentEdit
      ? (draftFor(table, row).payload as Record<string, unknown>)
      : draftFor(table, row)
    : {
        kind: 'found',
        locale: 'zh',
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
  const [json, setJson] = useState(() =>
    Object.fromEntries(
      Object.entries(initial)
        .filter(([, v]) => typeof v === 'object')
        .map(([k, v]) => [k, pretty(v)]),
    ),
  );
  const [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function save() {
    if ((!preview && !directAction) || busy) return;
    setBusy(true);
    setError('');
    try {
      await request(`/database/${encodeURIComponent(table.id)}`, {
        method: 'POST',
        body: {
          operation,
          key: row?.key ?? {},
          revision: row?.revision,
          values: directAction
            ? {}
            : contentEdit
              ? { payload: preview }
              : preview,
          reason,
        },
      });
      onSaved();
    } catch (e) {
      setError(
        e instanceof AdminError && e.code === 'VERSION_CONFLICT'
          ? '这条记录已被更新，本次未写入。请关闭编辑，刷新后重新打开记录再修改。'
          : explain(e),
      );
      setPreview(null);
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
          if (preview || directAction) {
            void save();
            return;
          }
          try {
            setPreview({
              ...draft,
              ...Object.fromEntries(
                Object.entries(json).map(([k, v]) => [k, JSON.parse(v)]),
              ),
            });
          } catch {
            setError('JSON 格式不正确，请检查引号、逗号和括号。');
          }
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
        {directAction ? (
          <div className="deletion-preview">
            <strong>
              {operation === 'restore' ? '要恢复的记录' : '要移入回收站的记录'}
            </strong>
            <pre>
              {table.name === 'borrows'
                ? String(row?.values.receipt || '（没有回执文字）')
                : String(
                    (row?.values.payload as Record<string, unknown>)?.title ??
                      '',
                  )}
            </pre>
            <small>记录 ID：{text(row?.key.id)}</small>
            <p>
              {operation === 'restore'
                ? '恢复后状态为已发布，网站会按原有模块和展示时间显示。'
                : '保留原始内容和关联数据，可从查看 / 编辑页面或左侧回收站恢复。'}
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
                  {table.columns.find((c) => c.name === key)?.description ??
                    (
                      {
                        title: '标题，2–80字',
                        body: '正文，5–600字',
                        bug: '补丁描述的问题，2–120字；其他模块可空',
                        moods: '心情 ID 数组，例如 ["tired"]',
                        condition: '信件条件，默认 any',
                        category: '分类，默认 little',
                        minutes: '3–60分钟',
                        cost: '0–100',
                        energy: 'low 或 medium',
                        outdoors: '是否需要到户外',
                        delayDays: '信件延迟：0、7、30、90天',
                      } as Record<string, string>
                    )[key]}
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
                ) : key === 'kind' || key === 'locale' ? (
                  <select
                    value={String(value)}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [key]: e.target.value }))
                    }
                  >
                    {(key === 'kind'
                      ? ['found', 'borrow', 'patch', 'letter']
                      : ['zh', 'en', 'ja', 'ko']
                    ).map((v) => (
                      <option key={v} value={v}>
                        {v}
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
              setPreview(null);
            }}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer>
          {preview && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setPreview(null)}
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
              ? '保存中…'
              : operation === 'delete'
                ? table.name === 'borrows'
                  ? '确认删除回执'
                  : '确认移入回收站'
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
