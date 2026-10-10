import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  moodPresets,
  categoryPresets,
  conditionPresets,
  type TagRecord,
  type TagQuery,
  type AdminTagInput,
} from '@snh/contracts';
import { request, explain } from './api';
import { SourceBadges, StatusTag } from './DataBadges';
import { reviewLabels } from './review-labels';
import './tags.css';

const scopes = { mood: '心情', category: '展厅类别', condition: '信件受众' };
const languageNames = {
  zh: '中文',
  en: '英文',
  ja: '日文',
  ko: '韩文',
  other: '其他',
};
const presets = {
  mood: moodPresets,
  category: categoryPresets,
  condition: conditionPresets,
};
const statusNames = {
  pending: '待审核',
  published: '已发布',
  rejected: '已拒绝',
  hidden: '已隐藏',
  deleted: '已删除',
};
type Result = {
  items: TagRecord[];
  total: number;
  page: number;
  limit: number;
};
const date = (value: number) =>
  new Date(value).toLocaleString('zh-CN', { hour12: false });

export default function Tags({
  onDatabase,
}: {
  onDatabase?: (id: string) => void;
}) {
  const [scope, setScope] = useState('');
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<TagQuery['sort']>('newest');
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [data, setData] = useState<Result>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<TagRecord | 'new' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({
      status,
      q: search,
      sort,
      page: String(page),
      limit: '30',
      ...(scope ? { scope } : {}),
    });
    void request<Result>(`/tags?${query}`, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(explain(e));
      });
    return () => controller.abort();
  }, [scope, status, search, sort, page, revision]);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  async function change(row: TagRecord, next: TagRecord['status']) {
    if (row.reviewFlags.length && next === 'published') {
      setEditing({ ...row, status: next });
      return;
    }
    setBusy(true);
    setError('');
    try {
      await request(`/tags/${row.id}`, {
        method: 'PUT',
        body: {
          version: row.version,
          label: row.label,
          locale: row.locale,
          translations: row.translations,
          aliases: row.aliases,
          target: row.target,
          status: next,
        },
      });
      refresh((n) => n + 1);
    } catch (e) {
      setError(explain(e));
      refresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="tags-workbench">
      <p className="tags-note">
        新标签始终需要人工审核；通过后全站共用。标签不绑定访客。修改关联、别名会统一影响搜索匹配，隐藏或删除标签不会删除已有投稿。
      </p>
      <div className="tags-toolbar">
        <label>
          分类
          <select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              setPage(1);
            }}
          >
            <option value="">全部分类</option>
            {Object.entries(scopes).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          状态
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">所有已有标签</option>
            {Object.entries(statusNames).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          搜索
          <input
            value={search}
            placeholder="名称 / 别名 / 翻译"
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          排序
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as TagQuery['sort']);
              setPage(1);
            }}
          >
            <option value="newest">最新在前</option>
            <option value="oldest">最早在前</option>
            <option value="label">按名称</option>
            <option value="status">按状态</option>
          </select>
        </label>
        <button
          onClick={() => {
            setEditing('new');
            setError('');
          }}
        >
          添加标签
        </button>
        <button onClick={() => refresh((n) => n + 1)}>刷新</button>
      </div>
      <p className="tags-legend">
        <span className="data-tag source-seed">预设 / 灰</span>
        <span className="data-tag source-user">用户提议 / 绿</span>
        <span className="data-tag source-admin">后台添加 / 黄</span>
        <span className="data-tag source-edited">后台修改 / 橙</span>
      </p>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="tags-table-scroll">
        <table>
          <thead>
            <tr>
              <th>标签</th>
              <th>状态</th>
              <th>来源</th>
              <th>分类</th>
              <th>关联 / 别名</th>
              <th>检查提示</th>
              <th>时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.label}</strong>
                  <small>{row.value}</small>
                  <small>原始语言：{languageNames[row.locale]}</small>
                </td>
                <td>
                  <StatusTag status={row.status} />
                </td>
                <td>
                  <SourceBadges provenance={row.provenance} context="tags" />
                </td>
                <td>{scopes[row.scope]}</td>
                <td>
                  {row.target ?? '独立标签'}
                  {row.aliases.length > 0 && (
                    <small>{row.aliases.join(' · ')}</small>
                  )}
                </td>
                <td>
                  {row.reviewFlags.length ? (
                    <span
                      className="data-tag status-rejected"
                      title={row.reviewFlags
                        .map((flag) => reviewLabels[flag] ?? flag)
                        .join(' / ')}
                    >
                      需人工确认（{row.reviewFlags.length}）
                    </span>
                  ) : (
                    '无命中'
                  )}
                </td>
                <td>
                  <small>提交：{date(row.createdAt)}</small>
                  <small>更新：{date(row.updatedAt)}</small>
                </td>
                <td>
                  <div className="tags-row-actions">
                    <button disabled={busy} onClick={() => setEditing(row)}>
                      查看 / 编辑
                    </button>
                    {onDatabase && (
                      <button
                        disabled={busy}
                        onClick={() => onDatabase(row.id)}
                      >
                        查看数据库
                      </button>
                    )}
                    {row.status === 'pending' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => void change(row, 'published')}
                        >
                          通过
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => void change(row, 'rejected')}
                        >
                          拒绝
                        </button>
                      </>
                    )}
                    {row.status === 'published' && (
                      <button
                        disabled={busy}
                        onClick={() => void change(row, 'hidden')}
                      >
                        隐藏
                      </button>
                    )}
                    {['rejected', 'hidden', 'deleted'].includes(row.status) && (
                      <button
                        disabled={busy}
                        onClick={() => void change(row, 'pending')}
                      >
                        重新审核
                      </button>
                    )}
                    {row.value.startsWith('custom:') &&
                      row.status !== 'deleted' && (
                        <button
                          disabled={busy}
                          onClick={() => void change(row, 'deleted')}
                        >
                          删除标签
                        </button>
                      )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.items.length && (
          <p className="tags-note">当前筛选下没有标签。</p>
        )}
      </div>
      <div className="tags-pagination">
        <span>
          共 {data?.total ?? 0} 个 · 第 {page} 页
        </span>
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          上一页
        </button>
        <button
          disabled={!data || page * 30 >= data.total}
          onClick={() => setPage(page + 1)}
        >
          下一页
        </button>
      </div>
      {editing && (
        <TagEditor
          row={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}
function TagEditor({
  row,
  onClose,
  onSaved,
}: {
  row?: TagRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState<TagRecord['scope']>(
    row?.scope ?? 'category',
  );
  const [label, setLabel] = useState(row?.label ?? '');
  const [locale, setLocale] = useState<TagRecord['locale']>(
    row?.locale ?? 'zh',
  );
  const [status, setStatus] = useState<TagRecord['status']>(
    row?.status ?? 'published',
  );
  const [target, setTarget] = useState(row?.target ?? '');
  const [aliases, setAliases] = useState(row?.aliases.join('\n') ?? '');
  const [translations, setTranslations] = useState(row?.translations ?? {});
  const [risk, setRisk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [topicNames, setTopicNames] = useState<Record<string, string>>({});
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void request<Result>(`/tags?status=all&scope=${scope}&limit=100`, {
      signal: controller.signal,
    })
      .then((result) =>
        setTopicNames(
          Object.fromEntries(
            result.items.map((tag) => [
              tag.value,
              tag.translations.zh ?? tag.label,
            ]),
          ),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [scope]);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body: AdminTagInput = {
      scope,
      label,
      locale,
      status,
      target: target || null,
      aliases: aliases
        .split(/\n/)
        .map((v) => v.trim())
        .filter(Boolean),
      translations: Object.fromEntries(
        Object.entries(translations)
          .map(([k, v]) => [k, v.trim()])
          .filter(([, v]) => v),
      ),
      acknowledgeRisk: risk,
    };
    try {
      await request(row ? `/tags/${row.id}` : '/tags', {
        method: row ? 'PUT' : 'POST',
        body: row
          ? {
              ...Object.fromEntries(
                Object.entries(body).filter(([k]) => k !== 'scope'),
              ),
              version: row.version,
            }
          : body,
      });
      onSaved();
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      className="tag-editor"
      ref={dialog}
      aria-label={row ? '编辑标签' : '添加标签'}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={(e) => void save(e)}>
        <header>
          <h2>{row ? '编辑标签' : '添加标签'}</h2>
          <button type="button" disabled={busy} onClick={onClose}>
            关闭
          </button>
        </header>
        {row && (
          <p className="tags-note">
            标识 {row.value}{' '}
            固定，修改名称不影响原投稿。预设标签不可删除，可隐藏。关联只能选择同分类的预设主题；别名是全站共用的同义表达。
          </p>
        )}
        <div className="tag-editor-grid">
          <label>
            分类
            <select
              disabled={!!row || busy}
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as TagRecord['scope']);
                setTarget('');
              }}
            >
              {Object.entries(scopes).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            名称
            <input
              required
              maxLength={24}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
          <label>
            原始语言
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as TagRecord['locale'])}
            >
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            状态
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TagRecord['status'])}
            >
              {Object.entries(statusNames)
                .filter(
                  ([k]) =>
                    k !== 'deleted' || !row || row.value.startsWith('custom:'),
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
          <label>
            关联主题
            <select
              disabled={!!row && !row.value.startsWith('custom:')}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">独立标签，不自动归类</option>
              {presets[scope].map((value) => (
                <option key={value} value={value}>
                  {topicNames[value]
                    ? `${topicNames[value]} · ${value}`
                    : value}
                </option>
              ))}
            </select>
          </label>
          <label>
            别名（每行一个，最多24个）
            <textarea
              value={aliases}
              onChange={(e) => setAliases(e.target.value)}
              rows={3}
            />
          </label>
          {(['zh', 'en', 'ja', 'ko'] as const).map((lang) => (
            <label key={lang}>
              {
                {
                  zh: '中文显示名',
                  en: '英文显示名',
                  ja: '日文显示名',
                  ko: '韩文显示名',
                }[lang]
              }
              <input
                maxLength={80}
                value={translations[lang] ?? ''}
                onChange={(e) =>
                  setTranslations({ ...translations, [lang]: e.target.value })
                }
              />
            </label>
          ))}
        </div>
        {row?.reviewFlags.length ? (
          <p className="tags-risk">
            自动检查提示：
            {row.reviewFlags
              .map((flag) => reviewLabels[flag] ?? flag)
              .join(' / ')}
            。标签不会自动通过，请先核对内容和别名。
          </p>
        ) : null}
        <label className="tags-risk-confirm">
          <input
            type="checkbox"
            checked={risk}
            onChange={(e) => setRisk(e.target.checked)}
          />
          我已人工核对，确认允许发布含检查提示的标签（有命中时必须勾选）
        </label>
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        <footer>
          <button type="button" disabled={busy} onClick={onClose}>
            取消
          </button>
          <button disabled={busy}>{busy ? '保存中…' : '保存'}</button>
        </footer>
      </form>
    </dialog>
  );
}
