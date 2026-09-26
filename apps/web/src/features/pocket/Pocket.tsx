import { useEffect, useRef, useState } from 'react';
import { api } from '@snh/api-client';
import {
  contributionSchema,
  profileSchema,
  resolveTopics,
  normalizeTerm,
  type Backup,
  type ContentRecord,
  type Geo,
  type Locale,
  type Profile,
} from '@snh/contracts';
import { copy } from '../../lib/i18n';
import { uiCopy, originLabel } from '../../lib/ui-copy';
import { errorText } from '../../lib/errors';
import { Icon } from '../../components/Icon';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceOptions } from '../../lib/choices';

export default function Pocket({
  locale,
  notify,
}: {
  locale: Locale;
  notify: (text: string) => void;
}) {
  const t = copy[locale],
    u = uiCopy[locale];
  const [items, setItems] = useState<Omit<ContentRecord, 'ownerId'>[]>([]);
  const [profile, setProfile] = useState<Profile>(() =>
    profileSchema.parse({}),
  );
  const [geo, setGeo] = useState<Geo>({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const entranceTaps = useRef(0);
  async function load() {
    setBusy(true);
    setError('');
    try {
      const [mine, data] = await Promise.all([api.mine(), api.profile()]);
      setItems(mine.items);
      setProfile(data.profile);
      setGeo(data.geo);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorText(err, t));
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
          delayDays:
            row.availableAt > Date.now()
              ? ([7, 30, 90].find(
                  (n) => n * 86400000 >= row.availableAt - Date.now(),
                ) ?? 90)
              : 0,
        }),
      );
      const result = await api.importData(backup.profile, contributions);
      setBackup(null);
      await load();
      notify(`${u.imported} · ${result.imported}`);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'ApiError'
          ? errorText(err, t)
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
  return (
    <div className="pocket-content">
      <section className="pocket-profile">
        <div className="profile-orb" aria-hidden="true">
          <Icon name="globe" size={28} />
        </div>
        <div className="profile-fields">
          <span className="field-caption">{u.origin}</span>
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
          ) : (
            profile.origin.mode === 'auto' && (
              <span className="fine-print">
                {originLabel(geo, locale) || u.unknown}
              </span>
            )
          )}
        </div>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => void run(() => save())}
        >
          {u.save}
        </button>
      </section>
      <details className="pocket-fold data-fold">
        <summary>
          <Icon name="pocket" size={19} />
          {u.data}
        </summary>
        <p className="fine-print">{u.backupHint}</p>
        <div className="pocket-data-actions">
          <button
            className="button secondary"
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
          <input
            ref={fileInput}
            className="sr-only"
            type="file"
            accept=".json,application/json"
            aria-label={u.import}
            onChange={(e) => void readFile(e.target.files?.[0])}
          />
        </div>
        {backup && (
          <div className="backup-preview">
            <span>
              {backup.contributions.length} {u.count}
            </span>
            <p>{u.restoreHint}</p>
            {items.length > 0 && (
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
            <p className="fine-print">{u.copyHint}</p>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => void run(importCopies)}
            >
              {u.copy}
            </button>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => setBackup(null)}
            >
              {t.cancel}
            </button>
          </div>
        )}
      </details>
      <details className="pocket-fold">
        <summary>
          <Icon name="leaf" size={18} />
          {u.custom}
        </summary>
        <p className="fine-print">{u.termsNote}</p>
        {Object.entries(profile.terms).every(
          ([, terms]) => terms.length === 0,
        ) && <p className="fine-print">{u.emptyTerms}</p>}
        {(['mood', 'category', 'condition'] as const).map(
          (scope) =>
            profile.terms[scope].length > 0 && (
              <div key={scope} className="personal-term-group">
                <span className="field-caption">
                  {scope === 'mood'
                    ? t.mood
                    : scope === 'category'
                      ? t.category
                      : t.audience}
                </span>
                <div className="personal-term-list">
                  {profile.terms[scope].map((term) => {
                    const targets = resolveTopics(
                      scope,
                      `custom:${term}`,
                      profile.termLinks,
                    );
                    const link = profile.termLinks.find(
                      (entry) =>
                        entry.scope === scope &&
                        normalizeTerm(entry.term) === normalizeTerm(term),
                    );
                    return (
                      <div className="personal-term-row" key={term}>
                        <span className="personal-term-name">{term}</span>
                        <GlassChoice
                          compact
                          locale={locale}
                          label={`${u.linkTo}: ${term}`}
                          value={
                            targets[0] ??
                            (link?.target === null ? 'none' : 'auto')
                          }
                          options={[
                            { value: 'auto', label: u.unclassified },
                            ...choiceOptions(scope, locale),
                            { value: 'none', label: u.keepSeparate },
                          ]}
                          onChange={(target) =>
                            void run(async () => {
                              const { profile: next } = await api.addTerm(
                                scope,
                                term,
                                target === 'none' || target === 'auto'
                                  ? null
                                  : target,
                              );
                              setProfile(next);
                              notify(u.saved);
                            })
                          }
                        />
                        <button
                          className="icon-button"
                          key={term}
                          disabled={busy}
                          aria-label={`${t.delete}: ${term}`}
                          onClick={() =>
                            void run(() =>
                              save({
                                ...profile,
                                termLinks: profile.termLinks.filter(
                                  (entry) =>
                                    !(
                                      entry.scope === scope &&
                                      normalizeTerm(entry.term) ===
                                        normalizeTerm(term)
                                    ),
                                ),
                                terms: {
                                  ...profile.terms,
                                  [scope]: profile.terms[scope].filter(
                                    (v) => v !== term,
                                  ),
                                },
                              }),
                            )
                          }
                        >
                          <Icon name="close" size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ),
        )}
      </details>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {busy && <p role="status">{t.loading}</p>}
      {!busy && !items.length && (
        <div className="pocket-empty">
          <Icon name="pocket" size={30} />
          <p>{t.noOwn}</p>
        </div>
      )}
      {items.map((item) => (
        <article className="pocket-item" key={item.id}>
          <span className="status-label">
            {t[item.status]} · {t[item.kind]}
          </span>
          <h3>{item.title}</h3>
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
              <button className="text-button" onClick={() => setConfirm(null)}>
                {t.back}
              </button>
            </div>
          ) : (
            <button
              className="text-button muted"
              onClick={() => setConfirm(item.id)}
            >
              {t.delete}
            </button>
          )}
        </article>
      ))}
      <div className="privacy-controls">
        <details className="privacy-details">
          <summary>{t.privacy}</summary>
          <p>{t.privacyBody}</p>
          <p>{t.retention}</p>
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
        </details>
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
      </div>
      <button
        type="button"
        className="pocket-secret"
        aria-label="管理入口"
        onClick={() => {
          entranceTaps.current += 1;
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
