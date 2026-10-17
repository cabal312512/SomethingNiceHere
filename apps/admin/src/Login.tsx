import { useState, type FormEvent } from 'react';
import { request, explain } from './api';
import type { Login } from './admin-types';
import { Icon, ErrorMessage } from './AdminUI';

export function LoginScreen({ onLogin }: { onLogin: (login: Login) => void }) {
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
