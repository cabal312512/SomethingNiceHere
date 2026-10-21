import { LoadingState } from '../../components/LoadingState';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Locale } from '@snh/contracts';
import { api, ApiError } from '@snh/api-client';
import {
  emptyJournal,
  journalNoteLimit,
  normalizeJournalData,
  moodKeys,
  moodColors,
  weatherKeys,
  activityKeys,
  type JournalData,
  type JournalEntry,
} from '@snh/contracts/journal';
import { Icon } from '../../components/Icon';
import { FeatureGate } from '../../components/FeatureGate';
import { useSiteSettings } from '../../lib/site-controls';
import { MoodFace, JournalGlyph } from './JournalArt';
import { JournalBoard } from './JournalBoard';
import { journalText, localDay, moodLabelKeys } from './copy';
import './journal.css';
import './journal-polish.css';
import './journal-layout.css';
import './journal-finish.css';
import './journal-phone.css';
import { EnergyMeter } from './EnergyMeter';
import { MemoryCapsule } from './MemoryCapsule';
export type JournalDraft = {
  accountId: string | null;
  day: string;
  data: JournalData;
  version: number | null;
  baseline: string;
};
const language = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' };
export default function Journal({
  locale,
  onClose,
  onLogin,
  draft,
  setDraft,
}: {
  locale: Locale;
  onClose: () => void;
  onLogin: () => void;
  draft: JournalDraft | null;
  setDraft: (d: JournalDraft | null) => void;
}) {
  const { journalEnabled } = useSiteSettings();
  const t = journalText(locale),
    today = localDay(),
    [day, setDay] = useState(draft?.day ?? today),
    [month, setMonth] = useState((draft?.day ?? today).slice(0, 7)),
    [entries, setEntries] = useState<Record<string, JournalEntry>>({}),
    [accountId, setAccountId] = useState<string | null>(null),
    [writable, setWritable] = useState(false),
    [loaded, setLoaded] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false),
    [conflict, setConflict] = useState(false),
    [data, setData] = useState<JournalData>(emptyJournal),
    [version, setVersion] = useState<number | null>(null),
    [baseline, setBaseline] = useState(JSON.stringify(emptyJournal())),
    [reload, setReload] = useState(0);
  const initialDraft = useRef(draft),
    alive = useRef(true),
    accountRef = useRef<string | null>(null),
    request = useRef(0),
    boardSnapshot = useRef<(() => JournalData) | null>(null),
    loadedYears = useRef(new Set<string>());
  const dirty = JSON.stringify(data) !== baseline;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    let valid = true;
    const year = month.slice(0, 4),
      ticket = ++request.current;
    // The server always determines the account. No owner ID is accepted from UI.
    api
      .journal(`${year}-01-01`, `${year}-12-31`)
      .then((view) => {
        if (!valid || ticket !== request.current) return;
        const identityChanged = accountRef.current !== view.accountId;
        const incoming = Object.fromEntries(
          view.entries.map((e) => [e.day, e]),
        );
        setEntries((previous) =>
          identityChanged
            ? incoming
            : {
                ...Object.fromEntries(
                  Object.entries(previous).filter(
                    ([d]) => !d.startsWith(year + '-'),
                  ),
                ),
                ...incoming,
              },
        );
        accountRef.current = view.accountId;
        setAccountId(view.accountId);
        setWritable(view.writable);
        loadedYears.current.add(year);
        if (!loaded || identityChanged) {
          const held = initialDraft.current,
            entry = incoming[day];
          const keep =
            held &&
            (held.accountId === view.accountId ||
              (held.accountId === null && view.accountId !== null && !entry));
          const value = keep
              ? normalizeJournalData(held.data)
              : (entry?.data ?? emptyJournal()),
            v = keep ? held.version : (entry?.version ?? null),
            b = keep
              ? JSON.stringify(normalizeJournalData(JSON.parse(held.baseline)))
              : JSON.stringify(value);
          setData(value);
          setVersion(v);
          setBaseline(b);
          setDraft({
            accountId: view.accountId,
            day,
            data: value,
            version: v,
            baseline: b,
          });
          initialDraft.current = null;
        }
        setLoaded(true);
        setError('');
      })
      .catch(() => {
        if (valid) setError(t.error);
      });
    return () => {
      valid = false;
    };
    // Edits must not trigger a read that replaces the editor.
  }, [month.slice(0, 4), reload, journalEnabled]);
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [dirty]);
  function change(next: JournalData) {
    if (!journalEnabled) return;
    setData(next);
    setSaved(false);
    setDraft({ accountId, day, data: next, version, baseline });
  }
  function choose(next: string) {
    if (
      busy ||
      next === day ||
      next > today ||
      (!loadedYears.current.has(next.slice(0, 4)) && !entries[next])
    )
      return;
    if (dirty && !window.confirm(t.discard)) return;
    const entry = entries[next],
      value = structuredClone(entry?.data ?? emptyJournal()),
      v = entry?.version ?? null,
      b = JSON.stringify(value);
    setDay(next);
    setData(value);
    setVersion(v);
    setBaseline(b);
    setSaved(false);
    setConflict(false);
    setError('');
    setDraft({ accountId, day: next, data: value, version: v, baseline: b });
  }
  function close() {
    if (!busy && (!dirty || window.confirm(t.discard))) {
      setDraft(null);
      onClose();
    }
  }
  async function save() {
    if (!journalEnabled) return;
    if (!accountId) {
      onLogin();
      return;
    }
    if (busy || !writable || conflict) return;
    setBusy(true);
    setError('');
    try {
      const snapshot = boardSnapshot.current?.() ?? data;
      const entry = await api.journalSave(
        day,
        { version, data: snapshot },
        accountId,
      );
      if (!alive.current) return;
      const b = JSON.stringify(entry.data);
      setEntries((v) => ({ ...v, [day]: entry }));
      setVersion(entry.version);
      setBaseline(b);
      setData(entry.data);
      setSaved(true);
      setDraft({
        accountId,
        day,
        data: entry.data,
        version: entry.version,
        baseline: b,
      });
    } catch (e) {
      if (alive.current) {
        const changed = e instanceof ApiError && e.code === 'ACCOUNT_CHANGED',
          collision = e instanceof ApiError && e.code === 'VERSION_CONFLICT';
        setConflict(collision || changed);
        setError(
          changed ? t.accountChanged : collision ? t.conflict : t.saveError,
        );
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function remove() {
    if (
      !journalEnabled ||
      busy ||
      version === null ||
      !accountId ||
      !window.confirm(t.confirmDelete)
    )
      return;
    setBusy(true);
    try {
      await api.journalDelete(day, version, accountId);
      if (!alive.current) return;
      const value = emptyJournal(),
        b = JSON.stringify(value);
      setEntries((v) => {
        const n = { ...v };
        delete n[day];
        return n;
      });
      setData(value);
      setVersion(null);
      setBaseline(b);
      setDraft({ accountId, day, data: value, version: null, baseline: b });
      setError('');
      setSaved(false);
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'VERSION_CONFLICT'
          ? t.conflict
          : t.saveError,
      );
    } finally {
      setBusy(false);
    }
  }
  const [year, monthNumber] = month.split('-').map(Number) as [number, number],
    start = new Date(year, monthNumber - 1, 1),
    count = new Date(year, monthNumber, 0).getDate(),
    first = (start.getDay() + 6) % 7;
  const pretty = new Intl.DateTimeFormat(language[locale], {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(day + 'T12:00:00'));
  const blocked =
    !journalEnabled ||
    busy ||
    !loaded ||
    (!!accountId && !writable) ||
    conflict;
  return (
    <section className="garden journal-stage" aria-label={t.title}>
      <div
        className="journal-layout"
        style={{ '--mood': moodColors[data.mood] } as CSSProperties}
      >
        <header className="j-header">
          <div className="j-card j-wordmark">
            <span className="j-book-mark">
              <JournalGlyph name="ticket" size={28} />
            </span>
            <h1>{t.title}</h1>
            <button className="j-return" onClick={close} disabled={busy}>
              <Icon name="back" size={15} />
              {t.back}
            </button>
          </div>
        </header>
        {(!loaded || error || (journalEnabled && !!accountId && !writable)) && (
          <div className="j-notice" role={error ? 'alert' : 'status'}>
            {error ||
              (!loaded ? (
                <LoadingState inline kind="journal" label={t.entryLoading} />
              ) : (
                t.readonly
              ))}
            {error && (
              <button
                onClick={() => {
                  if (!dirty || window.confirm(t.discard)) {
                    initialDraft.current = null;
                    setLoaded(false);
                    setConflict(false);
                    setReload((v) => v + 1);
                  }
                }}
              >
                {t.reload}
              </button>
            )}
          </div>
        )}
        <FeatureGate
          as="section"
          className="j-card j-feeling"
          locale={locale}
          disabled={!journalEnabled}
        >
          <div className="j-card-label">
            <h2>{t.feeling}</h2>
            <span>{pretty}</span>
          </div>
          <div className="j-orb">
            <i className="j-orbit orbit-one" />
            <i className="j-orbit orbit-two" />
            <MoodFace mood={data.mood} large />
            <span className="j-mood-name">{t[moodLabelKeys[data.mood]]}</span>
            <i className="j-orb-spark spark-a" />
            <i className="j-orb-spark spark-b" />
          </div>
          <div className="j-mood-picker" role="group" aria-label={t.feeling}>
            {moodKeys.map((m) => (
              <button
                key={m}
                aria-label={t[moodLabelKeys[m]]}
                title={t[moodLabelKeys[m]]}
                aria-pressed={m === data.mood}
                disabled={blocked}
                onClick={() => change({ ...data, mood: m })}
              >
                <MoodFace mood={m} />
              </button>
            ))}
          </div>
          <div className="j-weather" role="group" aria-label={t.weather}>
            {weatherKeys.map((w) => (
              <button
                key={w}
                aria-label={`${t.weather} · ${t[w]}`}
                title={t[w]}
                aria-pressed={w === data.weather}
                disabled={blocked}
                onClick={() => change({ ...data, weather: w })}
              >
                <JournalGlyph name={w} size={22} />
              </button>
            ))}
          </div>
          <EnergyMeter
            value={data.energy}
            onChange={(energy) =>
              change({ ...data, energy, energyMode: 'continuous' })
            }
            disabled={blocked}
            locale={locale}
          />
        </FeatureGate>
        <FeatureGate
          as="section"
          className="j-card j-moments"
          locale={locale}
          disabled={!journalEnabled}
        >
          <div className="j-card-label">
            <h2>{t.moments}</h2>
            <span className="j-count">{data.activities.length}/8</span>
          </div>
          <div className="j-activities" role="group" aria-label={t.moments}>
            {activityKeys.map((a) => (
              <button
                key={a}
                aria-pressed={data.activities.includes(a)}
                disabled={blocked}
                onClick={() =>
                  change({
                    ...data,
                    activities: data.activities.includes(a)
                      ? data.activities.filter((v) => v !== a)
                      : [...data.activities, a],
                  })
                }
              >
                <JournalGlyph name={a} size={23} />
                <span>{t[a]}</span>
              </button>
            ))}
          </div>
          <label className="j-note">
            <span className="sr-only">{t.note}</span>
            <textarea
              value={loaded ? data.note : ''}
              maxLength={journalNoteLimit}
              placeholder={t.note}
              rows={2}
              disabled={blocked}
              onChange={(e) => change({ ...data, note: e.target.value })}
            />
            <small>
              {data.note.length}/{journalNoteLimit}
            </small>
          </label>
        </FeatureGate>
        <FeatureGate
          as="section"
          className="j-card j-board-card"
          locale={locale}
          disabled={!journalEnabled}
        >
          <div className="j-card-label j-board-heading">
            <div>
              <h2>{t.board}</h2>
              <span className="j-paper-number">{day.replaceAll('-', '.')}</span>
            </div>
            <div className="j-board-head-actions">
              <span
                className={`j-save-state ${saved ? 'is-saved' : ''}`}
                role="status"
              >
                {busy ? (
                  <LoadingState inline kind="journal" label={t.saving} />
                ) : saved || (!dirty && version !== null) ? (
                  t.saved
                ) : dirty ? (
                  t.unsaved
                ) : (
                  ''
                )}
              </span>
              <button
                className="j-save"
                title={!accountId ? t.guest : undefined}
                onClick={() => void save()}
                disabled={blocked}
              >
                <Icon name={saved ? 'check' : 'plus'} size={16} />
                {accountId ? t.save : t.login}
              </button>
            </div>
          </div>
          <JournalBoard
            snapshotRef={boardSnapshot}
            key={`${day}:${accountId}:${reload}`}
            data={loaded ? data : emptyJournal()}
            onChange={change}
            locale={locale}
            disabled={blocked}
          />
        </FeatureGate>
        <MemoryCapsule
          key={accountId}
          day={day}
          accountId={accountId}
          locale={locale}
          disabled={!journalEnabled || busy || !loaded}
          writable={journalEnabled && writable}
          featureDisabled={!journalEnabled}
        />
        <section
          className="j-card j-calendar"
          style={
            {
              '--calendar-weeks': Math.ceil((first + count) / 7),
            } as CSSProperties
          }
        >
          <div className="j-card-label">
            <h2>{t.calendar}</h2>
            <button
              className="j-today"
              onClick={() => {
                setMonth(today.slice(0, 7));
                choose(today);
              }}
              disabled={busy}
            >
              {t.today}
            </button>
          </div>
          <div className="j-month-nav">
            <button
              aria-label={t.previous}
              title={t.previous}
              disabled={busy || (year <= 2000 && monthNumber === 1)}
              onClick={() =>
                setMonth(
                  localDay(new Date(year, monthNumber - 2, 1)).slice(0, 7),
                )
              }
            >
              <Icon name="back" size={16} />
            </button>
            <strong>
              {new Intl.DateTimeFormat(language[locale], {
                year: 'numeric',
                month: 'short',
              }).format(start)}
            </strong>
            <button
              aria-label={t.next}
              title={t.next}
              disabled={busy || month >= today.slice(0, 7)}
              onClick={() =>
                setMonth(localDay(new Date(year, monthNumber, 1)).slice(0, 7))
              }
            >
              <Icon name="arrow" size={16} />
            </button>
          </div>
          <div className="j-calendar-grid">
            <div className="j-weekdays">
              {Array.from({ length: 7 }, (_, i) =>
                new Intl.DateTimeFormat(language[locale], {
                  weekday: 'narrow',
                }).format(new Date(2026, 9, 12 + i)),
              ).map((v, i) => (
                <span key={i}>{v}</span>
              ))}
            </div>
            <div className="j-days">
              {Array.from({ length: first }, (_, i) => (
                <i key={`blank${i}`} />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const d = `${month}-${String(i + 1).padStart(2, '0')}`,
                  entry = entries[d];
                return (
                  <button
                    key={d}
                    aria-label={`${d}${entry ? ' · ' + t[moodLabelKeys[entry.data.mood]] : ''}`}
                    title={d}
                    aria-pressed={d === day}
                    disabled={
                      d > today ||
                      busy ||
                      !loaded ||
                      !loadedYears.current.has(String(year))
                    }
                    className={`${entry ? 'has-entry' : ''} ${d === today ? 'is-today' : ''}`}
                    style={
                      entry
                        ? ({
                            '--day-color': moodColors[entry.data.mood],
                          } as CSSProperties)
                        : undefined
                    }
                    onClick={() => choose(d)}
                  >
                    <span>{i + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <button
            className="j-delete-day"
            disabled={!journalEnabled || busy || version === null || !accountId}
            onClick={() => void remove()}
          >
            <JournalGlyph name="trash" size={14} />
            {t.remove}
          </button>
        </section>
      </div>
    </section>
  );
}
