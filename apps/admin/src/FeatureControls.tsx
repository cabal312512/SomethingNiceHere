import { useState } from 'react';
import type { FeatureAvailability, ManagedFeature } from '@snh/contracts/admin';
import { request, explain } from './api';
import { Toggle } from './Controls';
import { useData } from './use-admin-data';
import { Loading, ErrorMessage } from './AdminUI';
import type { View } from './admin-types';
import { names } from './admin-labels';

const groups: {
  title: string;
  items: { id: ManagedFeature; name: string; hint: string; view?: View }[];
}[] = [
  {
    title: '协作与个人记录',
    items: [
      {
        id: 'canvas',
        name: '一起画',
        hint: '停用画布操作，保留工具栏与返回。',
        view: 'canvas',
      },
      {
        id: 'relay',
        name: '故事接龙',
        hint: '暂停分配、接下和续写，保留已有故事与草稿。',
        view: 'relay',
      },
      {
        id: 'journal',
        name: '心情小记',
        hint: '暂停记录、作画与扭蛋，保留已保存的数据。',
        view: 'journal',
      },
    ],
  },
  {
    title: '小功能 · 分别控制',
    items: [
      { id: 'borrow', name: names.borrow, hint: '停用此功能的详情卡片。' },
      { id: 'found', name: names.found, hint: '停用此功能的详情卡片。' },
      { id: 'patch', name: names.patch, hint: '停用此功能的详情卡片。' },
      { id: 'letter', name: names.letter, hint: '停用此功能的详情卡片。' },
    ],
  },
];

export function FeatureControls({
  accountOnly = false,
  navigate,
}: {
  accountOnly?: boolean;
  navigate: (view: View) => void;
}) {
  const [revision, setRevision] = useState(0);
  const {
    data,
    loading,
    error: loadError,
  } = useData<FeatureAvailability>('/features', revision, true);
  const [busy, setBusy] = useState<ManagedFeature | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function toggle(id: ManagedFeature, enabled: boolean, name: string) {
    if (!data || busy) return;
    setBusy(id);
    setError('');
    setMessage('');
    try {
      await request(`/features/${id}`, {
        method: 'PUT',
        body: { enabled, previous: data[id] },
      });
      setMessage(`${name}已${enabled ? '开放' : '停用'}。`);
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(null);
      setRevision((v) => v + 1);
    }
  }
  const sections = accountOnly
    ? [
        {
          title: '注册访问',
          items: [
            {
              id: 'registration' as const,
              name: '开放注册',
              hint: '关闭后拒绝新用户注册；已有账号仍可登录，后台仍可创建账号。',
            },
          ],
        },
      ]
    : groups;
  return (
    <div className="settings feature-settings" aria-busy={loading || !!busy}>
      {!accountOnly && (
        <p className="settings-intro">
          开关即时生效。停用时入口保留，对应操作卡片显示“该功能暂时停用”。
        </p>
      )}
      {(error || loadError) && (
        <ErrorMessage>{error || loadError}</ErrorMessage>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      {loading && !data ? (
        <Loading />
      ) : (
        sections.map((group) => (
          <section className="panel" key={group.title}>
            <div className="section-heading">
              <h3>{group.title}</h3>
            </div>
            {group.items.map((item) => (
              <div className="setting-row feature-setting-row" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.hint}</p>
                </div>
                <div className="feature-setting-actions">
                  {'view' in item && item.view && (
                    <button
                      className="link"
                      onClick={() => navigate(item.view!)}
                    >
                      管理内容 ↗
                    </button>
                  )}
                  <span
                    className={`feature-setting-state ${data?.[item.id] ? 'is-enabled' : ''}`}
                  >
                    {data?.[item.id] ? '已开放' : '已停用'}
                  </span>
                  <Toggle
                    checked={data?.[item.id] ?? false}
                    label={
                      item.id === 'registration'
                        ? item.name
                        : item.name + '开放'
                    }
                    disabled={!data || loading || !!busy}
                    onChange={(v) => void toggle(item.id, v, item.name)}
                  />
                </div>
              </div>
            ))}
          </section>
        ))
      )}
      {!accountOnly && (
        <p className="subtle">
          小游戏与主页互动区持续开放。全站只读和内容语言分配在
          <button className="link" onClick={() => navigate('controls')}>
            前往运营设置 ↗
          </button>
          中调整。
        </p>
      )}
    </div>
  );
}

export function AccountAccess({
  onRevoke,
  navigate,
}: {
  onRevoke: () => Promise<void>;
  navigate: (view: View) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="settings">
      <FeatureControls accountOnly navigate={navigate} />
      <section className="panel security-panel">
        <div>
          <h3>管理员会话</h3>
          <p className="subtle">让当前管理员账户在所有浏览器退出登录。</p>
        </div>
        <button
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (!window.confirm('撤销所有管理员会话？当前窗口也会退出。'))
              return;
            setBusy(true);
            try {
              await onRevoke();
            } catch (e) {
              setError(explain(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          退出所有设备
        </button>
      </section>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <p className="subtle">
        注册账号的查询、创建和维护在
        <button className="link" onClick={() => navigate('database')}>
          数据库 · 注册账号
        </button>
        中进行。
      </p>
    </div>
  );
}
