import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AdminItem } from '@snh/contracts/admin';
import { request, setCsrf, explain } from './api';
import './style.css';
import './plain.css';
import Database, { type DatabaseFocus } from './Database';
import Tags from './Tags';
import Backup from './Backup';
import RelayAdmin from './Relay';
import JournalAdmin from './Journal';
import CanvasAdmin from './Canvas';
import type { View, Login } from './admin-types';
import { Icon, Loading, ErrorMessage } from './AdminUI';
import { LoginScreen } from './Login';
import { Overview } from './Overview';
import { Records } from './Records';
import { Controls } from './Controls';
import { Audit } from './Audit';
import { FeatureControls, AccountAccess } from './FeatureControls';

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
  const owner = login.actor.role === 'owner';
  const groups: { title: string; items: [View, string][] }[] = [
    { title: '工作概览', items: [['overview', '概览']] },
    {
      title: '内容与审核',
      items: [
        ['review', '审核工作台'],
        ['reports', '举报处理'],
        ['content', '内容库'],
        ['tags', '标签管理'],
        ['trash', '回收站'],
      ],
    },
    ...(owner
      ? [
          {
            title: '功能管理',
            items: [
              ['features', '功能开放'],
              ['relay', '下一句接力'],
              ['journal', '心情小记'],
              ['canvas', '一起画'],
            ] as [View, string][],
          },
        ]
      : []),
    {
      title: '站点与维护',
      items: [
        ...(owner
          ? ([
              ['controls', '运营设置'],
              ['access', '账号与访问'],
              ['database', '数据库'],
              ['backup', '数据备份'],
            ] as [View, string][])
          : []),
        ['audit', '操作记录'],
      ],
    },
  ];
  const menu = groups.flatMap((g) => g.items);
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
          {groups.map((group) => (
            <div className="nav-group" key={group.title}>
              <span className="nav-group-label">{group.title}</span>
              {group.items.map(([id, label]) => (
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
            </div>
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
            <Controls
              onFeatures={() => setView('features')}
              onAccess={() => setView('access')}
            />
          ) : view === 'features' ? (
            <FeatureControls navigate={setView} />
          ) : view === 'access' ? (
            <AccountAccess onRevoke={() => logout(true)} navigate={setView} />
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
            <CanvasAdmin onFeatures={() => setView('features')} />
          ) : view === 'journal' ? (
            <JournalAdmin />
          ) : view === 'relay' ? (
            <RelayAdmin onFeatures={() => setView('features')} />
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
