import { LoadingState } from '../../components/LoadingState';
import { usePocketDeliveries } from './use-pocket-deliveries';
import { letterDeliveryCopy } from '../../lib/letter-delivery-copy';
import { useEffect, useRef, useState } from 'react';
import { api } from '@snh/api-client';
import {
  contributionSchema,
  profileSchema,
  type Backup,
  type Geo,
  type Locale,
  type Profile,
} from '@snh/contracts';
import { copy } from '../../lib/i18n';
import { uiCopy, originLabel } from '../../lib/ui-copy';
import { errorText } from '../../lib/errors';
import { Icon } from '../../components/Icon';
import { GlassChoice } from '../../components/GlassChoice';
import type { AccountContext } from '@snh/contracts/account';
import { AccountPane } from './AccountPane';
import { accountCopy } from './account-copy';
import { PocketEmblem } from './PocketEmblem';
import { OriginIllustration } from './OriginIllustration';
import './pocket.css';
import './workspace.css';
import './workspace-phone.css';
import type { PocketSnapshot } from './pocket-resource';

export default function Pocket({
  locale,
  notify,
  onClose,
  initialData,
}: {
  locale: Locale;
  notify: (text: string) => void;
  onClose: () => void;
  initialData?: PocketSnapshot;
}) {
  const t = copy[locale],
    u = uiCopy[locale];
  const q = accountCopy(locale);
  const [context, setContext] = useState<AccountContext | null>(
    initialData?.account ?? null,
  );
  const [code, setCode] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const { items, setItems, applyMine } = usePocketDeliveries(initialData?.mine);
  const [profile, setProfile] = useState<Profile>(
    () => initialData?.profile.profile ?? profileSchema.parse({}),
  );
  const [geo, setGeo] = useState<Geo>(initialData?.profile.geo ?? {});
  const [busy, setBusy] = useState(!initialData);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const entranceTaps = useRef(0);
  async function load() {
    setBusy(true);
    setError('');
    try {
      const [mine, data, account] = await Promise.all([
        api.mine(),
        api.profile(),
        api.account(),
      ]);
      setContext(account);
      applyMine(mine);
      setProfile(data.profile);
      setGeo(data.geo);
    } catch (err) {
      setError(errorText(err, t, locale));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!initialData) void load();
  }, []);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorText(err, t, locale));
    } finally {
      setBusy(false);
    }
  }
  async function save(next = profile) {
    await api.updateProfile(next);
    setProfile(next);
    notify(u.saved);
  }
  async function exportData() {
    const data = await api.exportData();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `something-nice-here-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function readFile(file: File | undefined) {
    setError('');
    setBackup(null);
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('large');
      const data: unknown = JSON.parse(await file.text());
      if (
        !data ||
        typeof data !== 'object' ||
        !('format' in data) ||
        data.format !== 'something-nice-here' ||
        !('version' in data) ||
        data.version !== 1 ||
        !('contributions' in data) ||
        !Array.isArray(data.contributions)
      )
        throw new Error('format');
      const candidate = data as Backup;
      candidate.profile = profileSchema.parse(candidate.profile);
      setBackup(candidate);
    } catch {
      setError(u.invalidFile);
    }
    if (fileInput.current) fileInput.current.value = '';
  }
  async function restore() {
    if (!backup) return;
    try {
      await api.restore(backup.recoveryKey);
      setBackup(null);
      await load();
      notify(u.restored);
    } catch {
      setError(u.invalidKey);
    }
  }
  async function importCopies() {
    if (!backup) return;
    try {
      if (backup.contributions.length > 500) throw new Error('limit');
      const contributions = backup.contributions.map((row) =>
        contributionSchema.parse({
          kind: row.kind,
          locale: row.locale,
          title: row.title,
          body: row.body,
          bug: row.bug,
          moods: row.moods,
          category: row.category,
          minutes: row.minutes,
          cost: row.cost,
          energy: row.energy,
          outdoors: row.outdoors,
          condition: row.condition,
          delayDays: 0,
          deliverAt:
            row.kind === 'letter' && row.availableAt > Date.now()
              ? row.availableAt
              : undefined,
          letterToSelf: row.letterToSelf,
        }),
      );
      const result = await api.importData(backup.profile, contributions);
      setBackup(null);
      await load();
      notify(`${u.imported} · ${result.imported}`);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'ApiError'
          ? errorText(err, t, locale)
          : u.invalidFile,
      );
    }
  }
  async function remove(id: string) {
    if (id === 'all') {
      await api.forget();
      setItems([]);
      setProfile(profileSchema.parse({}));
      setGeo({});
      setBackup(null);
      notify(t.forgotten);
    } else if (id === 'keys') {
      await api.revokeRecovery();
      notify(u.revoked);
    } else {
      await api.remove(id);
      setItems((list) => list.filter((item) => item.id !== id));
      notify(t.deleted);
    }
    setConfirm(null);
  }
  const visible = items
    .filter(
      (item) =>
        (kind === 'all' || item.kind === kind) &&
        [item.title, item.body]
          .join('\n')
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.letterToSelf)) - Number(Boolean(a.letterToSelf)) ||
        (a.letterToSelf && b.letterToSelf
          ? b.availableAt - a.availableAt
          : b.createdAt - a.createdAt),
    );
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const profileCard = (
    <>
      <section className="pocket-location" data-mode={profile.origin.mode}>
        <div className="pocket-location-header">
          <OriginIllustration />
          <div className="pocket-location-copy">
            <h4>{u.origin}</h4>
            <strong>
              {profile.origin.mode === 'hidden'
                ? u.hiddenOrigin
                : profile.origin.mode === 'custom'
                  ? profile.origin.label || u.customOrigin
                  : originLabel(geo, locale) || u.unknown}
            </strong>
          </div>
        </div>
        <div className="pocket-origin-controls">
          <GlassChoice
            compact
            locale={locale}
            label={u.origin}
            value={profile.origin.mode}
            options={[
              { value: 'auto', label: u.auto },
              { value: 'custom', label: u.customOrigin },
              { value: 'hidden', label: u.hiddenOrigin },
            ]}
            onChange={(mode) =>
              setProfile({
                ...profile,
                origin: {
                  ...profile.origin,
                  mode: mode as Profile['origin']['mode'],
                },
              })
            }
          />
          {profile.origin.mode === 'custom' ? (
            <input
              aria-label={u.customOrigin}
              maxLength={40}
              placeholder={u.originPlaceholder}
              value={profile.origin.label}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  origin: { ...profile.origin, label: e.target.value },
                })
              }
            />
          ) : null}
          <button
            className="button primary"
            disabled={busy}
            onClick={() => void run(() => save())}
          >
            {u.save}
            <Icon name="check" size={17} />
          </button>
        </div>
      </section>
      <details className="account-disclosure">
        <summary>
          {t.privacy}
          <Icon name="plus" size={16} />
        </summary>
        <p>{t.privacyBody}</p>
        <p>{t.retention}</p>
      </details>
    </>
  );
  const postsCard = (
    <>
      <div className="pocket-post-filters">
        <input
          type="search"
          aria-label={q.search}
          placeholder={q.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="pocket-filter-tabs">
          {(['all', 'found', 'borrow', 'patch', 'letter'] as const).map(
            (value) => (
              <button
                key={value}
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
              >
                {value === 'all' ? q.all : t[value]}
              </button>
            ),
          )}
        </div>
      </div>
      {!busy && !visible.length && (
        <div className="pocket-empty">
          <Icon name="letter" size={37} />
          <p>{items.length ? q.noMatch : q.empty}</p>
        </div>
      )}
      {busy && !visible.length && (
        <LoadingState compact kind="pocket" label={t.loading} />
      )}
      <div className="pocket-post-list">
        {visible.map((item) => (
          <article
            className={`pocket-post${item.letterToSelf ? ' is-self-letter' : ''}`}
            key={item.id}
          >
            {item.letterToSelf && (
              <div className="pocket-letter-arrival">
                <Icon name="letter" size={18} />
                {letterDeliveryCopy[locale].delivered}
              </div>
            )}
            <div className="pocket-post-meta">
              <span className={'pocket-post-status status-' + item.status}>
                {item.letterToSelf
                  ? letterDeliveryCopy[locale].privacy
                  : t[item.status]}
              </span>
              <span>{t[item.kind]}</span>
              <time dateTime={new Date(item.createdAt).toISOString()}>
                {new Date(item.createdAt).toLocaleDateString(locale)}
              </time>
            </div>
            {item.title && <h4>{item.title}</h4>}
            <p>{item.body}</p>
            {confirm === item.id ? (
              <div className="confirm-box">
                <p>{t.deleteNotice}</p>
                <button
                  className="button danger"
                  disabled={busy}
                  onClick={() => void run(() => remove(item.id))}
                >
                  {t.confirmDelete}
                </button>
                <button
                  className="text-button"
                  onClick={() => setConfirm(null)}
                >
                  {t.back}
                </button>
              </div>
            ) : (
              <button
                className="text-button muted pocket-post-remove"
                onClick={() => setConfirm(item.id)}
              >
                {t.delete}
              </button>
            )}
          </article>
        ))}
      </div>
    </>
  );
  const dataCard = (
    <>
      <section className="pocket-backup-card">
        <div className="account-section-title">
          <Icon name="wave" />
          <h4>{u.data}</h4>
        </div>
        <p>{context?.account ? q.accountBackup : u.backupHint}</p>
        <div className="account-actions">
          <button
            className="button primary"
            disabled={busy}
            onClick={() => void run(exportData)}
          >
            {u.export}
            <Icon name="arrow" size={16} />
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            {u.import}
            <Icon name="plus" size={16} />
          </button>
        </div>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          accept=".json,application/json"
          aria-label={u.import}
          onChange={(e) => void readFile(e.target.files?.[0])}
        />
      </section>
      {backup && (
        <section className="backup-preview">
          <h4>
            {backup.contributions.length} {u.count}
          </h4>
          {backup.recoveryKey && !backup.account && (
            <>
              <p>{context?.account ? q.loggedRestore : u.restoreHint}</p>
              {!context?.account && items.length > 0 && (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => void run(exportData)}
                >
                  {u.exportFirst}
                </button>
              )}
              <button
                className="button primary"
                disabled={busy}
                onClick={() => void run(restore)}
              >
                {u.restore}
              </button>
            </>
          )}
          <p className="fine-print">{u.copyHint}</p>
          <div className="account-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void run(importCopies)}
            >
              {u.copy}
            </button>
            <button className="text-button" onClick={() => setBackup(null)}>
              {t.cancel}
            </button>
          </div>
        </section>
      )}
      {!context?.account && (
        <section className="pocket-data-security">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => setConfirm('keys')}
          >
            {u.revoke}
          </button>
          <button
            className="text-button danger-text"
            disabled={busy}
            onClick={() => setConfirm('all')}
          >
            {t.forget}
          </button>
          {(confirm === 'all' || confirm === 'keys') && (
            <div className="confirm-box">
              <p>{confirm === 'all' ? t.forgetWarning : u.revokeWarning}</p>
              <button
                className="button danger"
                disabled={busy}
                onClick={() => void run(() => remove(confirm))}
              >
                {t.done}
              </button>
              <button className="text-button" onClick={() => setConfirm(null)}>
                {t.back}
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
  return (
    <div className="pocket-dashboard pocket-workspace" aria-busy={busy}>
      {error && (
        <p className="error-message workspace-error" role="alert">
          {error}
        </p>
      )}
      <div className="pocket-workspace-grid">
        <section
          className="workspace-card workspace-overview"
          aria-labelledby="workspace-title"
        >
          <header className="pocket-workspace-heading">
            <div className="workspace-identity">
              <span className="workspace-pocket-mark" aria-hidden="true">
                <PocketEmblem />
              </span>
              <div>
                <h1 id="workspace-title" ref={heading} tabIndex={-1}>
                  {t.myTitle}
                </h1>
                <p>
                  {context?.account?.username ?? q.guest}
                  <span>·</span>
                  {items.length} {u.count}
                </p>
              </div>
            </div>
            <button
              className="workspace-return"
              type="button"
              onClick={onClose}
            >
              <Icon name="back" size={17} />
              {q.back}
            </button>
          </header>
        </section>
        <section
          className="workspace-card workspace-account"
          aria-labelledby="workspace-account-title"
        >
          <header className="workspace-card-heading">
            <span className="workspace-section-symbol">
              <Icon name="pocket" size={18} />
            </span>
            <h2 id="workspace-account-title">{q.account}</h2>
            <span className="workspace-status">
              <i />
              {context?.account ? q.account : q.guest}
            </span>
          </header>
          <div className="workspace-card-body">
            {busy && !context && (
              <LoadingState kind="pocket" label={t.loading} />
            )}
            {!context && !busy && (
              <button className="button secondary" onClick={() => void load()}>
                {t.retry}
              </button>
            )}
            {context && (
              <AccountPane
                locale={locale}
                context={context}
                reload={load}
                notify={notify}
                code={code}
                setCode={setCode}
                initialChallenge={initialData?.captcha ?? undefined}
              />
            )}
          </div>
        </section>
        <section
          className="workspace-card workspace-posts"
          aria-labelledby="workspace-posts-title"
        >
          <header className="workspace-card-heading">
            <span className="workspace-section-symbol">
              <Icon name="letter" size={18} />
            </span>
            <h2 id="workspace-posts-title">{q.posts}</h2>
            <span className="workspace-count">{items.length}</span>
          </header>
          <div className="workspace-card-body">{postsCard}</div>
        </section>
        <section
          className="workspace-card workspace-profile"
          aria-labelledby="workspace-profile-title"
        >
          <header className="workspace-card-heading">
            <span className="workspace-section-symbol">
              <Icon name="globe" size={18} />
            </span>
            <h2 id="workspace-profile-title">{q.profile}</h2>
          </header>
          <div className="workspace-card-body">{profileCard}</div>
        </section>
        <section
          className="workspace-card workspace-data"
          aria-labelledby="workspace-data-title"
        >
          <header className="workspace-card-heading">
            <span className="workspace-section-symbol">
              <Icon name="wave" size={18} />
            </span>
            <h2 id="workspace-data-title">{q.data}</h2>
          </header>
          <div className="workspace-card-body">{dataCard}</div>
        </section>
      </div>
      <button
        type="button"
        className="pocket-secret"
        aria-label="管理入口"
        onClick={() => {
          entranceTaps.current++;
          if (entranceTaps.current < 20) return;
          entranceTaps.current = 0;
          const popup = window.open(
            '/admin/',
            'snh-admin',
            'popup,width=1180,height=800',
          );
          if (!popup) window.location.assign('/admin/');
          else popup.opener = null;
        }}
      >
        <span aria-hidden="true" />
      </button>
    </div>
  );
}
