import { useEffect, useRef, useState } from 'react';
import { AdminError, explain, request } from './api';
import './backup.css';
import { Loading } from './AdminUI';

type TableCount = { name: string; rows: number };
type BackupSummary = {
  formatVersion: number;
  storage: 'postgres' | 'local';
  tables: TableCount[];
  totalRows: number;
  importLimitBytes: number;
};
type BackupPreview = {
  token: string;
  createdAt: number;
  storage: string;
  tables: TableCount[];
  totalRows: number;
  currentTables: TableCount[];
  expiresAt: number;
  warnings: string[];
};
type RestoreResult = { restored: true; tables: number; rows: number };

const tableNames: Record<string, string> = {
  sessions: '数据身份',
  credentials: '匿名浏览器与恢复凭据',
  content: '投稿内容',
  borrows: '用户互动',
  receipts: '文字回执',
  reports: '举报记录',
  accounts: '注册账号',
  auth_sessions: '账号登录会话',
  admin_sessions: '后台登录会话',
  admin_audit: '后台操作记录',
  site_controls: '运营设置',
  seed_batches: '演示填充标记',
  rate_limits: '访问限流',
  tags: '全站标签',
};

const date = (value: number) =>
  new Date(value).toLocaleString('zh-CN', { hour12: false });
const count = (value: number) => value.toLocaleString('zh-CN');
const size = (value: number) =>
  value < 1024 * 1024
    ? `${Math.ceil(value / 1024)} KB`
    : `${(value / (1024 * 1024)).toFixed(1)} MB`;
const storageName = (value: string) =>
  value === 'postgres' ? 'PostgreSQL' : value === 'local' ? '本地存储' : value;
const backupErrors: Record<string, string> = {
  BACKUP_INVALID: '备份文件无效或已损坏，请选择本站导出的压缩文件。',
  BACKUP_TOO_LARGE: '文件超过导入大小限制。',
  BACKUP_INCOMPATIBLE: '备份格式或存储方式与当前站点不兼容，无法导入。',
  BACKUP_EXPIRED: '导入预览已过期，请重新读取文件。',
  BACKUP_BUSY: '另一项备份操作正在进行，请稍后重试。',
  BACKUP_UNAVAILABLE: '当前存储暂时无法备份，请稍后重试。',
  BACKUP_RESTORE_FAILED: '恢复未完成，请检查服务器状态后重试。',
};
function backupError(error: unknown) {
  return error instanceof AdminError
    ? (backupErrors[error.code] ?? explain(error))
    : explain(error);
}
async function checkResponse(response: Response) {
  if (response.ok) return;
  const data = await response.json().catch(() => undefined);
  const code = data?.error?.code ?? 'INTERNAL_ERROR';
  if (code === 'ADMIN_SESSION_EXPIRED' || code === 'CSRF_DENIED')
    window.dispatchEvent(new Event('admin-session-expired'));
  throw new AdminError(code);
}
function downloadName(response: Response) {
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  let name =
    /filename="([^"]+)"/i.exec(disposition)?.[1] ??
    /filename=([^;]+)/i.exec(disposition)?.[1]?.trim();
  if (encoded) {
    try {
      name = decodeURIComponent(encoded.trim());
    } catch {
      // Fall back to the plain filename when the header is malformed.
    }
  }
  return (
    name?.split(/[\\/]/).pop() ||
    `something-nice-here-backup-${new Date().toISOString().slice(0, 10)}.json.gz`
  );
}
function TableCounts({
  tables,
  current,
}: {
  tables: TableCount[];
  current?: TableCount[];
}) {
  const currentCounts = new Map(
    current?.map((table) => [table.name, table.rows]),
  );
  const importedCounts = new Map(
    tables.map((table) => [table.name, table.rows]),
  );
  const names = [
    ...new Set([...currentCounts.keys(), ...importedCounts.keys()]),
  ];
  return (
    <div className="backup-table-scroll">
      <table className="backup-table">
        <thead>
          <tr>
            <th scope="col">数据表</th>
            {current && <th scope="col">当前记录数</th>}
            <th scope="col">{current ? '备份记录数' : '记录数'}</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name) => (
            <tr key={name}>
              <th scope="row">
                {tableNames[name] ?? name}
                <code>{name}</code>
              </th>
              {current && <td>{count(currentCounts.get(name) ?? 0)}</td>}
              <td>{count(importedCounts.get(name) ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Backup({ csrf }: { csrf: string }) {
  const [summary, setSummary] = useState<BackupSummary>();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'export' | 'preview' | 'restore' | null>(
    null,
  );
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [download, setDownload] = useState<{ name: string; at: number }>();
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<BackupPreview>();
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [restored, setRestored] = useState(false);
  const [now, setNow] = useState(Date.now());
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void request<BackupSummary>('/backup', { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setSummary(result);
        setError('');
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(backupError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    if (!preview) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [preview]);
  useEffect(() => {
    if (confirming) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirming]);

  async function exportBackup() {
    if (busy) return;
    setBusy('export');
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/backup/export', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: '{}',
      });
      await checkResponse(response);
      const blob = await response.blob();
      const name = downloadName(response);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setDownload({ name, at: Date.now() });
      setMessage('已开始下载压缩备份，请确认文件已保存。');
    } catch (e) {
      setError(backupError(e));
    } finally {
      setBusy(null);
    }
  }
  async function readBackup() {
    if (busy || !file || !download || !summary) return;
    if (!file.size || file.size > summary.importLimitBytes) {
      setError(
        !file.size
          ? '选择的文件是空文件。'
          : `文件超过 ${size(summary.importLimitBytes)} 的导入限制。`,
      );
      return;
    }
    setBusy('preview');
    setError('');
    setMessage('');
    setPreview(undefined);
    try {
      const response = await fetch('/api/admin/backup/preview', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/gzip', 'X-CSRF-Token': csrf },
        body: file,
      });
      await checkResponse(response);
      setPreview((await response.json()) as BackupPreview);
      setConfirmed(false);
    } catch (e) {
      setError(backupError(e));
    } finally {
      setBusy(null);
    }
  }
  async function restoreBackup() {
    if (busy || !preview || !download || !confirmed) return;
    if (preview.expiresAt <= Date.now()) {
      setError('导入预览已过期，请重新读取文件。');
      setConfirming(false);
      return;
    }
    setBusy('restore');
    setError('');
    setMessage('');
    try {
      const result = await request<RestoreResult>('/backup/restore', {
        method: 'POST',
        body: { token: preview.token, confirm: true },
      });
      setMessage(
        `已恢复 ${count(result.tables)} 张数据表。本次备份包含 ${count(result.rows)} 条记录；登录会话已注销。`,
      );
      setRestored(true);
      setPreview(undefined);
      setFile(undefined);
      setDownload(undefined);
      if (fileInput.current) fileInput.current.value = '';
      setConfirming(false);
    } catch (e) {
      setError(backupError(e));
    } finally {
      setBusy(null);
    }
  }
  const expired = !!preview && preview.expiresAt <= now;

  return (
    <div className="backup-page" aria-busy={busy !== null}>
      <p className="backup-note">
        将全站数据下载为一个压缩文件，或从备份恢复。导入会完整覆盖当前站点数据，请先保存当前备份。
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      {restored && (
        <div className="backup-note backup-actions">
          <span>恢复已完成，账号与后台需重新登录。</span>
          <button
            className="primary"
            onClick={() =>
              window.dispatchEvent(new Event('admin-session-expired'))
            }
          >
            重新登录后台
          </button>
        </div>
      )}
      {busy && (
        <p className="backup-progress" role="status">
          {busy === 'export'
            ? '正在生成并下载备份…'
            : busy === 'preview'
              ? '正在上传并检查备份文件…'
              : '正在恢复全站数据，请等待完成…'}
        </p>
      )}
      <section
        className="panel backup-section"
        aria-labelledby="backup-export-heading"
      >
        <div className="section-heading">
          <h3 id="backup-export-heading">1. 下载全站备份</h3>
          <button
            disabled={!!busy || loading || restored}
            onClick={() => setRevision((value) => value + 1)}
          >
            刷新数据量
          </button>
        </div>
        {loading ? (
          <Loading compact label="正在读取数据量" />
        ) : summary ? (
          <>
            <p className="backup-meta">
              当前存储：{storageName(summary.storage)} ·{' '}
              {count(summary.tables.length)} 张表 · {count(summary.totalRows)}{' '}
              条记录
            </p>
            <details>
              <summary>查看备份包含的数据表</summary>
              <TableCounts tables={summary.tables} />
            </details>
          </>
        ) : (
          <p className="subtle">暂时无法读取数据量，请刷新重试。</p>
        )}
        <div className="backup-actions">
          <button
            className="primary"
            disabled={!!busy || !summary || loading || restored}
            onClick={() => void exportBackup()}
          >
            {busy === 'export' ? '正在下载…' : '下载全部数据（.json.gz）'}
          </button>
          {download && (
            <span className="subtle">
              本次已下载：{download.name} · {date(download.at)}
            </span>
          )}
        </div>
        <p className="subtle">
          包含投稿、账号、密码哈希、标签及后台设置。服务器配置、静态图片和浏览器本地数据需另行备份。请妥善保存文件。
        </p>
      </section>
      <section
        className="panel backup-section"
        aria-labelledby="backup-import-heading"
      >
        <h3 id="backup-import-heading">2. 导入备份</h3>
        <p>选择本站导出的 .json.gz 文件，先查看数据量，再确认覆盖。</p>
        {!download && !restored && (
          <p className="backup-note">
            请先点击上方“下载全部数据”，保存当前站点的备份后才能导入。
          </p>
        )}
        <div className="backup-upload">
          <label htmlFor="backup-file">
            备份文件
            {summary ? `（最大 ${size(summary.importLimitBytes)}）` : ''}
          </label>
          <input
            id="backup-file"
            ref={fileInput}
            type="file"
            accept=".gz,application/gzip,application/x-gzip"
            disabled={!!busy || !download || !summary || restored}
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setPreview(undefined);
              setError('');
              setMessage('');
              setConfirmed(false);
            }}
          />
          <button
            disabled={!!busy || !download || !file || !summary || restored}
            onClick={() => void readBackup()}
          >
            {busy === 'preview' ? '正在检查…' : '读取导入文件'}
          </button>
        </div>
        {preview && (
          <div className="backup-preview">
            <h3>导入预览</h3>
            <p className="backup-meta">
              备份时间：{date(preview.createdAt)} · 原存储：
              {storageName(preview.storage)} · 共 {count(preview.totalRows)}{' '}
              条记录
            </p>
            <TableCounts
              tables={preview.tables}
              current={preview.currentTables}
            />
            {!!preview.warnings.length && (
              <ul className="backup-warnings">
                {preview.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            )}
            <p className="subtle">
              {expired
                ? '预览已过期，请重新读取文件。'
                : `此预览有效至 ${date(preview.expiresAt)}。`}
            </p>
            <div className="backup-actions">
              <button
                className="danger"
                disabled={!!busy || expired || !download}
                onClick={() => {
                  setConfirmed(false);
                  setConfirming(true);
                }}
              >
                确认导入并覆盖…
              </button>
              <button
                disabled={!!busy}
                onClick={() => {
                  void request('/backup/preview', {
                    method: 'DELETE',
                    body: { token: preview.token },
                  }).catch(() => {});
                  setPreview(undefined);
                  setConfirmed(false);
                }}
              >
                取消导入
              </button>
            </div>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        className="backup-dialog"
        aria-labelledby="backup-confirm-title"
        aria-describedby="backup-confirm-description"
        onCancel={(event) => {
          if (busy === 'restore') event.preventDefault();
          else setConfirming(false);
        }}
      >
        <h3 id="backup-confirm-title">确认覆盖全站数据</h3>
        <p id="backup-confirm-description">
          当前站点的投稿、回执、账号、标签、运营设置等数据将被备份内容替换。该操作不可撤销，当前站点中不在备份内的数据也会被清除。
        </p>
        <p>访客浏览器中的本地收藏、偏好和缓存不会随全站备份恢复。</p>
        <p>恢复完成后，所有账号与后台登录会话将失效，需要重新登录。</p>
        {preview && (
          <p>
            即将导入 {count(preview.tables.length)} 张数据表、
            {count(preview.totalRows)} 条记录。
          </p>
        )}
        <label className="backup-confirm-check">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={!!busy}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>我已保存当前站点备份，确认覆盖全站数据。</span>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {expired && (
          <p className="error" role="alert">
            导入预览已过期，请取消后重新读取文件。
          </p>
        )}
        <div className="backup-actions">
          <button
            autoFocus
            disabled={!!busy}
            onClick={() => setConfirming(false)}
          >
            取消
          </button>
          <button
            className="primary"
            disabled={!!busy || !confirmed || expired}
            onClick={() => void restoreBackup()}
          >
            {busy === 'restore' ? '正在恢复…' : '覆盖并恢复全站数据'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
