import { useEffect, useState, type FormEvent } from 'react';
import {
  relayBodyLimit,
  relayTitleLimit,
  type RelayState,
  type RelaySettings,
  type RelayAdminAction,
  type RelayStory,
} from '@snh/contracts/relay';
import { request, explain, AdminError } from './api';
import './relay-admin.css';

const states = {
  waiting: '等待接力',
  review: '等待审核',
  complete: '已完结',
  paused: '已暂停',
  archived: '已归档',
  deleted: '已删除',
};
const statuses = {
  pending: '待审核',
  published: '公开',
  rejected: '未通过',
  hidden: '已遮蔽',
  deleted: '已删除',
};
const date = (n: number) =>
  new Date(n).toLocaleString('zh-CN', { hour12: false });
const pageSize = 20;
export default function RelayAdmin({ onFeatures }: { onFeatures: () => void }) {
  const [data, setData] = useState<RelayState>();
  const [settings, setSettings] = useState<RelaySettings>();
  const [selected, setSelected] = useState<string>();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [listPage, setListPage] = useState(1);
  const [turnPage, setTurnPage] = useState(1);
  const [turnQuery, setTurnQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string }>();
  async function load() {
    try {
      const v = await request<RelayState>('/relay');
      setData(v);
      setSettings(v.settings);
      setError('');
    } catch (e) {
      setError(explain(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function run(action: RelayAdminAction, confirm?: string) {
    if (busy || (confirm && !window.confirm(confirm))) return;
    setBusy(true);
    setError('');
    try {
      const v = await request<RelayState>('/relay', {
        method: 'POST',
        body: action,
      });
      setData(v);
      setSettings(v.settings);
      setEditing(undefined);
    } catch (e) {
      if (e instanceof AdminError && e.code === 'VERSION_CONFLICT')
        await load();
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  const matches = (value: string, search: string) =>
    value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  const stories =
    data?.stories
      .filter(
        (s) =>
          (filter === 'all' || s.state === filter) &&
          (!query ||
            matches(
              [s.title, s.id, s.starterId, ...s.members].join(' '),
              query,
            )),
      )
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt) ?? [];
  const story = data?.stories.find((s) => s.id === selected);
  const listPages = Math.max(1, Math.ceil(stories.length / pageSize)),
    currentList = Math.min(listPage, listPages);
  const turns =
    story?.turns
      .map((turn, i) => ({ turn, index: i + 1 }))
      .filter(
        ({ turn, index }) =>
          !turnQuery ||
          matches(
            [index, turn.body, turn.authorId, turn.authorName, turn.id].join(
              ' ',
            ),
            turnQuery,
          ),
      ) ?? [];
  const turnPages = Math.max(1, Math.ceil(turns.length / pageSize)),
    currentTurn = Math.min(turnPage, turnPages);
  function action(
    story: RelayStory,
    action: 'pause' | 'resume' | 'recall' | 'finish' | 'archive' | 'delete',
  ) {
    const notices = {
      pause: '暂停这条故事并收回当前任务。已公开的文字仍可阅读。',
      resume: '重新开放这条故事，继续分配接力；待审内容仍需审核。',
      recall: '收回当前任务并重新寻找下一位。未提交的草稿不会进入故事。',
      finish:
        '手动完结这条故事并收回任务。已公开文字保留，之后也可以重新开放。',
      archive:
        '从公共故事列表移除并收回任务。参与者仍能在“我参与的”阅读，后台与备份也会保留。',
      delete: `删除“${story.title}”的标题与全部 ${story.turns.length} 段正文，同时收回任务。仅保留故事编号、参与记录与已用的每日额度。不能撤销，请确认已有备份。`,
    };
    void run(
      { action, storyId: story.id, version: story.version },
      notices[action],
    );
  }
  function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (settings)
      void run({
        action: 'settings',
        settings,
        expectedEnabled: settings.enabled,
      });
  }
  function pager(
    page: number,
    pages: number,
    change: (value: number) => void,
    label: string,
  ) {
    return (
      <nav className="relay-admin-pages" aria-label={label}>
        <button disabled={page <= 1} onClick={() => change(page - 1)}>
          上一页
        </button>
        <span>
          {page} / {pages}
        </span>
        <button disabled={page >= pages} onClick={() => change(page + 1)}>
          下一页
        </button>
        {pages > 2 && (
          <button disabled={page === pages} onClick={() => change(pages)}>
            最后一页
          </button>
        )}
      </nav>
    );
  }
  return (
    <div className="relay-admin">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {settings && (
        <form className="relay-admin-settings" onSubmit={saveSettings}>
          <div className="relay-admin-setting-top">
            <div>
              <h2>故事接龙 · 接力规则</h2>
              <small>
                故事持续续写，不设总段数、总字数或累计参与次数上限。
              </small>
            </div>
            <button disabled={busy}>保存设置</button>
          </div>
          <div className="feature-management-link">
            <span>{settings.enabled ? '接力已开放' : '接力已停用'}</span>
            <button type="button" onClick={onFeatures}>
              功能开放设置 ↗
            </button>
          </div>
          <label>
            <input
              type="checkbox"
              checked={settings.manualReview}
              onChange={(e) =>
                setSettings({ ...settings, manualReview: e.target.checked })
              }
            />
            每一棒人工审核
          </label>
          <label>
            每人同时接力数
            <input
              type="number"
              aria-label="每人同时接力数"
              min={0}
              max={1000}
              required
              value={settings.maxAssignments}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maxAssignments: Number(e.target.value),
                })
              }
            />
            <small>0 = 不限制（默认）；包括等待接受与正在写作的任务。</small>
          </label>
          <label>
            邀请保留（小时）
            <input
              type="number"
              min={30 / 3600}
              max={720}
              step="any"
              required
              value={settings.inviteSeconds / 3600}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  inviteSeconds: Math.round(Number(e.target.value) * 3600),
                })
              }
            />
            <small>默认 72 小时，即三天。</small>
          </label>
          <label>
            接下后可写（小时）
            <input
              type="number"
              min={5 / 60}
              max={720}
              step="any"
              required
              value={settings.writingMinutes / 60}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  writingMinutes: Math.round(Number(e.target.value) * 60),
                })
              }
            />
            <small>从接受邀请起重新计时，默认三天。</small>
          </label>
          <div className="relay-admin-rules">
            <span>每段 ≤ {relayBodyLimit} 字</span>
            <span>标题 ≤ {relayTitleLimit} 字</span>
            <span>每人每天最多开头 2 条</span>
            <span>北京时间 00:00 刷新</span>
          </div>
          <p>
            修改名额不收回现有任务，修改时间只影响之后的新邀请与新接受。关闭接力会停止分配及写作，已有截止时间保留。故事默认自动检查，可改为逐段人工审核。匿名投稿的账号仅供后台管理查看。
          </p>
        </form>
      )}
      <div className="relay-admin-toolbar">
        <label>
          故事状态{' '}
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setListPage(1);
            }}
          >
            <option value="all">全部</option>
            {Object.entries(states).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <input
          aria-label="搜索故事或参与账号"
          placeholder="标题 / 故事 ID / 参与账号 ID"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setListPage(1);
          }}
        />
        <span>
          {stories.length} 条故事 ·{' '}
          {data?.stories.reduce(
            (n, s) => n + s.turns.filter((t) => t.status === 'pending').length,
            0,
          ) ?? 0}{' '}
          段待审核
        </span>
        <button disabled={busy} onClick={() => void load()}>
          刷新
        </button>
      </div>
      <div className="relay-admin-workspace">
        <aside className="relay-admin-index">
          <div className="relay-admin-list">
            {stories
              .slice((currentList - 1) * pageSize, currentList * pageSize)
              .map((s) => (
                <button
                  key={s.id}
                  className={selected === s.id ? 'selected' : ''}
                  onClick={() => {
                    setSelected(s.id);
                    setEditing(undefined);
                    setTurnPage(1);
                    setTurnQuery('');
                  }}
                >
                  <strong>{s.title || '已删除的故事'}</strong>
                  <span>
                    {states[s.state]} · {s.turns.length} 段
                  </span>
                  <small>{date(s.updatedAt)}</small>
                </button>
              ))}
            {!stories.length && <p>没有匹配的故事。</p>}
          </div>
          {pager(currentList, listPages, setListPage, '故事列表分页')}
        </aside>
        <div className="relay-admin-detail">
          {story ? (
            <>
              <header>
                <h2>{story.title || '已删除的故事'}</h2>
                <code>{story.id}</code>
                <p>
                  {states[story.state]} · 创建于 {date(story.createdAt)} · v
                  {story.version}
                </p>
              </header>
              {story.state !== 'deleted' && (
                <>
                  <form
                    className="relay-admin-rename"
                    key={story.id + story.version}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run({
                        action: 'rename',
                        storyId: story.id,
                        version: story.version,
                        title: String(
                          new FormData(e.currentTarget).get('title') ?? '',
                        ).trim(),
                      });
                    }}
                  >
                    <input
                      name="title"
                      defaultValue={story.title}
                      maxLength={relayTitleLimit}
                      required
                      aria-label="故事标题"
                    />
                    <button disabled={busy}>改标题</button>
                  </form>
                  {story.lease && (
                    <div className="relay-admin-lease">
                      <strong>
                        {story.lease.phase === 'invited'
                          ? '正在邀请'
                          : '正在写作'}
                      </strong>
                      <span>账号 {story.lease.accountId}</span>
                      <span>截止 {date(story.lease.expiresAt)}</span>
                      <button
                        disabled={busy}
                        onClick={() => action(story, 'recall')}
                      >
                        收回并重分配
                      </button>
                    </div>
                  )}
                  <div className="relay-admin-actions">
                    {['paused', 'archived', 'complete'].includes(
                      story.state,
                    ) ? (
                      <button
                        disabled={busy}
                        onClick={() => action(story, 'resume')}
                      >
                        继续接力
                      </button>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => action(story, 'pause')}
                      >
                        暂停
                      </button>
                    )}
                    <button
                      disabled={busy || story.state === 'complete'}
                      onClick={() => action(story, 'finish')}
                    >
                      手动完结
                    </button>
                    <button
                      disabled={busy || story.state === 'archived'}
                      onClick={() => action(story, 'archive')}
                    >
                      归档
                    </button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => action(story, 'delete')}
                    >
                      永久删除整条
                    </button>
                  </div>
                </>
              )}
              <div className="relay-admin-line-heading">
                <div>
                  <strong>完整故事线 · {story.turns.length} 段</strong>
                  <small>按投稿先后排列，包括待审核、未通过与删除占位。</small>
                </div>
                <input
                  aria-label="搜索故事段落"
                  placeholder="正文 / 段号 / 作者账号"
                  value={turnQuery}
                  onChange={(e) => {
                    setTurnQuery(e.target.value);
                    setTurnPage(1);
                  }}
                />
              </div>
              {pager(currentTurn, turnPages, setTurnPage, '完整故事线分页')}
              {turns
                .slice((currentTurn - 1) * pageSize, currentTurn * pageSize)
                .map(({ turn, index }) => (
                  <article
                    className={`relay-admin-turn is-${turn.status}`}
                    key={turn.id}
                  >
                    <header>
                      <strong>
                        第 {index} 次投稿 · {statuses[turn.status]}
                      </strong>
                      <small>{date(turn.createdAt)}</small>
                    </header>
                    <p className="relay-admin-author">
                      {turn.anonymous
                        ? '匿名发表'
                        : `显示昵称：${turn.authorName ?? '未提供'}`}{' '}
                      ·{' '}
                      {[turn.location?.region, turn.location?.country]
                        .filter(Boolean)
                        .join(' / ') || '未提供地点'}
                      <br />
                      {turn.authorId
                        ? `账号 ${turn.authorId}`
                        : '账号已注销'} · {turn.id}
                    </p>
                    {editing?.id === turn.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run(
                            {
                              action: 'editTurn',
                              storyId: story.id,
                              version: story.version,
                              turnId: turn.id,
                              body: editing.body.trim(),
                            },
                            '修改本段正文，审核状态保持不变。后续段落会保留，确认保存？',
                          );
                        }}
                      >
                        <textarea
                          aria-label={`第 ${index} 段正文`}
                          maxLength={relayBodyLimit}
                          required
                          value={editing.body}
                          onChange={(e) =>
                            setEditing({ id: turn.id, body: e.target.value })
                          }
                        />
                        <small>
                          {editing.body.length} / {relayBodyLimit}
                        </small>
                        <br />
                        <button disabled={busy || !editing.body.trim()}>
                          保存正文（保留状态）
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(undefined)}
                        >
                          取消
                        </button>
                      </form>
                    ) : (
                      <p className="relay-admin-body">
                        {turn.body || '（正文已删除，保留段落位置）'}
                      </p>
                    )}
                    {!!turn.flags.length && (
                      <p className="relay-admin-flags">
                        检查提示：{turn.flags.join('、')}
                      </p>
                    )}
                    {turn.status !== 'deleted' && story.state !== 'deleted' && (
                      <div className="relay-admin-actions">
                        {turn.status === 'pending' && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() =>
                                void run({
                                  action: 'approve',
                                  storyId: story.id,
                                  turnId: turn.id,
                                  version: story.version,
                                })
                              }
                            >
                              通过并继续
                            </button>
                            <button
                              disabled={busy}
                              onClick={() =>
                                void run({
                                  action: 'reject',
                                  storyId: story.id,
                                  turnId: turn.id,
                                  version: story.version,
                                })
                              }
                            >
                              不通过
                            </button>
                          </>
                        )}
                        <button
                          disabled={busy}
                          onClick={() =>
                            setEditing({ id: turn.id, body: turn.body })
                          }
                        >
                          编辑本段
                        </button>
                        {turn.status === 'published' && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              void run(
                                {
                                  action: 'hide',
                                  storyId: story.id,
                                  turnId: turn.id,
                                  version: story.version,
                                },
                                '在前台遮蔽本段，后台仍保留正文与后续故事。确认？',
                              )
                            }
                          >
                            前台遮蔽
                          </button>
                        )}
                        <button
                          className="danger"
                          disabled={busy}
                          onClick={() =>
                            void run(
                              {
                                action: 'deleteTurn',
                                storyId: story.id,
                                turnId: turn.id,
                                version: story.version,
                              },
                              `删除第 ${index} 段正文？会保留段号、参与记录和后面的内容，无法撤销。`,
                            )
                          }
                        >
                          删除本段
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              {!turns.length && (
                <p className="relay-admin-empty">没有匹配的段落。</p>
              )}
              {turnPages > 1 &&
                pager(
                  currentTurn,
                  turnPages,
                  setTurnPage,
                  '完整故事线底部分页',
                )}
            </>
          ) : (
            <p className="relay-admin-empty">
              选择一条故事，查看完整内容与当前接力状态。
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
