import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AccountView } from '@snh/contracts/account';
import { request, explain } from './api';
export function AccountCreator({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [email, setEmail] = useState(''),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [created, setCreated] = useState<{
      account: AccountView;
      recoveryCode: string;
    }>();
  useEffect(() => {
    dialog.current?.showModal();
    return () => dialog.current?.close();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || created) return;
    setBusy(true);
    setError('');
    try {
      const result = await request<{
        account: AccountView;
        recoveryCode: string;
      }>('/accounts', { method: 'POST', body: { username, password, email } });
      setPassword('');
      setCreated(result);
      onCreated(result.account.id);
    } catch (error) {
      setError(explain(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="db-editor"
      aria-labelledby="create-account-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <header>
          <h2 id="create-account-title">新增注册账号</h2>
          <button
            type="button"
            disabled={busy}
            aria-label="关闭"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {created ? (
          <>
            <p>
              已创建 <strong>{created.account.username}</strong>
              。用户可以在前台正常登录；来源标记为“后台添加”。
            </p>
            <label>
              账号恢复码
              <textarea
                rows={3}
                readOnly
                value={created.recoveryCode}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <p className="db-warning">
              恢复码仅在本次创建后显示，请交给用户保存。数据库只保存哈希，关闭后不能重新查看。
            </p>
            <footer>
              <button type="button" onClick={onClose}>
                完成
              </button>
            </footer>
          </>
        ) : (
          <>
            <p>创建独立账号，不关联已有访客的数据，也不会登录该用户。</p>
            <label>
              用户名
              <input
                required
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,23}"
                autoComplete="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <small>
                3～24 位，可用字母、数字、下划线、点和连字符；不区分大小写。
              </small>
            </label>
            <label>
              初始密码
              <input
                type={visible ? 'text' : 'password'}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <small>12～128 位，用户登录后可以自行修改。</small>
            </label>
            <label className="db-check">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
              />
              显示本次输入的密码
            </label>
            <label>
              联系邮箱（选填）
              <input
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <small>无法用于验证，仅供站长联系用户。</small>
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <footer>
              <button type="button" disabled={busy} onClick={onClose}>
                取消
              </button>
              <button disabled={busy}>{busy ? '创建中…' : '创建账号'}</button>
            </footer>
          </>
        )}
      </form>
    </dialog>
  );
}
