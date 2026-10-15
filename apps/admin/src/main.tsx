import { reviewLabels } from './review-labels';
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from 'react';
import { createRoot } from 'react-dom/client';
import type {
  AdminActor,
  AdminAction,
  AdminItem,
  AdminDetail,
  AdminOverview,
  AdminReport,
  AuditEntry,
  SiteControls,
  Page,
} from '@snh/contracts/admin';
import { request, setCsrf, explain } from './api';
import './style.css';
import './plain.css';
import Database, { type DatabaseFocus } from './Database';
import Tags from './Tags';
import Backup from './Backup';
import RelayAdmin from './Relay';
import JournalAdmin from './Journal';
import CanvasAdmin from './Canvas';
import { SourceBadges, StatusTag } from './DataBadges';

type View =
  | 'overview'
  | 'review'
  | 'content'
  | 'trash'
  | 'reports'
  | 'controls'
  | 'audit'
  | 'database'
  | 'backup'
  | 'tags'
  | 'relay'
  | 'canvas'
  | 'journal';
type Login = { actor: AdminActor; csrf: string; expiresAt: number };
const names = {
  borrow: '借我十分钟',
  found: '今天捡到了什么',
  patch: '快乐补丁',
  letter: '以后有人会遇见',
};
const languageNames = {
  zh: '中文',
  en: '英文',
  ja: '日文',
  ko: '韩文',
  other: '其他',
};
const statuses = {
  pending: '待审核',
  published: '已发布',
  rejected: '已拒绝',
  hidden: '已隐藏',
  deleted: '已删除',
};
const actions: Record<AdminAction, string> = {
  approve: '通过',
  reject: '拒绝',
  hide: '隐藏',
  restore: '恢复发布',
  delete: '移到回收站',
  review: '标记待审',
};
const allowed: Record<AdminAction, string[]> = {
  approve: ['pending'],
  reject: ['pending', 'published', 'hidden'],
  hide: ['published', 'pending'],
  restore: ['hidden', 'rejected', 'deleted'],
  delete: ['pending', 'published', 'hidden', 'rejected'],
  review: ['published', 'hidden', 'rejected'],
};
const labels: Record<string, string> = {
  'auto.approve': '规则复查通过',
  'auto.hold': '规则复查转待审',
  'auto.rescan': '更新规则提示',
  'login.succeeded': '登录管理台',
  'login.failed': '登录失败',
  logout: '退出登录',
  'sessions.revoke': '撤销所有会话',
  'controls.update': '更新运营开关',
  'database.insert': '数据库新增记录',
  'database.update': '数据库编辑记录',
  'database.delete': '数据库移入回收站',
  'database.restore': '数据库恢复发布',
  'report.ignore': '忽略举报',
  'report.hide': '隐藏并处理举报',
  'report.reject': '拒绝并处理举报',
  'report.restore': '恢复并处理举报',
  'report.review': '转待审并处理举报',
  ...actions,
};
const flags = reviewLabels;
const date = (value: number) =>
  value
    ? new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(value)
    : '时间未记录';
const fullDate = (value: number) =>
  value
    ? new Date(value).toLocaleString('zh-CN', { hour12: false })
    : '时间未记录';
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    leaf: (
      <>
        <path d="M19 4C9 2 3 8 6 15s13 3 13-11Z" />
        <path d="m5 20 10-11" />
      </>
    ),
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    review: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="3" />
        <path d="M9 3h6v4H9zm0 12 2 2 4-5" />
      </>
    ),
    content: (
      <>
        <path d="M4 6h16M4 12h16M4 18h10" />
        <circle cx="19" cy="18" r="2" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
      </>
    ),
    reports: (
      <>
        <path d="m12 3 10 18H2L12 3Z" />
        <path d="M12 9v5m0 3v.1" />
      </>
    ),
    controls: (
      <>
        <path d="M4 7h16M4 17h16" />
        <circle cx="9" cy="7" r="3" />
        <circle cx="16" cy="17" r="3" />
      </>
    ),
    audit: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H4v16h6m5-13 5 5-5 5m-6-5h11" />
      </>
    ),
    arrow: <path d="m9 5 7 7-7 7" />,
    database: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </>
    ),
    backup: (
      <>
        <path d="M4 4h16v16H4zM8 4v6h8V4M8 20v-6h8v6" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    search: (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 5 5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    refresh: (
      <>
        <path d="M20 8a8 8 0 1 0 0 9M20 3v6h-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.leaf}
    </svg>
  );
}
function useData<T>(path: string | null, revision = 0) {
  const [state, setState] = useState<{
    data?: T;
    error?: string;
    loading: boolean;
  }>({ loading: true });
  useEffect(() => {
    if (!path) {
      setState({ loading: false });
      return;
    }
    const controller = new AbortController();
    setState({ loading: true });
    request<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ error: explain(error), loading: false });
      });
    return () => controller.abort();
  }, [path, revision]);
  return state;
}
function Badge({ status }: { status: string }) {
  return <StatusTag status={status} />;
}
function RecordSource({ row }: { row: AdminItem }) {
  return (
    <SourceBadges
      context={row.target}
      identity={
        row.provenance?.origin === 'user' || row.ownerRef
          ? {
              kind: row.authorUsername ? 'account' : 'anonymous',
              username: row.authorUsername,
            }
          : undefined
      }
      provenance={
        row.provenance ?? {
          origin: row.seed ? 'seed' : row.ownerRef ? 'user' : 'unknown',
          adminEdited: false,
          editedAt: null,
        }
      }
    />
  );
}
function authorLabel(ref: string, username?: string) {
  return username ? `账号 ${username} · 身份 ${ref}` : `匿名 ${ref}`;
}
function Empty({
  children = '暂时没有需要处理的内容',
}: {
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-mark">
        <Icon name="leaf" size={30} />
      </span>
      <p>{children}</p>
    </div>
  );
}
function Loading() {
  return (
    <div className="loading" role="status">
      <span />
      正在读取
    </div>
  );
}
function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p className="error" role="alert">
      {children}
    </p>
  );
}
function Pager({
  data,
  onPage,
  disabled = false,
}: {
  data: Page<unknown>;
  onPage: (p: number) => void;
  disabled?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <div className="pager">
      <span>共 {data.total} 条</span>
      <div>
        <button
          disabled={disabled || data.page <= 1}
          onClick={() => onPage(data.page - 1)}
          aria-label="上一页"
        >
          ‹
        </button>
        <span>
          {data.page} / {totalPages}
        </span>
        <button
          disabled={disabled || data.page >= totalPages}
          onClick={() => onPage(data.page + 1)}
          aria-label="下一页"
        >
          ›
        </button>
      </div>
    </div>
  );
}
function LoginScreen({ onLogin }: { onLogin: (login: Login) => void }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const result = await request<Login>('/login', {
        method: 'POST',
        body: {
          username: data.get('username'),
          password: data.get('password'),
        },
      });
      form.reset();
      onLogin(result);
    } catch (error) {
      setError(explain(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <div className="login-scene" aria-hidden="true">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <span className="login-leaf">
          <Icon name="leaf" size={84} />
        </span>
      </div>
      <form className="login-card" onSubmit={(e) => void submit(e)}>
        <div className="brandmark">
          <Icon name="leaf" />
        </div>
        <p className="eyebrow">SOMETHING NICE HERE</p>
        <h1>照看一点好事。</h1>
        <p className="subtle">管理员工作台</p>
        <label>
          用户名
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            required
            autoFocus
          />
        </label>
        <label>
          密码
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={256}
            required
          />
        </label>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <button className="primary login-submit" disabled={busy}>
          {busy ? '正在验证…' : '进入管理台'}
          <Icon name="arrow" size={17} />
        </button>
        <a className="back-link" href="/">
          回到小站 <span>↗</span>
        </a>
      </form>
    </main>
  );
}
function Overview({ navigate }: { navigate: (view: View) => void }) {
  const [revision, setRevision] = useState(0);
  const { data, error, loading } = useData<AdminOverview>(
    '/overview',
    revision,
  );
  if (loading) return <Loading />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!data) return null;
  const numbers: [string, number, View][] = [
    ['待审核', data.pending, 'review'],
    ['待处理举报', data.openReports, 'reports'],
    ['风险待审', data.flagged, 'review'],
    ['近 24h 投稿', data.recentSubmissions, 'content'],
    ['近 24h 人工通过', data.approved, 'audit'],
    ['近 24h 人工拒绝', data.rejected, 'audit'],
  ];
  return (
    <div className="dashboard">
      <section className="welcome">
        <div>
          <p className="eyebrow">THE GARDEN, AT A GLANCE</p>
          <h2>每一份善意，都值得被照看。</h2>
        </div>
        <button
          className="icon-button"
          onClick={() => setRevision((r) => r + 1)}
          aria-label="刷新概览"
        >
          <Icon name="refresh" />
        </button>
      </section>
      <section className="metrics">
        {numbers.map(([label, value, view], i) => (
          <button
            className={`metric metric-${i}`}
            key={label}
            onClick={() => navigate(view)}
          >
            <span>{label}</span>
            <strong>{value.toLocaleString()}</strong>
            <Icon name={i === 1 ? 'reports' : i === 0 ? 'review' : 'arrow'} />
          </button>
        ))}
      </section>
      <div className="dashboard-columns">
        <section className="panel">
          <div className="section-heading">
            <h3>四个小角落</h3>
            <button className="link" onClick={() => navigate('controls')}>
              运营设置 ↗
            </button>
          </div>
          {data.modules.map((module) => {
            const kind = module.kind as keyof typeof names;
            const control = data.controls.config.modules[kind];
            return (
              <div className="module-row" key={kind}>
                <span className={`module-icon module-${kind}`}>
                  <Icon name={kind === 'letter' ? 'content' : 'leaf'} />
                </span>
                <div>
                  <strong>{names[kind]}</strong>
                  <small>
                    {module.total} 条内容 · {module.pending} 条待审
                  </small>
                </div>
                <span
                  className={`dot-label ${control.enabled ? 'online' : 'offline'}`}
                >
                  {control.enabled ? '已开放' : '已关闭'}
                </span>
              </div>
            );
          })}
          <div className="site-state">
            <span
              className={`status-dot ${data.controls.config.readOnly ? 'amber' : ''}`}
            />
            {data.controls.config.readOnly
              ? '全站只读'
              : data.controls.config.submissions
                ? '投稿已开放'
                : '投稿已暂停'}
          </div>
        </section>
        <section className="panel">
          <div className="section-heading">
            <h3>最近的操作</h3>
            <button className="link" onClick={() => navigate('audit')}>
              全部记录 ↗
            </button>
          </div>
          {data.recent.length ? (
            <div className="activity">
              {data.recent.map((a) => (
                <div key={a.id}>
                  <span className="activity-dot" />
                  <div>
                    <strong>{labels[a.action] ?? a.action}</strong>
                    <small>
                      {a.actor} · {date(a.createdAt)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty>还没有操作记录</Empty>
          )}
        </section>
      </div>
    </div>
  );
}
type Filters = {
  q: string;
  kind: string;
  status: string;
  target: string;
  risk: string;
  reported: string;
  sort: string;
  from: string;
  to: string;
  page: number;
};
const defaults = (review = false): Filters => ({
  q: '',
  kind: '',
  status: review ? 'pending' : 'all',
  target: 'content',
  risk: 'all',
  reported: 'all',
  sort: review ? 'oldest' : 'newest',
  from: '',
  to: '',
  page: 1,
});
function queryString(filters: Filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === 'from' || key === 'to')
      query.set(
        key,
        String(
          new Date(
            `${value}T${key === 'from' ? '00:00:00.000' : '23:59:59.999'}`,
          ).getTime(),
        ),
      );
    else query.set(key, String(value));
  }
  return query.toString();
}
function FilterBar({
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
function Detail({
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
        <h2>{row.title}</h2>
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
function Records({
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
                    <strong>{r.title}</strong>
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
                        aria-label={`选择 ${row.title}`}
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
                        <strong>{row.title}</strong>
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
function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`toggle ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}
function Controls({ onRevoke }: { onRevoke: () => Promise<void> }) {
  const [revision, setRevision] = useState(0),
    [draft, setDraft] = useState<SiteControls>(),
    [languagePercentInput, setLanguagePercentInput] = useState('80'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const result = useData<SiteControls>('/controls', revision);
  useEffect(() => {
    if (result.data) {
      setDraft(structuredClone(result.data));
      setLanguagePercentInput(String(result.data.config.sameLanguagePercent));
    }
  }, [result.data]);
  async function save() {
    if (
      !draft ||
      busy ||
      !window.confirm('应用这些运营开关？服务器将立即按新设置处理请求。')
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await request<SiteControls>('/controls', {
        method: 'PUT',
        body: draft,
      });
      setDraft(updated);
      setMessage('已保存。服务器开关已生效。');
      setRevision((r) => r + 1);
    } catch (error) {
      setError(explain(error));
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }
  if (result.loading) return <Loading />;
  if (result.error) return <ErrorMessage>{result.error}</ErrorMessage>;
  if (!draft) return null;
  const change = (key: 'readOnly' | 'submissions', value: boolean) => {
    setDraft({ ...draft, config: { ...draft.config, [key]: value } });
    setMessage('');
  };
  const changeLanguagePercent = (value: string) => {
    setLanguagePercentInput(value);
    const number = Number(value);
    if (!value.trim() || !Number.isFinite(number)) return;
    setDraft({
      ...draft,
      config: {
        ...draft.config,
        sameLanguagePercent: Math.min(100, Math.max(0, Math.round(number))),
      },
    });
    setMessage('');
  };
  const dirty =
    JSON.stringify(draft.config) !== JSON.stringify(result.data?.config);
  return (
    <div className="settings">
      <section className="panel">
        <div className="section-heading">
          <h3>全站状态</h3>
          <span className="subtle">版本 {draft.version}</span>
        </div>
        <div className="setting-row">
          <div>
            <strong>只读模式</strong>
            <p>可浏览，暂停投稿、回执与举报。个人导出、恢复和删除仍可使用。</p>
          </div>
          <Toggle
            checked={draft.config.readOnly}
            onChange={(v) => change('readOnly', v)}
            label="只读模式"
            disabled={busy}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>接受新投稿</strong>
            <p>包括投稿导入和回执，不影响浏览。</p>
          </div>
          <Toggle
            checked={draft.config.submissions}
            onChange={(v) => change('submissions', v)}
            label="接受新投稿"
            disabled={busy}
          />
        </div>
      </section>
      <section className="panel">
        <div className="section-heading">
          <h3>内容语言</h3>
        </div>
        <div className="setting-row">
          <div>
            <label htmlFor="same-language-percent">
              <strong>当前界面语言优先概率</strong>
            </label>
            <p>
              当前语言 {draft.config.sameLanguagePercent}% · 其余语言合计{' '}
              {100 - draft.config.sameLanguagePercent}%（包括“其他”）。
            </p>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <input
              id="same-language-percent"
              type="number"
              min={0}
              max={100}
              step={1}
              value={languagePercentInput}
              disabled={busy}
              style={{ width: '6rem' }}
              onChange={(e) => changeLanguagePercent(e.target.value)}
              onBlur={() =>
                setLanguagePercentInput(
                  String(draft.config.sameLanguagePercent),
                )
              }
            />
            <span>%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="调整当前界面语言优先概率"
              value={draft.config.sameLanguagePercent}
              disabled={busy}
              onChange={(e) => changeLanguagePercent(e.target.value)}
            />
          </div>
        </div>
        <p className="subtle">
          仅在符合当前模块和筛选条件的内容中抽取；某组没有合适内容时，自动从另一组选。
          每次独立抽取，并非固定配额。默认 80%，可在 0–100%
          之间调整，保存后生效。
        </p>
      </section>
      <section className="panel">
        <div className="section-heading">
          <h3>模块管理</h3>
          <span className="subtle">隐藏入口 / 接受投稿</span>
        </div>
        {Object.keys(names).map((key) => {
          const kind = key as keyof typeof names;
          const control = draft.config.modules[kind];
          const set = (key: 'enabled' | 'submissions', value: boolean) => {
            setDraft({
              ...draft,
              config: {
                ...draft.config,
                modules: {
                  ...draft.config.modules,
                  [kind]: { ...control, [key]: value },
                },
              },
            });
            setMessage('');
          };
          return (
            <div className="module-setting" key={kind}>
              <strong>{names[kind]}</strong>
              <label>
                <span>开放</span>
                <Toggle
                  checked={control.enabled}
                  onChange={(v) => set('enabled', v)}
                  label={`${names[kind]}开放`}
                  disabled={busy}
                />
              </label>
              <label>
                <span>投稿</span>
                <Toggle
                  checked={control.submissions}
                  onChange={(v) => set('submissions', v)}
                  label={`${names[kind]}投稿`}
                  disabled={busy}
                />
              </label>
            </div>
          );
        })}
      </section>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <div className="settings-save">
        <span className="subtle">
          {dirty ? '有未保存的修改' : '设置已同步'}
        </span>
        <button
          className="primary"
          disabled={busy || !dirty}
          onClick={() => void save()}
        >
          {busy ? '正在保存…' : '保存设置'}
        </button>
      </div>
      <section className="panel security-panel">
        <div>
          <h3>登录会话</h3>
          <p className="subtle">让这个账户在所有浏览器退出登录。</p>
        </div>
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (window.confirm('撤销所有管理员会话？当前窗口也会退出。'))
              void onRevoke().catch((error) => setError(explain(error)));
          }}
        >
          退出所有设备
        </button>
      </section>
    </div>
  );
}
function Audit() {
  const [q, setQ] = useState(''),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [from, setFrom] = useState(''),
    [to, setTo] = useState('');
  const { data, error, loading } = useData<Page<AuditEntry>>(
    `/audit?${queryString({ ...defaults(), q, page, from, to })}`,
  );
  return (
    <section className="audit-page">
      <div className="filters">
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(search);
          }}
        >
          <Icon name="search" size={17} />
          <input
            placeholder="搜索操作、内容 ID 或备注"
            aria-label="搜索操作记录"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button>搜索</button>
        </form>
        <input
          type="date"
          aria-label="操作开始日期"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <input
          type="date"
          aria-label="操作结束日期"
          min={from || undefined}
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="audit-scroll">
        {loading ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty>没有匹配的操作记录</Empty>
        ) : (
          data.items.map((a) => (
            <article className="audit-entry" key={a.id}>
              <div className="audit-icon">
                <Icon
                  name={
                    a.target === 'authentication'
                      ? 'logout'
                      : a.target === 'site'
                        ? 'controls'
                        : 'review'
                  }
                />
              </div>
              <div>
                <div className="audit-title">
                  <strong>{labels[a.action] ?? a.action}</strong>
                  <time>{fullDate(a.createdAt)}</time>
                </div>
                <small>
                  {a.actor} · {a.target}
                  {a.targetId ? ` · ${a.targetId}` : ''}
                </small>
                {a.reason && <p>{a.reason}</p>}
                {(a.before !== null || a.after !== null) && (
                  <details>
                    <summary>变更详情</summary>
                    <div className="audit-diff">
                      <div>
                        <span>操作前</span>
                        <pre>{JSON.stringify(a.before, null, 2)}</pre>
                      </div>
                      <div>
                        <span>操作后</span>
                        <pre>{JSON.stringify(a.after, null, 2)}</pre>
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </article>
          ))
        )}
      </div>
      {data && <Pager data={data} onPage={setPage} />}
    </section>
  );
}
function App() {
  const [login, setLogin] = useState<Login | null>(),
    [view, setView] = useState<View>('overview'),
    [error, setError] = useState(''),
    [exitBusy, setExitBusy] = useState(false);
  const [databaseFocus, setDatabaseFocus] = useState<DatabaseFocus>();
  function openDatabaseRecord(focus: DatabaseFocus) {
    setDatabaseFocus(focus);
    setView('database');
    setError('');
  }
  function openDatabase(row: AdminItem) {
    openDatabaseRecord({
      table: row.target === 'receipt' ? 'public.receipts' : 'public.content',
      id: row.id,
    });
  }
  function accept(result: Login) {
    setCsrf(result.csrf);
    setLogin(result);
    setView('overview');
    setError('');
  }
  useEffect(() => {
    const controller = new AbortController();
    request<Login>('/session', { signal: controller.signal })
      .then(accept)
      .catch(() => {
        if (!controller.signal.aborted) setLogin(null);
      });
    const expired = () => {
      setCsrf('');
      setLogin(null);
    };
    window.addEventListener('admin-session-expired', expired);
    return () => {
      controller.abort();
      window.removeEventListener('admin-session-expired', expired);
    };
  }, []);
  useEffect(() => {
    if (!login) return;
    const timer = window.setTimeout(
      () => {
        setCsrf('');
        setLogin(null);
      },
      Math.max(0, login.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [login]);
  async function logout(all = false) {
    if (exitBusy) return;
    setExitBusy(true);
    try {
      await request(all ? '/sessions/revoke' : '/logout', {
        method: 'POST',
        body: {},
      });
      setCsrf('');
      setLogin(null);
    } catch (error) {
      setError(explain(error));
    } finally {
      setExitBusy(false);
    }
  }
  if (login === undefined)
    return (
      <main className="boot">
        <Loading />
      </main>
    );
  if (login === null) return <LoginScreen onLogin={accept} />;
  const onDatabase = login.actor.role === 'owner' ? openDatabase : undefined;
  const menu: [View, string][] = [
    ['overview', '概览'],
    ['review', '审核工作台'],
    ['content', '内容库'],
    ['tags', '标签管理'],
    ...(login.actor.role === 'owner'
      ? [
          ['relay', '下一句接力'] as [View, string],
          ['journal', '心情小记'] as [View, string],
          ['canvas', '一起画'] as [View, string],
        ]
      : []),
    ['trash', '回收站'],
    ['reports', '举报处理'],
    ['controls', '运营开关'],
    ...(login.actor.role === 'owner'
      ? [
          ['database', '数据库'] as [View, string],
          ['backup', '数据备份'] as [View, string],
        ]
      : []),
    ['audit', '操作记录'],
  ];
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <a
          className="admin-brand"
          href="/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="brandmark">
            <Icon name="leaf" />
          </span>
          <span>
            Something
            <br />
            <strong>Nice Here.</strong>
          </span>
        </a>
        <p className="sidebar-caption">管理工作台</p>
        <nav aria-label="后台导航">
          {menu.map(([id, label]) => (
            <button
              key={id}
              className={view === id ? 'active' : ''}
              aria-current={view === id ? 'page' : undefined}
              aria-label={label}
              onClick={() => {
                setView(id);
                if (id === 'database') setDatabaseFocus(undefined);
                setError('');
              }}
            >
              <Icon name={id} />
              <span>{label}</span>
              {view === id && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">C</span>
          <div>
            <strong>{login.actor.username}</strong>
            <small>站点管理员</small>
          </div>
          <button
            className="icon-button"
            aria-label="退出登录"
            disabled={exitBusy}
            onClick={() => void logout()}
          >
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header className="workspace-header">
          <div>
            <span className="breadcrumb">小站 / 管理台</span>
            <h1>{menu.find(([id]) => id === view)?.[1]}</h1>
          </div>
          <div className="header-status">
            <span className="status-dot" />
            已安全登录
          </div>
        </header>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className={`workspace-body view-${view}`}>
          {view === 'overview' ? (
            <Overview navigate={setView} />
          ) : view === 'review' ? (
            <Records key="review" review onDatabase={onDatabase} />
          ) : view === 'content' ? (
            <Records key="content" onDatabase={onDatabase} />
          ) : view === 'trash' ? (
            <Records
              key="trash"
              trash
              canPurge={login.actor.role === 'owner'}
              onDatabase={onDatabase}
            />
          ) : view === 'reports' ? (
            <Records key="reports" report onDatabase={onDatabase} />
          ) : view === 'controls' ? (
            <Controls onRevoke={() => logout(true)} />
          ) : view === 'database' ? (
            <Database
              key={databaseFocus?.id ?? 'browse'}
              focus={databaseFocus}
            />
          ) : view === 'tags' ? (
            <Tags
              onDatabase={
                login.actor.role === 'owner'
                  ? (id) => openDatabaseRecord({ table: 'public.tags', id })
                  : undefined
              }
            />
          ) : view === 'canvas' ? (
            <CanvasAdmin />
          ) : view === 'journal' ? (
            <JournalAdmin />
          ) : view === 'relay' ? (
            <RelayAdmin />
          ) : view === 'backup' ? (
            <Backup csrf={login.csrf} />
          ) : (
            <Audit />
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
