import { defaults, queryString, type Filters } from './record-filters';
import { useEffect, useRef, useState } from 'react';
import type {
  AdminAction,
  AdminItem,
  AdminDetail,
  AdminReport,
  Page,
} from '@snh/contracts/admin';
import { request, explain } from './api';
import {
  names,
  languageNames,
  statuses,
  actions,
  allowed,
  labels,
  flags,
  date,
  fullDate,
} from './admin-labels';
import { useData } from './use-admin-data';
import {
  Icon,
  Badge,
  RecordSource,
  authorLabel,
  Empty,
  Loading,
  ErrorMessage,
  Pager,
} from './AdminUI';

export function FilterBar({
  filters,
  setFilters,
  report = false,
  trash = false,
}: {
  filters: Filters;
  setFilters: (v: Filters) => void;
  report?: boolean;
  trash?: boolean;
}) {
  const [search, setSearch] = useState(filters.q);
  const set = (key: keyof Filters, value: string) =>
    setFilters({ ...filters, [key]: value, page: 1 });
  return (
    <div className="filters">
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          set('q', search);
        }}
      >
        <Icon name="search" size={17} />
        <input
          aria-label="搜索关键词或内容 ID"
          placeholder="搜索内容、关键词或 ID"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="submit">搜索</button>
      </form>
      <select
        aria-label="筛选模块"
        value={filters.kind}
        onChange={(e) => set('kind', e.target.value)}
      >
        <option value="">全部模块</option>
        {Object.entries(names).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
      <select
        aria-label="筛选状态"
        disabled={trash}
        value={filters.status}
        onChange={(e) => set('status', e.target.value)}
      >
        <option value="all">全部状态</option>
        {Object.entries(statuses).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
      <details className="more-filters">
        <summary>更多筛选</summary>
        <div className="filter-popover">
          <label>
            开始日期
            <input
              type="date"
              value={filters.from}
              onChange={(e) => set('from', e.target.value)}
            />
          </label>
          <label>
            结束日期
            <input
              type="date"
              min={filters.from || undefined}
              value={filters.to}
              onChange={(e) => set('to', e.target.value)}
            />
          </label>
          {!report && (
            <>
              <label>
                自动提示
                <select
                  value={filters.risk}
                  onChange={(e) => set('risk', e.target.value)}
                >
                  <option value="all">全部内容</option>
                  <option value="flagged">有风险提示</option>
                </select>
              </label>
              <label>
                排序
                <select
                  value={filters.sort}
                  onChange={(e) => set('sort', e.target.value)}
                >
                  <option value="newest">最新优先</option>
                  <option value="oldest">最早优先</option>
                  <option value="reports">举报最多</option>
                  <option value="risk">风险提示最多</option>
                </select>
              </label>
            </>
          )}
          <label>
            举报
            <select
              value={filters.reported}
              onChange={(e) => set('reported', e.target.value)}
            >
              <option value="all">全部</option>
              <option value="open">未处理</option>
              <option value="resolved">已处理</option>
            </select>
          </label>
        </div>
      </details>
      {(filters.q ||
        filters.kind ||
        filters.risk !== 'all' ||
        filters.from ||
        filters.to) && (
        <button
          className="link"
          onClick={() => {
            setSearch('');
            setFilters({
              ...defaults(),
              target: filters.target,
              status: filters.status,
            });
          }}
        >
          清除筛选
        </button>
      )}
    </div>
  );
}

export function Detail({
  detail,
  reason,
  setReason,
  busy,
  onAction,
  onReport,
  onPurge,
  onDatabase,
  onClose,
  move,
}: {
  detail: AdminDetail;
  reason: string;
  setReason: (v: string) => void;
  busy: boolean;
  onAction: (action: AdminAction) => void;
  onReport?: (action: string) => void;
  onPurge?: () => void;
  onDatabase?: (row: AdminItem) => void;
  onClose: () => void;
  move: (step: number) => void;
}) {
  const row = detail.item;
  return (
    <aside className="detail-panel" aria-label="内容详情">
      <div className="detail-header">
        <span>{row.target === 'receipt' ? '回执详情' : '内容详情'}</span>
        <div>
          <button
            className="icon-button"
            onClick={() => move(-1)}
            disabled={busy}
            aria-label="上一条"
          >
            ↑
          </button>
          <button
            className="icon-button"
            onClick={() => move(1)}
            disabled={busy}
            aria-label="下一条"
          >
            ↓
          </button>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="关闭详情"
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      </div>
      <div className="detail-scroll">
        <div className="detail-meta">
          <Badge status={row.status} />
          <span>
            {names[row.kind]} · {languageNames[row.locale]}
          </span>
          {onDatabase && (
            <button disabled={busy} onClick={() => onDatabase(row)}>
              查看数据库
            </button>
          )}
        </div>
        {row.title && <h2>{row.title}</h2>}
        {row.bug && <blockquote>{row.bug}</blockquote>}
        <p className="content-body">{row.body}</p>
        {!!row.flags.length && (
          <div className="risk-flags">
            {row.flags.map((f) => (
              <span key={f}>{flags[f] ?? f}</span>
            ))}
          </div>
        )}
        <dl className="metadata">
          <dt>内容 ID</dt>
          <dd className="mono">{row.id}</dd>
          <dt>投稿时间</dt>
          <dd>{fullDate(row.createdAt)}</dd>
          <dt>可见时间</dt>
          <dd>{fullDate(row.availableAt)}</dd>
          <dt>来源</dt>
          <dd>
            <RecordSource row={row} />
            {row.ownerRef && (
              <small> · {authorLabel(row.ownerRef, row.authorUsername)}</small>
            )}
          </dd>
          <dt>记录版本</dt>
          <dd>{row.version}</dd>
        </dl>
        <details className="detail-fold">
          <summary>标签与附加信息</summary>
          <pre>{JSON.stringify(row.metadata, null, 2)}</pre>
        </details>
        <details
          className="detail-fold"
          open={detail.reports.some((r) => r.resolution === 'open')}
        >
          <summary>
            举报记录 · {detail.reports.length}
            {detail.reports.length === 100 ? '（最近 100 条）' : ''}
          </summary>
          {detail.reports.map((r, i) => (
            <div className="history-row" key={`${r.reporterRef}-${i}`}>
              <strong>{r.reason}</strong>
              <span>
                {r.resolution === 'open' ? '未处理' : '已处理'} ·{' '}
                {date(r.createdAt)} ·{' '}
                {authorLabel(r.reporterRef, r.reporterUsername)}
              </span>
            </div>
          ))}
        </details>
        <details className="detail-fold">
          <summary>
            操作记录 · {detail.history.length}
            {detail.history.length === 100 ? '（最近 100 条）' : ''}
          </summary>
          {detail.history.map((a) => (
            <div className="history-row" key={a.id}>
              <strong>{labels[a.action] ?? a.action}</strong>
              <span>
                {a.actor} · {date(a.createdAt)}
              </span>
              {a.reason && <p>{a.reason}</p>}
            </div>
          ))}
        </details>
        <label className="reason">
          操作备注
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            rows={2}
            placeholder="可选，仅管理员可见"
          />
        </label>
      </div>
      <div className="detail-actions">
        {onReport && row.reports > 0 && row.status !== 'deleted' ? (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => onReport('ignore')}
            >
              忽略举报
            </button>
            {(['hide', 'reject', 'review', 'restore'] as const).map(
              (action) => (
                <button
                  key={action}
                  disabled={
                    busy ||
                    (!allowed[action].includes(row.status) &&
                      !(action === 'hide' && row.status === 'hidden') &&
                      !(action === 'review' && row.status === 'pending'))
                  }
                  onClick={() => onReport(action)}
                >
                  {action === 'hide'
                    ? '隐藏并结案'
                    : action === 'review'
                      ? '转待审'
                      : actions[action]}
                </button>
              ),
            )}
          </>
        ) : (
          Object.entries(actions)
            .filter(([action]) =>
              allowed[action as AdminAction].includes(row.status),
            )
            .map(([action, label]) => (
              <button
                className={
                  action === 'approve'
                    ? 'primary'
                    : action === 'delete'
                      ? 'danger'
                      : ''
                }
                key={action}
                disabled={busy}
                onClick={() => onAction(action as AdminAction)}
              >
                {label}
              </button>
            ))
        )}
        {onPurge && row.status === 'deleted' && (
          <button className="danger" disabled={busy} onClick={onPurge}>
            彻底删除
          </button>
        )}
      </div>
    </aside>
  );
}

export function Records({
  review = false,
  report = false,
  trash = false,
  canPurge = false,
  onDatabase,
}: {
  review?: boolean;
  report?: boolean;
  trash?: boolean;
  canPurge?: boolean;
  onDatabase?: (row: AdminItem) => void;
}) {
  const [filters, setFilters] = useState<Filters>(() => ({
    ...defaults(review),
    ...(trash ? { status: 'deleted' } : {}),
    reported: report ? 'open' : 'all',
  }));
  const [revision, setRevision] = useState(0),
    [active, setActive] = useState(''),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [reason, setReason] = useState('');
  const list = useData<Page<AdminItem>>(
    !report ? `/items?${queryString(filters)}` : null,
    revision,
  );
  const reports = useData<Page<AdminReport>>(
    report ? `/reports?${queryString(filters)}` : null,
    revision,
  );
  const detail = useData<AdminDetail>(
    active ? `/items/${report ? 'content' : filters.target}/${active}` : null,
    revision,
  );
  const rows = list.data?.items ?? [];
  const ids = report
    ? [...new Set(reports.data?.items.map((r) => r.contentId) ?? [])]
    : rows.map((r) => r.id);
  function changeFilters(next: Filters) {
    setSelected([]);
    setActive('');
    setFilters(trash ? { ...next, status: 'deleted' } : next);
    setMessage('');
  }
  function move(step: number) {
    const index = ids.indexOf(active);
    const next = ids[index + step];
    if (next) {
      setActive(next);
      setReason('');
    }
  }
  async function moderate(action: AdminAction, items: AdminItem[]) {
    if (busy || !items.length) return;
    if (
      action === 'delete' &&
      !window.confirm(`将 ${items.length} 条内容移到回收站？之后可以恢复。`)
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('/moderate', {
        method: 'POST',
        body: {
          items: items.map(({ id, target, version }) => ({
            id,
            target,
            version,
          })),
          action,
          reason,
        },
      });
      setMessage(`${items.length} 条内容已${actions[action]}`);
      setSelected([]);
      setReason('');
      if (trash) setActive('');
      else if (review && items.some((i) => i.id === active))
        setActive(ids[ids.indexOf(active) + 1] ?? '');
      setRevision((r) => r + 1);
    } catch (error) {
      setError(explain(error));
      setSelected([]);
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }
  async function purge(items: AdminItem[]) {
    if (busy || !items.length || !canPurge) return;
    if (
      !window.confirm(
        `彻底删除这 ${items.length} 条记录？\n投稿及关联互动、回执、举报和操作快照将从当前数据库移除；单独删除回执会同时移除该条互动。此操作无法恢复。`,
      )
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('/trash/purge', {
        method: 'POST',
        body: {
          items: items.map(({ id, target, version }) => ({
            id,
            target,
            version,
          })),
        },
      });
      setActive('');
      setSelected([]);
      setMessage(`已彻底删除 ${items.length} 条记录。`);
      if (filters.page > 1 && items.length === rows.length)
        setFilters((f) => ({ ...f, page: f.page - 1 }));
    } catch (e) {
      setError(explain(e));
    } finally {
      setRevision((r) => r + 1);
      setBusy(false);
    }
  }
  async function resolveReport(action: string) {
    if (!detail.data || busy) return;
    setBusy(true);
    setError('');
    try {
      await request('/reports/resolve', {
        method: 'POST',
        body: {
          id: detail.data.item.id,
          version: detail.data.item.version,
          action,
          reason,
        },
      });
      setMessage('举报已处理，历史记录已保留。');
      setActive('');
      setRevision((r) => r + 1);
      setReason('');
    } catch (error) {
      setError(explain(error));
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }
  const keyboard = useRef({ move, moderate, busy, detail: detail.data });
  keyboard.current = { move, moderate, busy, detail: detail.data };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest(
            'input,textarea,select,button,[contenteditable="true"]',
          ))
      )
        return;
      const current = keyboard.current;
      if (current.busy) return;
      if (e.key === 'j' || e.key === 'k') {
        e.preventDefault();
        current.move(e.key === 'j' ? 1 : -1);
      }
      if (
        !report &&
        current.detail?.item.status === 'pending' &&
        (e.key === 'a' || e.key === 'r')
      ) {
        e.preventDefault();
        void current.moderate(e.key === 'a' ? 'approve' : 'reject', [
          current.detail.item,
        ]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [report]);
  const data = report ? reports.data : list.data,
    loading = report ? reports.loading : list.loading,
    loadError = report ? reports.error : list.error;
  const chosen = rows.filter((r) => selected.includes(r.id));
  return (
    <div className={`records ${active ? 'has-detail' : ''}`}>
      <section className="records-main">
        <div className="records-top">
          <div className="tabs">
            {report ? (
              <>
                <button
                  className={filters.reported === 'open' ? 'active' : ''}
                  onClick={() =>
                    changeFilters({ ...filters, reported: 'open', page: 1 })
                  }
                >
                  待处理
                </button>
                <button
                  className={filters.reported === 'resolved' ? 'active' : ''}
                  onClick={() =>
                    changeFilters({ ...filters, reported: 'resolved', page: 1 })
                  }
                >
                  已处理
                </button>
              </>
            ) : (
              ['content', 'receipt'].map((target) => (
                <button
                  key={target}
                  className={filters.target === target ? 'active' : ''}
                  onClick={() => changeFilters({ ...filters, target, page: 1 })}
                >
                  {target === 'content' ? '投稿' : '回执'}
                </button>
              ))
            )}
          </div>
          <button
            className="icon-button"
            onClick={() => {
              setSelected([]);
              setRevision((r) => r + 1);
            }}
            aria-label="刷新列表"
          >
            <Icon name="refresh" size={17} />
          </button>
        </div>
        <FilterBar
          filters={filters}
          setFilters={changeFilters}
          report={report}
          trash={trash}
        />
        {message && (
          <p className="success" role="status">
            <Icon name="check" size={16} />
            {message}
          </p>
        )}
        {(error || loadError) && (
          <ErrorMessage>{error || loadError}</ErrorMessage>
        )}
        {!!selected.length && (
          <div className="batch-bar">
            <strong>已选 {selected.length} 条</strong>
            {(trash
              ? (['restore'] as const)
              : (['approve', 'reject', 'hide', 'delete'] as const)
            ).map((action) => (
              <button
                key={action}
                disabled={
                  busy ||
                  !chosen.length ||
                  chosen.some((r) => !allowed[action].includes(r.status))
                }
                className={action === 'delete' ? 'danger' : ''}
                onClick={() => void moderate(action, chosen)}
              >
                {actions[action]}
              </button>
            ))}
            {trash && canPurge && (
              <button
                className="danger"
                disabled={busy || !chosen.length}
                onClick={() => void purge(chosen)}
              >
                彻底删除
              </button>
            )}
            <button className="link" onClick={() => setSelected([])}>
              取消
            </button>
          </div>
        )}
        <div className="record-scroll" aria-busy={loading || busy}>
          {loading ? (
            <Loading />
          ) : data && !data.items.length ? (
            <Empty>{trash ? '回收站是空的' : '暂时没有需要处理的内容'}</Empty>
          ) : report ? (
            <div className="report-list">
              {reports.data?.items.map((r, i) => (
                <button
                  key={`${r.contentId}-${r.reporterRef}-${i}`}
                  className={`report-card ${active === r.contentId ? 'active' : ''}`}
                  onClick={() => {
                    setActive(r.contentId);
                    setReason('');
                  }}
                >
                  <span className="report-symbol">
                    <Icon name="reports" />
                  </span>
                  <div>
                    <strong>{r.title || '无标题内容'}</strong>
                    <p>{r.reason}</p>
                    <small>
                      {names[r.kind]} · {date(r.createdAt)} ·{' '}
                      {authorLabel(r.reporterRef, r.reporterUsername)}
                    </small>
                  </div>
                  <Badge status={r.status} />
                </button>
              ))}
            </div>
          ) : (
            <table className="content-table">
              <thead>
                <tr>
                  <th className="selection">
                    <input
                      type="checkbox"
                      aria-label="选择本页"
                      checked={
                        !!rows.length &&
                        rows.every((r) => selected.includes(r.id))
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? rows.map((r) => r.id) : [],
                        )
                      }
                    />
                  </th>
                  <th className="status-col">状态</th>
                  <th>内容</th>
                  <th className="time-col">时间</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={active === row.id ? 'active' : ''}
                  >
                    <td className="selection">
                      <input
                        type="checkbox"
                        aria-label={`选择 ${row.title || row.id}`}
                        checked={selected.includes(row.id)}
                        onChange={(e) =>
                          setSelected((previous) =>
                            e.target.checked
                              ? [...previous, row.id]
                              : previous.filter((id) => id !== row.id),
                          )
                        }
                      />
                    </td>
                    <td className="status-col">
                      <Badge status={row.status} />
                    </td>
                    <td>
                      <button
                        className="record-title"
                        onClick={() => {
                          setActive(row.id);
                          setReason('');
                        }}
                      >
                        {row.title && <strong>{row.title}</strong>}
                        <p>{row.body}</p>
                        <small>
                          {names[row.kind]} · {languageNames[row.locale]}
                          {row.reports > 0 ? ` · ${row.reports} 次举报` : ''}
                          {row.flags.length ? ' · 有风险提示' : ''}
                          {row.ownerRef &&
                            ` · ${authorLabel(row.ownerRef, row.authorUsername)}`}
                        </small>
                        <RecordSource row={row} />
                      </button>
                      {onDatabase && (
                        <button
                          className="record-database-link"
                          disabled={busy}
                          onClick={() => onDatabase(row)}
                        >
                          查看数据库
                        </button>
                      )}
                    </td>
                    <td className="time-col">
                      <time>{date(row.createdAt)}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {data && (
          <Pager
            data={data}
            disabled={busy}
            onPage={(page) => changeFilters({ ...filters, page })}
          />
        )}
        {review && (
          <p className="keyboard-hint">J / K 上下条 · A 通过 · R 拒绝</p>
        )}
      </section>
      {active &&
        (detail.loading ? (
          <aside className="detail-panel">
            <button
              className="detail-close icon-button"
              aria-label="关闭详情"
              onClick={() => setActive('')}
            >
              <Icon name="close" />
            </button>
            <Loading />
          </aside>
        ) : detail.data ? (
          <Detail
            detail={detail.data}
            reason={reason}
            setReason={setReason}
            busy={busy}
            onAction={(action) => void moderate(action, [detail.data!.item])}
            onPurge={
              trash && canPurge
                ? () => void purge([detail.data!.item])
                : undefined
            }
            onReport={
              report ? (action) => void resolveReport(action) : undefined
            }
            onDatabase={onDatabase}
            onClose={() => setActive('')}
            move={move}
          />
        ) : (
          <aside className="detail-panel">
            <button onClick={() => setActive('')}>关闭详情</button>
            <ErrorMessage>{detail.error}</ErrorMessage>
          </aside>
        ))}
    </div>
  );
}
