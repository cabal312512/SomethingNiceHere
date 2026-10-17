import { useState } from 'react';
import type { AuditEntry, Page } from '@snh/contracts/admin';
import { labels, fullDate } from './admin-labels';
import { useData } from './use-admin-data';
import { Icon, Empty, Loading, ErrorMessage, Pager } from './AdminUI';
import { defaults, queryString } from './record-filters';

export function Audit() {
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
