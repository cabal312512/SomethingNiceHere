import { useState } from 'react';
import type { AdminOverview } from '@snh/contracts/admin';
import type { View } from './admin-types';
import { names, labels, date } from './admin-labels';
import { useData } from './use-admin-data';
import { Icon, Empty, Loading, ErrorMessage } from './AdminUI';

export function Overview({ navigate }: { navigate: (view: View) => void }) {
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
            <button className="link" onClick={() => navigate('features')}>
              功能开放 ↗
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
