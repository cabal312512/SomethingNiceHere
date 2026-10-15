import { useEffect, useState, type FormEvent } from 'react';
import type {
  RelayState,
  RelaySettings,
  RelayAdminAction,
  RelayStory,
} from '@snh/contracts/relay';
import { request, explain } from './api';
import './relay-admin.css';

const states = {
  waiting: '等待接力',
  review: '等待审核',
  complete: '已完结',
  paused: '已暂停',
  archived: '已归档',
};
const statuses = {
  pending: '待审核',
  published: '公开',
  rejected: '未通过',
  hidden: '已遮蔽',
};
const date = (n: number) =>
  new Date(n).toLocaleString('zh-CN', { hour12: false });
export default function RelayAdmin() {
  const [data, setData] = useState<RelayState>();
  const [settings, setSettings] = useState<RelaySettings>();
  const [selected, setSelected] = useState<string>();
  const [filter, setFilter] = useState('all');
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
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  const stories =
    data?.stories
      .filter((s) => filter === 'all' || s.state === filter)
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt) ?? [];
  const story = data?.stories.find((s) => s.id === selected);
  function action(
    story: RelayStory,
    action: 'pause' | 'resume' | 'recall' | 'finish' | 'archive' | 'delete',
  ) {
    const notices = {
      pause:
        '暂停这条故事并收回当前任务。已公开的文字仍可阅读，不会删除其他故事。',
      resume: '重新开放这条故事；待审内容仍需审核，不会跳过待审段落。',
      recall:
        '收回当前任务并重新寻找下一位。未提交的草稿不会进入故事，已公开文字不受影响。',
      finish: '结束这条故事并收回当前任务。已公开文字保留，不再分配。',
      archive: '从前台移除这条故事并收回当前任务。全部段落仍在后台及备份中。',
      delete: `永久删除“${story.title}”及全部 ${story.turns.length} 段文字和分配状态。其他故事、用户账号、原有投稿不受影响。不能直接撤销，请先确认已有备份。`,
    };
    void run(
      { action, storyId: story.id, version: story.version },
      notices[action],
    );
  }
  function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (settings) void run({ action: 'settings', settings });
  }
  return (
    <div className="relay-admin">
      {error && (
        <p className="error" role="alert">
          {error}
          <button onClick={() => void load()}>重新读取</button>
        </p>
      )}
      {settings && (
        <form className="relay-admin-settings" onSubmit={saveSettings}>
          <div className="relay-admin-setting-top">
            <h2>接力设置</h2>
            <button disabled={busy}>保存设置</button>
          </div>
          <label>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) =>
                setSettings({ ...settings, enabled: e.target.checked })
              }
            />
            开放接力
          </label>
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
          {(
            [
              ['maxAssignments', '每人同时接力数', 1, 5],
              ['inviteSeconds', '邀请有效期（秒）', 30, 600],
              ['writingMinutes', '写作时间（分钟）', 5, 120],
              ['extensionMinutes', '可延长一次（分钟，0 为关闭）', 0, 30],
              ['maxTurns', '新故事总棒数', 2, 30],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={min}
                max={max}
                required
                value={settings[key]}
                onChange={(e) =>
                  setSettings({ ...settings, [key]: Number(e.target.value) })
                }
              />
            </label>
          ))}
          <p>
            降低名额不取消已领取的任务；总棒数只影响新故事。关闭接力后停止分配和写作，已有任务仍按原期限到期。自动检查可能遗漏，可开启逐棒人工审核。
          </p>
        </form>
      )}
      <div className="relay-admin-toolbar">
        <label>
          故事状态{' '}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">全部</option>
            {Object.entries(states).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span>
          {data?.stories.length ?? 0} 条故事 ·{' '}
          {data?.stories
            .flatMap((s) => s.turns)
            .filter((t) => t.status === 'pending').length ?? 0}{' '}
          段待审核
        </span>
        <button disabled={busy} onClick={() => void load()}>
          刷新
        </button>
      </div>
      <div className="relay-admin-workspace">
        <div className="relay-admin-list">
          {stories.map((s) => (
            <button
              key={s.id}
              className={selected === s.id ? 'selected' : ''}
              onClick={() => {
                setSelected(s.id);
                setEditing(undefined);
              }}
            >
              <strong>{s.title}</strong>
              <span>
                {states[s.state]} ·{' '}
                {
                  s.turns.filter(
                    (t) => t.status === 'published' || t.status === 'hidden',
                  ).length
                }
                /{s.maxTurns}
              </span>
              <small>{date(s.updatedAt)}</small>
            </button>
          ))}
          {!stories.length && <p>这里还没有故事。</p>}
        </div>
        <div className="relay-admin-detail">
          {story ? (
            <>
              <header>
                <h2>{story.title}</h2>
                <code>{story.id}</code>
                <p>
                  {states[story.state]} · 创建于 {date(story.createdAt)} · v
                  {story.version}
                </p>
              </header>
              <form
                className="relay-admin-rename"
                key={story.id + story.version}
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = String(
                    new FormData(e.currentTarget).get('title') ?? '',
                  );
                  void run({
                    action: 'rename',
                    storyId: story.id,
                    version: story.version,
                    title,
                  });
                }}
              >
                <input
                  name="title"
                  defaultValue={story.title}
                  maxLength={48}
                  required
                  aria-label="故事标题"
                />
                <button disabled={busy}>改标题</button>
              </form>
              {story.lease && (
                <div className="relay-admin-lease">
                  <strong>
                    {story.lease.phase === 'invited' ? '正在邀请' : '正在写作'}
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
                {story.state === 'paused' ? (
                  <button
                    disabled={busy}
                    onClick={() => action(story, 'resume')}
                  >
                    继续接力
                  </button>
                ) : (
                  <button
                    disabled={busy || story.state === 'archived'}
                    onClick={() => action(story, 'pause')}
                  >
                    暂停
                  </button>
                )}
                <button
                  disabled={busy || story.state === 'complete'}
                  onClick={() => action(story, 'finish')}
                >
                  提前完结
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
              {story.turns.map((turn, i) => (
                <article className="relay-admin-turn" key={turn.id}>
                  <header>
                    <strong>
                      第 {i + 1} 次投稿 · {statuses[turn.status]}
                    </strong>
                    <small>{date(turn.createdAt)}</small>
                  </header>
                  <p className="relay-admin-author">
                    {turn.authorId ? `账号 ${turn.authorId}` : '账号已注销'} ·{' '}
                    {turn.id}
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
                            body: editing.body,
                          },
                          '修改正文，审核状态保持不变。后续段落不会自动重写，可能受上下文变化影响；其他故事不受影响。确认保存？',
                        );
                      }}
                    >
                      <textarea
                        maxLength={600}
                        required
                        value={editing.body}
                        onChange={(e) =>
                          setEditing({ id: turn.id, body: e.target.value })
                        }
                      />
                      <button disabled={busy}>保存正文（保留状态）</button>
                      <button
                        type="button"
                        onClick={() => setEditing(undefined)}
                      >
                        取消
                      </button>
                    </form>
                  ) : (
                    <p className="relay-admin-body">
                      {turn.body || '（已擦除正文）'}
                    </p>
                  )}
                  {!!turn.flags.length && (
                    <p className="relay-admin-flags">
                      检查提示：{turn.flags.join('、')}
                    </p>
                  )}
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
                            void run(
                              {
                                action: 'reject',
                                storyId: story.id,
                                turnId: turn.id,
                                version: story.version,
                              },
                              '拒绝这一段，从上一段已通过内容继续。如果是开头则整条归档；其他段落不会删除。',
                            )
                          }
                        >
                          拒绝
                        </button>
                      </>
                    )}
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
                            '仅遮蔽这一段，前台保留已收起的占位，不删除后续段落、不改变顺序。后续文字可能依赖此段上下文，必要时请暂停整条。',
                          )
                        }
                      >
                        遮蔽此段
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() =>
                        setEditing({ id: turn.id, body: turn.body })
                      }
                    >
                      编辑正文
                    </button>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <p>选择一条故事查看、审核或管理。</p>
          )}
        </div>
      </div>
    </div>
  );
}
