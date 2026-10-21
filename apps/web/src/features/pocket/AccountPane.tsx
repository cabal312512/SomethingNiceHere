import { LoadingMark, LoadingState } from '../../components/LoadingState';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { api } from '@snh/api-client';
import type { Locale } from '@snh/contracts';
import type { AccountContext } from '@snh/contracts/account';
import { Icon } from '../../components/Icon';
import { accountCopy, accountError } from './account-copy';
import { HelpHint } from './HelpHint';
import { AccountWelcomeArt } from './AccountWelcomeArt';
import { FeatureCover } from '../../components/FeatureGate';
import { useSiteSettings } from '../../lib/site-controls';

export function AccountPane({
  locale,
  context,
  reload,
  notify,
  code,
  setCode,
  initialChallenge,
}: {
  locale: Locale;
  context: AccountContext;
  reload: () => Promise<void>;
  notify: (text: string) => void;
  code: string;
  setCode: (code: string) => void;
  initialChallenge?: { challenge: string; image: string };
}) {
  const { registrationEnabled } = useSiteSettings();
  const t = accountCopy(locale),
    a = context.account;
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const registrationClosed = mode === 'register' && !registrationEnabled;
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState(''),
    [current, setCurrent] = useState(''),
    [recovery, setRecovery] = useState(''),
    [email, setEmail] = useState(a?.email ?? '');
  const [merge, setMerge] = useState(true),
    [show, setShow] = useState(false),
    [captcha, setCaptcha] = useState(''),
    [challenge, setChallenge] = useState<{
      challenge: string;
      image: string;
    } | null>(initialChallenge ?? null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [keepSeparate, setKeepSeparate] = useState(false),
    [closing, setClosing] = useState(false),
    [closeMode, setCloseMode] = useState<'keep' | 'erase'>('keep');
  const requestId = useRef(0);
  const firstChallenge = useRef(true);
  const previousRegistrationEnabled = useRef(registrationEnabled);
  useEffect(() => {
    setEmail(a?.email ?? '');
  }, [a?.id, a?.email]);
  async function refresh() {
    const id = ++requestId.current;
    setChallenge(null);
    setCaptcha('');
    if (registrationClosed) return;
    try {
      const image = await api.captcha(mode);
      if (requestId.current === id) setChallenge(image);
    } catch (err) {
      if (requestId.current === id) setError(accountError(err, t));
    }
  }
  useEffect(() => {
    setError('');
    setPassword('');
    setRepeat('');
    setCurrent('');
    setRecovery('');
    setEmail(a?.email ?? '');
    setKeepSeparate(false);
    setClosing(false);
    if (!a && (!firstChallenge.current || !initialChallenge)) void refresh();
    firstChallenge.current = false;
    return () => {
      requestId.current++;
    };
  }, [a?.id, mode]);
  useEffect(() => {
    const changed = previousRegistrationEnabled.current !== registrationEnabled;
    previousRegistrationEnabled.current = registrationEnabled;
    if (!changed || a || mode !== 'register') return;
    requestId.current++;
    setCaptcha('');
    setError('');
    if (registrationEnabled) void refresh();
    else setChallenge(null);
  }, [registrationEnabled, a?.id, mode]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      await reload();
    } catch (err) {
      setError(accountError(err, t));
    } finally {
      setBusy(false);
    }
  }
  async function authenticate(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || registrationClosed) return;
    if (mode !== 'login' && password !== repeat) {
      setError(t.mismatch);
      return;
    }
    await run(async () => {
      const fields = {
        username,
        password,
        challenge: challenge.challenge,
        captcha,
      };
      try {
        if (mode === 'register') {
          const result = await api.register({ ...fields, merge });
          setCode(result.recoveryCode);
        } else if (mode === 'reset') {
          const result = await api.resetPassword({
            ...fields,
            recoveryCode: recovery.trim(),
          });
          setCode(result.recoveryCode);
          notify(t.resetDone);
          setMode('login');
        } else await api.login(fields);
        setPassword('');
        setRepeat('');
        setCurrent('');
      } finally {
        await refresh();
      }
    });
  }
  const date = (value: number) =>
    new Intl.DateTimeFormat(
      { zh: 'zh-CN', en: 'en', ja: 'ja', ko: 'ko' }[locale],
      { dateStyle: 'medium', timeStyle: 'short' },
    ).format(value);
  const pass = (
    label: string,
    value: string,
    change: (value: string) => void,
    newPass = false,
  ) => (
    <label className="account-field">
      <span>{label}</span>
      <span className="password-shell">
        <input
          aria-label={label}
          required
          type={show ? 'text' : 'password'}
          minLength={newPass ? 12 : 1}
          maxLength={128}
          autoComplete={newPass ? 'new-password' : 'current-password'}
          value={value}
          placeholder={newPass ? t.passwordHint : undefined}
          onChange={(e) => change(e.target.value)}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={show ? t.hide : t.show}
          aria-pressed={show}
          onClick={() => setShow(!show)}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="m3 3 18 18" />}
          </svg>
        </button>
      </span>
    </label>
  );
  return (
    <div className="account-pane">
      {code && (
        <section className="account-recovery-code" role="status">
          <div className="account-section-title">
            <Icon name="spark" />
            <h3>{t.recovery}</h3>
          </div>
          <p>{t.recoveryHint}</p>
          <code>{code}</code>
          <small>{t.recoveryOnce}</small>
          <div className="account-actions">
            <button
              className="button secondary"
              onClick={() =>
                void navigator.clipboard
                  .writeText(code)
                  .then(() => notify(t.copied))
                  .catch(() => setError(t.error))
              }
            >
              {t.copy}
            </button>
            <button className="button primary" onClick={() => setCode('')}>
              {t.savedCode}
              <Icon name="check" size={16} />
            </button>
          </div>
        </section>
      )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {!a ? (
        <section className="account-welcome" data-mode={mode}>
          <header className="account-welcome-heading">
            <AccountWelcomeArt />
            <div className="account-welcome-copy">
              <h3>{t.guest}</h3>
              <p>{t.guestHint}</p>
            </div>
          </header>
          <div
            className="account-mode-switch"
            role="tablist"
            aria-label={t.account}
          >
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                disabled={busy}
                onClick={() => setMode(m)}
              >
                {t[m]}
              </button>
            ))}
          </div>
          <form
            className={`account-form feature-gate ${registrationClosed ? 'feature-disabled' : ''}`}
            data-mode={mode}
            onSubmit={(event) => void authenticate(event)}
          >
            <div
              className="feature-gate-content"
              inert={registrationClosed || undefined}
            >
              {mode === 'reset' && <h3>{t.reset}</h3>}
              <label className="account-field">
                <span>{t.username}</span>
                <input
                  required
                  name="username"
                  aria-label={t.username}
                  autoComplete="username"
                  minLength={3}
                  maxLength={24}
                  pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,23}"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-describedby="username-hint"
                />
                {mode === 'register' && (
                  <small id="username-hint">{t.usernameHint}</small>
                )}
              </label>
              {mode === 'reset' && (
                <label className="account-field">
                  <span>{t.recovery}</span>
                  <input
                    required
                    autoComplete="off"
                    maxLength={64}
                    minLength={64}
                    pattern="[a-fA-F0-9]{64}"
                    value={recovery}
                    onChange={(e) => setRecovery(e.target.value)}
                  />
                </label>
              )}
              {pass(
                mode === 'reset' ? t.newPassword : t.password,
                password,
                setPassword,
                mode !== 'login',
              )}
              {mode !== 'login' &&
                pass(t.confirmPassword, repeat, setRepeat, true)}
              <label className="account-field">
                <span>{t.captcha}</span>
                <span className="captcha-row">
                  <button
                    type="button"
                    className="captcha-image"
                    aria-label={t.refresh}
                    aria-busy={!challenge}
                    disabled={busy}
                    onClick={() => void refresh()}
                  >
                    {challenge ? (
                      <img
                        src={challenge.image}
                        alt={t.captcha}
                        width="148"
                        height="48"
                      />
                    ) : (
                      <span className="captcha-loading" aria-hidden="true">
                        <LoadingMark kind="pocket" />
                      </span>
                    )}
                    <span className="captcha-refresh" aria-hidden="true">
                      <Icon name="refresh" size={15} />
                    </span>
                  </button>
                  <input
                    required
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={8}
                    value={captcha}
                    aria-label={t.captchaHint}
                    onChange={(e) => setCaptcha(e.target.value)}
                  />
                </span>
              </label>
              {mode === 'register' && (
                <label className="account-check">
                  <input
                    type="checkbox"
                    checked={merge}
                    onChange={(e) => setMerge(e.target.checked)}
                  />
                  <span>{t.upgrade}</span>
                </label>
              )}
              <div className="account-actions">
                <button
                  className="button primary"
                  disabled={busy || !challenge}
                >
                  {busy ? (
                    <LoadingState inline kind="pocket" label={t[mode]} />
                  ) : (
                    t[mode]
                  )}
                  <Icon name="arrow" size={17} />
                </button>
                {mode === 'login' ? (
                  <button
                    type="button"
                    className="text-button"
                    disabled={busy}
                    onClick={() => setMode('reset')}
                  >
                    {t.forgot}
                  </button>
                ) : mode === 'reset' ? (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setMode('login')}
                  >
                    {t.back}
                  </button>
                ) : null}
              </div>
            </div>
            {registrationClosed && <FeatureCover locale={locale} />}
          </form>
        </section>
      ) : (
        <>
          <div className="account-identity">
            <div>
              <span className="account-eyebrow">{t.account}</span>
              <h3>{a.username}</h3>
              <small>
                {t.created} {date(a.createdAt)}
              </small>
            </div>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api.logout();
                  setMode('login');
                })
              }
            >
              {t.logout}
              <Icon name="back" size={16} />
            </button>
          </div>
          {!!(
            context.guest.posts +
            context.guest.interactions +
            context.guest.receipts
          ) && (
            <section
              className={`account-merge ${keepSeparate ? 'merge-held' : ''}`}
            >
              <div className="account-section-title">
                <Icon name="pocket" />
                <h3>{t.mergeTitle}</h3>
              </div>
              <div className="account-counts">
                <span>
                  {context.guest.posts} {t.posts}
                </span>
                <span>
                  {context.guest.interactions}{' '}
                  {
                    {
                      zh: '次互动',
                      en: 'interactions',
                      ja: '回の操作',
                      ko: '개 활동',
                    }[locale]
                  }
                </span>
                <span>
                  {context.guest.receipts}{' '}
                  {
                    {
                      zh: '份回执',
                      en: 'receipts',
                      ja: '件のお礼',
                      ko: '개 후기',
                    }[locale]
                  }
                </span>
              </div>
              <p>{t.mergeHint}</p>
              <div className="account-actions">
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.merge();
                      notify(t.merged);
                    })
                  }
                >
                  {t.merge}
                  <Icon name="plus" size={16} />
                </button>
                {!keepSeparate && (
                  <button
                    className="text-button"
                    onClick={() => setKeepSeparate(true)}
                  >
                    {t.separate}
                  </button>
                )}
              </div>
            </section>
          )}
          <section className="account-section account-contact">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  await api.email(email.trim());
                  notify(
                    {
                      zh: '已保存',
                      en: 'Saved',
                      ja: '保存しました',
                      ko: '저장했어요',
                    }[locale],
                  );
                });
              }}
            >
              <label className="account-field">
                <span className="account-label-with-help">
                  {t.email}
                  <small>{t.optional}</small>
                  <HelpHint text={t.emailHelp} />
                </span>
                <input
                  type="email"
                  aria-label={t.email}
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <div className="account-field-footer">
                <span>{t.emailLabel}</span>
                <button className="button secondary" disabled={busy}>
                  {{ zh: '保存', en: 'Save', ja: '保存', ko: '저장' }[locale]}
                  <Icon name="check" size={16} />
                </button>
              </div>
            </form>
          </section>
          <div className="account-section-title security-title">
            <Icon name="tune" />
            <h3>{t.security}</h3>
          </div>
          <div className="account-security-grid">
            <details className="account-disclosure">
              <summary>
                {t.changePassword}
                <Icon name="plus" size={16} />
              </summary>
              <form
                className="account-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (password !== repeat) {
                    setError(t.mismatch);
                    return;
                  }
                  void run(async () => {
                    await api.password(current, password);
                    setCurrent('');
                    setPassword('');
                    setRepeat('');
                    notify(t.changed);
                  });
                }}
              >
                {pass(t.currentPassword, current, setCurrent)}
                {pass(t.newPassword, password, setPassword, true)}
                {pass(t.confirmPassword, repeat, setRepeat, true)}
                <button className="button primary" disabled={busy}>
                  {t.changePassword}
                  <Icon name="check" size={16} />
                </button>
              </form>
            </details>
            <details className="account-disclosure">
              <summary>
                {t.recovery}
                <Icon name="plus" size={16} />
              </summary>
              <p>{t.recoveryHint}</p>
              <form
                className="account-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    setCode((await api.recoveryCode(current)).recoveryCode);
                    setCurrent('');
                  });
                }}
              >
                {pass(t.currentPassword, current, setCurrent)}
                <button className="button secondary" disabled={busy}>
                  {t.renew}
                  <Icon name="refresh" size={16} />
                </button>
              </form>
            </details>
            <details className="account-disclosure">
              <summary>
                {t.devices}
                <Icon name="plus" size={16} />
              </summary>
              <div className="account-devices">
                {context.sessions.map((device) => (
                  <div className="account-device" key={device.id}>
                    <Icon name="globe" size={21} />
                    <div>
                      <strong>{device.device}</strong>
                      {device.current && (
                        <span className="current-device">{t.thisDevice}</span>
                      )}
                      <small>
                        {t.active} {date(device.lastSeenAt)}
                      </small>
                    </div>
                    {!device.current && (
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() =>
                          void run(() =>
                            api.revokeDevice(device.id).then(() => undefined),
                          )
                        }
                      >
                        {t.revoke}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {context.sessions.length > 1 && (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      api.revokeOtherDevices().then(() => undefined),
                    )
                  }
                >
                  {t.revokeOthers}
                </button>
              )}
            </details>
          </div>
          <section className="account-close">
            <button
              className="text-button"
              aria-expanded={closing}
              onClick={() => setClosing(!closing)}
            >
              {t.close}
            </button>
            {closing && (
              <form
                className="account-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    await api.closeAccount(current, closeMode);
                    setMode('login');
                    setCurrent('');
                    setCode('');
                  });
                }}
              >
                <p>{t.closeHint}</p>
                {pass(t.currentPassword, current, setCurrent)}
                <div className="account-close-choices">
                  {(['keep', 'erase'] as const).map((value) => (
                    <label className="account-check" key={value}>
                      <input
                        type="radio"
                        name="close-mode"
                        value={value}
                        checked={closeMode === value}
                        onChange={() => setCloseMode(value)}
                      />
                      <span>{t[value]}</span>
                    </label>
                  ))}
                </div>
                <button className="button danger" disabled={busy}>
                  {t.closeConfirm}
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </div>
  );
}
