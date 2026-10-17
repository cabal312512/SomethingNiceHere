import { useEffect, useState } from 'react';
import type { SiteControls } from '@snh/contracts/admin';
import { request, explain } from './api';
import { names } from './admin-labels';
import { useData } from './use-admin-data';
import { Loading, ErrorMessage } from './AdminUI';

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`toggle ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function Controls({
  onFeatures,
  onAccess,
}: {
  onFeatures: () => void;
  onAccess: () => void;
}) {
  const [revision, setRevision] = useState(0),
    [draft, setDraft] = useState<SiteControls>(),
    [languagePercentInput, setLanguagePercentInput] = useState('80'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const result = useData<SiteControls>('/controls', revision);
  useEffect(() => {
    if (result.data) {
      const next = structuredClone(result.data);
      next.config.readOnly ||= !next.config.submissions;
      next.config.submissions = true;
      setDraft(next);
      setLanguagePercentInput(String(result.data.config.sameLanguagePercent));
    }
  }, [result.data]);
  async function save() {
    if (!draft || busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await request<SiteControls>('/controls', {
        method: 'PUT',
        body: draft,
      });
      setDraft(updated);
      setMessage('已保存。服务器开关已生效。');
      setRevision((r) => r + 1);
    } catch (error) {
      setError(explain(error));
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }
  if (result.loading) return <Loading />;
  if (result.error) return <ErrorMessage>{result.error}</ErrorMessage>;
  if (!draft) return null;
  const changeReadOnly = (value: boolean) => {
    setDraft({
      ...draft,
      config: { ...draft.config, readOnly: value, submissions: true },
    });
    setMessage('');
  };
  const changeLanguagePercent = (value: string) => {
    setLanguagePercentInput(value);
    const number = Number(value);
    if (!value.trim() || !Number.isFinite(number)) return;
    setDraft({
      ...draft,
      config: {
        ...draft.config,
        sameLanguagePercent: Math.min(100, Math.max(0, Math.round(number))),
      },
    });
    setMessage('');
  };
  const dirty =
    JSON.stringify(draft.config) !== JSON.stringify(result.data?.config);
  const legacyPaused = (Object.keys(names) as (keyof typeof names)[]).filter(
    (kind) => !draft.config.modules[kind].submissions,
  );
  return (
    <div className="settings">
      <section className="panel">
        <div className="section-heading">
          <h3>全站维护</h3>
          <span className="subtle">版本 {draft.version}</span>
        </div>
        <div className="setting-row">
          <div>
            <strong>只读模式</strong>
            <p>
              暂停投稿、回执、举报、画布修改、故事续写和心情记录保存。浏览、登录、导出与个人删除仍可使用。
            </p>
          </div>
          <Toggle
            checked={draft.config.readOnly}
            onChange={changeReadOnly}
            label="只读模式"
            disabled={busy}
          />
        </div>
        <p className="subtle">
          单项功能前往
          <button className="link" onClick={onFeatures}>
            功能开放设置 ↗
          </button>
          ，注册前往
          <button className="link" onClick={onAccess}>
            账号与访问 ↗
          </button>
          。小游戏和主页互动区可继续使用。
        </p>
      </section>
      <section className="panel">
        <div className="section-heading">
          <h3>小功能 · 内容语言分配</h3>
        </div>
        <div className="setting-row">
          <div>
            <label htmlFor="same-language-percent">
              <strong>当前界面语言优先概率</strong>
            </label>
            <p>
              当前语言 {draft.config.sameLanguagePercent}% · 其余语言合计{' '}
              {100 - draft.config.sameLanguagePercent}%（包括“其他”）。
            </p>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <input
              id="same-language-percent"
              type="number"
              min={0}
              max={100}
              step={1}
              value={languagePercentInput}
              disabled={busy}
              style={{ width: '6rem' }}
              onChange={(e) => changeLanguagePercent(e.target.value)}
              onBlur={() =>
                setLanguagePercentInput(
                  String(draft.config.sameLanguagePercent),
                )
              }
            />
            <span>%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="调整当前界面语言优先概率"
              value={draft.config.sameLanguagePercent}
              disabled={busy}
              onChange={(e) => changeLanguagePercent(e.target.value)}
            />
          </div>
        </div>
        <p className="subtle">
          用于四个小功能随机抽取内容。某组没有合适内容时自动从另一组选；不影响个人记录和已参与的故事。
        </p>
      </section>
      {!!legacyPaused.length && (
        <section className="panel">
          <div className="section-heading">
            <h3>整理旧版投稿限制</h3>
          </div>
          <p className="subtle">
            {legacyPaused.map((kind) => names[kind]).join('、')}
            仍有旧版“只暂停投稿”限制。合并后这些小功能暂时停用，之后统一在“功能开放”重新开放。
          </p>
          <button
            disabled={busy}
            onClick={() => {
              const next = structuredClone(draft);
              for (const kind of legacyPaused)
                next.config.modules[kind] = {
                  enabled: false,
                  submissions: true,
                };
              setDraft(next);
              setMessage('已整理到待保存设置，点击“保存设置”后生效。');
            }}
          >
            将旧限制合并到功能开关
          </button>
        </section>
      )}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <div className="settings-save">
        <span className="subtle">
          {dirty ? '有未保存的修改' : '设置已同步'}
        </span>
        <button
          className="primary"
          disabled={busy || !dirty}
          onClick={() => void save()}
        >
          {busy ? '正在保存…' : '保存设置'}
        </button>
      </div>
    </div>
  );
}
