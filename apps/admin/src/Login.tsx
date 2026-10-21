import { useEffect, useState, type FormEvent } from 'react';
import { request, explain } from './api';
import type { Login } from './admin-types';
import { Icon, ErrorMessage } from './AdminUI';

export function LoginScreen({ onLogin }: { onLogin: (login: Login) => void }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [proof, setProof] = useState<{
      challenge: string;
      image: string;
      expiresAt: number;
    }>(),
    [captcha, setCaptcha] = useState(''),
    [revision, setRevision] = useState(0),
    [captchaBusy, setCaptchaBusy] = useState(true);
  function refreshCaptcha() {
    setProof(undefined);
    setCaptcha('');
    setCaptchaBusy(true);
    setRevision((value) => value + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    void request<NonNullable<typeof proof>>('/captcha', {
      signal: controller.signal,
    })
      .then((value) => {
        if (controller.signal.aborted) return;
        setProof(value);
        setCaptchaBusy(false);
        timer = setTimeout(
          refreshCaptcha,
          Math.max(0, value.expiresAt - Date.now()),
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCaptchaBusy(false);
        setError(explain(error));
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [revision]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || captchaBusy || !proof) return;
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
          challenge: proof.challenge,
          captcha,
        },
      });
      form.reset();
      onLogin(result);
    } catch (error) {
      setError(explain(error));
      refreshCaptcha();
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
        <h1>管理员登录</h1>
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
        <label>
          人机验证
          <span className="admin-captcha-row">
            <input
              name="captcha"
              aria-label="输入图片中的字母和数字"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="图片验证码"
              maxLength={8}
              value={captcha}
              onChange={(event) => setCaptcha(event.target.value.toUpperCase())}
              required
            />
            <button
              type="button"
              className="admin-captcha-image"
              disabled={busy || captchaBusy}
              aria-label="换一张验证码"
              onClick={() => {
                setError('');
                refreshCaptcha();
              }}
            >
              {proof ? (
                <img
                  src={proof.image}
                  alt="验证码，点击换一张"
                  width="174"
                  height="56"
                />
              ) : (
                <span>{captchaBusy ? '正在加载…' : '点击重新加载'}</span>
              )}
            </button>
          </span>
          <small>不区分大小写，点击图片可换一张。</small>
        </label>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <button
          className="primary login-submit"
          disabled={busy || captchaBusy || !proof}
        >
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
