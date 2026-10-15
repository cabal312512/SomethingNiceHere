import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  journalDataSchema,
  journalNoteLimit,
  moodKeys,
  weatherKeys,
  activityKeys,
  moodColors,
  type JournalEntry,
  type JournalData,
  type JournalAdminPage,
} from '@snh/contracts/journal';
import { request, explain } from './api';
import './journal-admin.css';
import { JournalSnapshot } from '../../web/src/features/journal/JournalSnapshot';
const moods = {
    bright: '开心',
    calm: '放松',
    okay: '一般',
    tired: '有点累',
    low: '低落',
    tense: '烦躁',
  },
  weather = {
    sun: '晴',
    cloud: '阴',
    rain: '雨',
    wind: '风',
    storm: '雷雨',
    rainbow: '彩虹',
  },
  activities = {
    rest: '休息',
    food: '吃点好的',
    walk: '走走',
    work: '上班上课',
    friends: '见朋友',
    music: '听歌',
    game: '玩一会儿',
    outside: '出门',
  };
const format = (n: number) =>
  new Date(n).toLocaleString('zh-CN', { hour12: false });
export default function JournalAdmin() {
  const [result, setResult] = useState<JournalAdminPage>(),
    [filter, setFilter] = useState({ q: '', from: '', to: '', mood: '' }),
    [query, setQuery] = useState('page=1'),
    [selected, setSelected] = useState<JournalEntry & { username: string }>(),
    [data, setData] = useState<JournalData>(),
    [raw, setRaw] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0),
    [loading, setLoading] = useState(false);
  const serial = useRef(0),
    dirty =
      selected &&
      data &&
      JSON.stringify(selected.data) !== JSON.stringify(data);
  useEffect(() => {
    const id = ++serial.current;
    setLoading(true);
    request<JournalAdminPage>('/journal?' + query)
      .then((v) => {
        if (id === serial.current) {
          setResult(v);
          setError('');
        }
      })
      .catch((e) => {
        if (id === serial.current) setError(explain(e));
      })
      .finally(() => {
        if (id === serial.current) setLoading(false);
      });
    return () => {
      serial.current++;
    };
  }, [query, refresh]);
  function pick(e: JournalEntry & { username: string }, force = false) {
    if (!force && dirty && !window.confirm('放弃当前未保存的修改？')) return;
    setSelected(e);
    setData(structuredClone(e.data));
    setRaw(JSON.stringify(e.data, null, 2));
    setError('');
  }
  function update(next: JournalData) {
    setData(next);
    setRaw(JSON.stringify(next, null, 2));
  }
  function filters(e: FormEvent) {
    e.preventDefault();
    if (filter.from && filter.to && filter.from > filter.to) {
      setError('起始日期不能晚于结束日期。');
      return;
    }
    const params = new URLSearchParams({ page: '1' });
    Object.entries(filter).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    setQuery(params.toString());
  }
  async function save() {
    if (!selected || !data || busy) return;
    const parsed = journalDataSchema.safeParse(data);
    if (!parsed.success) {
      setError('数据格式不正确：请检查短句、画笔数量或坐标范围。');
      return;
    }
    setBusy(true);
    try {
      const v = await request<JournalEntry>(
        `/journal/${selected.accountId}/${selected.day}`,
        {
          method: 'PUT',
          body: { version: selected.version, data: parsed.data },
        },
      );
      pick({ ...v, username: selected.username }, true);
      setRefresh((v) => v + 1);
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !selected ||
      busy ||
      !window.confirm(
        `永久删除 ${selected.username} 在 ${selected.day} 的心情小记，包含文字、贴纸和涂鸦。此操作不能直接撤销；其他日期、公开投稿和账号不受影响。整站备份仍可能包含旧数据。`,
      )
    )
      return;
    setBusy(true);
    try {
      await request(`/journal/${selected.accountId}/${selected.day}`, {
        method: 'DELETE',
        body: { version: selected.version },
      });
      setSelected(undefined);
      setData(undefined);
      setRefresh((v) => v + 1);
      setError('');
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="journal-admin">
      <section className="journal-admin-intro">
        <h2>私人记录管理</h2>
        <p>
          仅记录本人和站长可见，无需审核，不进入公共内容流。每个账号每天一份，可以修改和补记。注销账号时，所有心情小记都会删除，即使用户选择保留匿名投稿。
        </p>
        <p>
          修改会立即同步到用户端；用户正在编辑时会收到版本冲突提示。操作记录只保存账号、日期及版本，不复制私人正文。完整数据随整站备份导出和恢复。
        </p>
      </section>
      <form className="journal-admin-filters" onSubmit={filters}>
        <label>
          用户名
          <input
            value={filter.q}
            maxLength={80}
            onChange={(e) => setFilter({ ...filter, q: e.target.value })}
          />
        </label>
        <label>
          从
          <input
            type="date"
            value={filter.from}
            onChange={(e) => setFilter({ ...filter, from: e.target.value })}
          />
        </label>
        <label>
          至
          <input
            type="date"
            value={filter.to}
            onChange={(e) => setFilter({ ...filter, to: e.target.value })}
          />
        </label>
        <label>
          心情
          <select
            value={filter.mood}
            onChange={(e) => setFilter({ ...filter, mood: e.target.value })}
          >
            <option value="">全部</option>
            {moodKeys.map((m) => (
              <option key={m} value={m}>
                {moods[m]}
              </option>
            ))}
          </select>
        </label>
        <button disabled={loading || busy}>筛选</button>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => setRefresh((v) => v + 1)}
        >
          刷新列表
        </button>
        <span>{result?.total ?? 0} 条记录</span>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="journal-admin-workspace">
        <section className="journal-admin-list">
          <table>
            <thead>
              <tr>
                <th>日期</th>
                <th>账号</th>
                <th>心情</th>
                <th>内容</th>
              </tr>
            </thead>
            <tbody>
              {result?.items.map((e) => (
                <tr
                  key={e.id}
                  className={selected?.id === e.id ? 'selected' : ''}
                >
                  <td>
                    <button onClick={() => pick(e)} disabled={busy}>
                      {e.day}
                    </button>
                  </td>
                  <td>{e.username}</td>
                  <td>
                    <i style={{ background: moodColors[e.data.mood] }} />
                    {moods[e.data.mood]}
                  </td>
                  <td>
                    {e.data.note ? '短句 ' : ''}
                    {e.data.strokes.length
                      ? `${e.data.strokes.length} 笔 `
                      : ''}
                    {e.data.stamps.length ? `${e.data.stamps.length} 贴纸` : ''}
                    {e.data.blocks?.length
                      ? ` ${e.data.blocks.length} 积木`
                      : ''}
                    {!e.data.note &&
                    !e.data.strokes.length &&
                    !e.data.stamps.length &&
                    !e.data.blocks?.length
                      ? '状态记录'
                      : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result?.items.length === 0 && (
            <p className="muted">没有符合条件的记录。</p>
          )}
          <nav>
            <button
              disabled={loading || !result || result.page <= 1}
              onClick={() => {
                const p = new URLSearchParams(query);
                p.set('page', String(result!.page - 1));
                setQuery(p.toString());
              }}
            >
              上一页
            </button>
            <span>
              {result?.page ?? 1} /{' '}
              {Math.max(1, Math.ceil((result?.total ?? 0) / 30))}
            </span>
            <button
              disabled={loading || !result || result.page * 30 >= result.total}
              onClick={() => {
                const p = new URLSearchParams(query);
                p.set('page', String(result!.page + 1));
                setQuery(p.toString());
              }}
            >
              下一页
            </button>
          </nav>
        </section>
        <section className="journal-admin-detail">
          {selected && data ? (
            <>
              <header>
                <h3>
                  {selected.username} · {selected.day}
                </h3>
                <span>版本 {selected.version}</span>
              </header>
              <dl>
                <dt>账号 ID</dt>
                <dd>{selected.accountId}</dd>
                <dt>记录 ID</dt>
                <dd>{selected.id}</dd>
                <dt>创建 / 更新</dt>
                <dd>
                  {format(selected.createdAt)} / {format(selected.updatedAt)}
                </dd>
              </dl>
              <div className="journal-admin-edit">
                <label>
                  心情
                  <select
                    value={data.mood}
                    disabled={busy}
                    onChange={(e) =>
                      update({
                        ...data,
                        mood: e.target.value as JournalData['mood'],
                      })
                    }
                  >
                    {moodKeys.map((m) => (
                      <option key={m} value={m}>
                        {moods[m]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  电量（0～100%）
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={data.energy}
                    disabled={busy}
                    onChange={(e) =>
                      update({
                        ...data,
                        energy: Number(e.target.value),
                        energyMode: 'continuous',
                      })
                    }
                  />
                </label>
                <label>
                  天气
                  <select
                    value={data.weather}
                    disabled={busy}
                    onChange={(e) =>
                      update({
                        ...data,
                        weather: e.target.value as JournalData['weather'],
                      })
                    }
                  >
                    {weatherKeys.map((w) => (
                      <option key={w} value={w}>
                        {weather[w]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <fieldset disabled={busy}>
                <legend>当天活动</legend>
                {activityKeys.map((a) => (
                  <label key={a}>
                    <input
                      type="checkbox"
                      checked={data.activities.includes(a)}
                      onChange={() =>
                        update({
                          ...data,
                          activities: data.activities.includes(a)
                            ? data.activities.filter((v) => v !== a)
                            : [...data.activities, a],
                        })
                      }
                    />
                    {activities[a]}
                  </label>
                ))}
              </fieldset>
              <label className="journal-admin-note">
                文字记录（最多 {journalNoteLimit} 字）
                <textarea
                  maxLength={journalNoteLimit}
                  value={data.note}
                  disabled={busy}
                  onChange={(e) => update({ ...data, note: e.target.value })}
                />
              </label>
              <div
                className={`journal-admin-art paper-${data.paper}`}
                aria-label="涂鸦和贴纸预览"
              >
                <JournalSnapshot data={data} />
              </div>
              <details>
                <summary>高级：修改贴纸、涂鸦及画纸数据</summary>
                <p>
                  坐标为 0～1000，贴纸中心为 50～950；最多 24 笔、1800 个点、16
                  张贴纸、50 个积木。每笔支持 tool 和 width；电量使用 continuous
                  模式的 0～100。修改后先应用，再保存。
                </p>
                <textarea
                  className="journal-admin-json"
                  value={raw}
                  disabled={busy}
                  onChange={(e) => setRaw(e.target.value)}
                />
                <button
                  disabled={busy}
                  onClick={() => {
                    try {
                      const parsed = journalDataSchema.safeParse(
                        JSON.parse(raw),
                      );
                      if (!parsed.success) throw Error();
                      update(parsed.data);
                      setError('');
                    } catch {
                      setError('JSON 格式或字段不合法，尚未应用。');
                    }
                  }}
                >
                  应用数据到编辑区
                </button>
              </details>
              <footer>
                <button disabled={busy || !dirty} onClick={() => void save()}>
                  保存修改
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    setSelected(undefined);
                    setData(undefined);
                  }}
                >
                  关闭
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  永久删除
                </button>
              </footer>
            </>
          ) : (
            <p className="muted">选择左侧日期，查看和管理记录。</p>
          )}
        </section>
      </div>
    </div>
  );
}
