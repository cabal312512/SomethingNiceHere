import { LoadingState } from '../../components/LoadingState';
import { rateLimitText } from '../../lib/rate-limit-copy';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@snh/api-client';
import type { Locale } from '@snh/contracts';
import {
  relayBodyLimit,
  relayTitleLimit,
  type RelayAction,
  type RelayView,
  type RelayLibrary,
  type RelayStoryPage,
} from '@snh/contracts/relay';
import { Icon } from '../../components/Icon';
import { FeatureGate } from '../../components/FeatureGate';
import { PlazaArt } from './PlazaArt';
import { RelayEmblem } from './RelayEmblem';
import { relayCopy, relayDuration } from './relay-copy';
import './relay.css';
import './relay-workspace.css';
import './relay-phone.css';

export type RelayDraft = {
  ownerId: string | null;
  title: string;
  body: string;
  turns: Record<string, string>;
  anonymous?: boolean;
  anonymity?: Record<string, boolean>;
};
const blank = (ownerId: string | null): RelayDraft => ({
  ownerId,
  title: '',
  body: '',
  turns: {},
  anonymous: true,
  anonymity: {},
});
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
function cachedDraft(value: string | null, ownerId: string): RelayDraft | null {
  if (!value) return null;
  try {
    const saved = JSON.parse(value);
    if (
      saved.ownerId !== ownerId ||
      typeof saved.title !== 'string' ||
      typeof saved.body !== 'string' ||
      saved.title.length > relayTitleLimit ||
      saved.body.length > relayBodyLimit
    )
      return null;
    const turns: Record<string, string> = {},
      anonymity: Record<string, boolean> = {};
    for (const [id, body] of Object.entries(saved.turns ?? {}))
      if (
        uuid.test(id) &&
        typeof body === 'string' &&
        body.length <= relayBodyLimit
      )
        turns[id] = body;
    for (const [id, flag] of Object.entries(saved.anonymity ?? {}))
      if (uuid.test(id) && typeof flag === 'boolean') anonymity[id] = flag;
    return {
      ownerId,
      title: saved.title,
      body: saved.body,
      turns,
      anonymous: saved.anonymous !== false,
      anonymity,
    };
  } catch {
    return null;
  }
}
export default function Relay({
  locale,
  onClose,
  onLogin,
  draft,
  setDraft,
  requestIds,
  onModeChange,
}: {
  locale: Locale;
  onClose: () => void;
  onLogin: () => void;
  draft: RelayDraft;
  setDraft: (draft: RelayDraft) => void;
  requestIds: Map<string, string>;
  onModeChange: (start: boolean) => void;
}) {
  const t = relayCopy[locale];
  const initial =
    typeof location === 'undefined'
      ? null
      : new URLSearchParams(location.search);
  const [selection, setSelection] = useState<string | null>(
    initial?.get('mode') === 'new' ? 'new' : (initial?.get('story') ?? null),
  );
  const [view, setView] = useState<RelayView>(),
    [accountId, setAccountId] = useState<string | null>(null),
    [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [cacheFailed, setCacheFailed] = useState(false),
    [now, setNow] = useState(Date.now());
  const [libraryPage, setLibraryPage] = useState(1),
    [library, setLibrary] = useState<RelayLibrary>(),
    [libraryBusy, setLibraryBusy] = useState(false);
  const [reader, setReader] = useState<RelayStoryPage>(),
    [readerPage, setReaderPage] = useState(1),
    [readerBusy, setReaderBusy] = useState(false),
    [libraryTick, setLibraryTick] = useState(0),
    [readerTick, setReaderTick] = useState(0);
  const alive = useRef(true),
    working = useRef(false),
    generation = useRef(0),
    lifecycle = useRef(0),
    offset = useRef(0),
    willing = useRef(false),
    featureEnabled = useRef(true),
    selectedRef = useRef(selection),
    readerRef = useRef(reader),
    restored = useRef<string | null>(null);
  selectedRef.current = selection;
  readerRef.current = reader;
  function select(next: string | null) {
    const changed = next !== selectedRef.current;
    const url = new URL(location.href);
    if (next === 'new') {
      url.searchParams.set('mode', 'new');
      url.searchParams.delete('story');
    } else {
      url.searchParams.delete('mode');
      if (next) url.searchParams.set('story', next);
      else url.searchParams.delete('story');
    }
    history.replaceState(history.state, '', url);
    selectedRef.current = next;
    setSelection(next);
    if (changed) {
      setReaderPage(1);
      setReader(undefined);
    }
    onModeChange(next === 'new');
  }
  function update(next: RelayView) {
    featureEnabled.current = next.featureEnabled ?? next.settings.enabled;
    offset.current = next.serverNow - Date.now();
    willing.current = next.willing;
    setView(next);
    setNow(next.serverNow);
    setLibraryTick((n) => n + 1);
    if (!selectedRef.current)
      select(next.assignments[0]?.story.id ?? next.stories[0]?.id ?? null);
    const selected = [
      ...next.stories,
      ...next.assignments.map((a) => a.story),
    ].find((s) => s.id === selectedRef.current);
    if (
      selected &&
      readerRef.current?.story.id === selected.id &&
      readerRef.current.story.version !== selected.version
    )
      setReaderTick((n) => n + 1);
  }
  useEffect(() => {
    alive.current = true;
    const epoch = ++lifecycle.current;
    let poll: ReturnType<typeof setInterval> | undefined,
      pulse: ReturnType<typeof setInterval> | undefined;
    const current = () => alive.current && epoch === lifecycle.current;
    async function read() {
      const token = generation.current;
      try {
        const next = await api.relayView();
        if (current() && !working.current && token === generation.current)
          update(next);
      } catch {
        if (current()) setError(t.offline);
      }
    }
    async function load() {
      try {
        const [context, next] = await Promise.all([
          api.account(),
          api.relayView(),
        ]);
        if (!current()) return;
        const id = context.account?.id ?? null;
        setAccountId(id);
        setReady(true);
        update(next);
        poll = setInterval(() => {
          if (!document.hidden && !working.current) void read();
        }, 5000);
        if (id) {
          const heartbeat = () => {
            if (document.hidden || working.current || !featureEnabled.current)
              return;
            const token = generation.current;
            api
              .relayAction({
                action: 'presence',
                willing: willing.current,
                locale,
              })
              .then((v) => {
                if (
                  current() &&
                  !working.current &&
                  token === generation.current
                )
                  update(v);
              })
              .catch(() => {});
          };
          heartbeat();
          pulse = setInterval(heartbeat, 60000);
        }
      } catch {
        if (current()) setError(t.error);
      }
    }
    void load();
    const clock = setInterval(() => setNow(Date.now() + offset.current), 1000);
    const focus = () => {
      if (!document.hidden && !working.current) void read();
    };
    window.addEventListener('focus', focus);
    return () => {
      alive.current = false;
      clearInterval(poll);
      clearInterval(pulse);
      clearInterval(clock);
      window.removeEventListener('focus', focus);
    };
  }, [locale]);
  useEffect(() => {
    if (!ready) return;
    restored.current = null;
    if (!accountId) {
      if (draft.ownerId) setDraft(blank(null));
      return;
    }
    let cached: RelayDraft | null = null;
    try {
      cached = cachedDraft(
        localStorage.getItem('snh-relay-draft:v2:' + accountId),
        accountId,
      );
    } catch {
      // Browser storage may be disabled; the in-memory draft still works.
    }
    const dirty =
      draft.ownerId === accountId &&
      (draft.title || draft.body || Object.values(draft.turns).some(Boolean));
    setDraft(
      dirty
        ? draft
        : (cached ??
            (draft.ownerId === null
              ? { ...draft, ownerId: accountId }
              : blank(accountId))),
    );
    restored.current = accountId;
  }, [accountId, ready]);
  useEffect(() => {
    if (
      !accountId ||
      draft.ownerId !== accountId ||
      restored.current !== accountId
    )
      return;
    try {
      localStorage.setItem(
        'snh-relay-draft:v2:' + accountId,
        JSON.stringify(draft),
      );
      setCacheFailed(false);
    } catch {
      setCacheFailed(true);
    }
  }, [draft, accountId]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLibraryBusy(true);
    if (!accountId) {
      setLibrary(undefined);
      setLibraryBusy(false);
      return;
    }
    api
      .relayLibrary(libraryPage)
      .then((next) => {
        if (!cancelled) {
          setLibrary(next);
          if (!selectedRef.current && next.items[0]) select(next.items[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setError(t.error);
      })
      .finally(() => {
        if (!cancelled) setLibraryBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, accountId, libraryPage, libraryTick, locale]);
  useEffect(() => {
    if (!ready || !selection || selection === 'new') return;
    let cancelled = false;
    setReaderBusy(true);
    api
      .relayStory(selection, readerPage)
      .then((next) => {
        if (!cancelled) setReader(next);
      })
      .catch(() => {
        if (!cancelled) {
          setReader(undefined);
          setError(t.unavailableStory);
        }
      })
      .finally(() => {
        if (!cancelled) setReaderBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, accountId, selection, readerPage, readerTick, locale]);
  useEffect(() => {
    if (!cacheFailed) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [cacheFailed]);
  function explain(err: unknown) {
    if (err instanceof ApiError) {
      if (err.code === 'RELAY_TASK_EXPIRED') return t.expired;
      if (err.code === 'RELAY_START_LIMIT') return t.startLimit;
      if (err.code === 'RELAY_PAUSED' || err.code === 'SUBMISSIONS_PAUSED')
        return t.available;
      if (err.code === 'ACCOUNT_REQUIRED') return t.loginHint;
      if (err.status === 429) return rateLimitText(err, locale)!;
    }
    return t.error;
  }
  async function run(input: RelayAction) {
    if (working.current || !featureEnabled.current) return;
    working.current = true;
    generation.current++;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const next = await api.relayAction(input);
      if (!alive.current) return;
      update(next);
      if (
        input.action === 'presence' &&
        input.willing &&
        next.assignments[0] &&
        selectedRef.current !== 'new'
      )
        select(next.assignments[0].story.id);
      if (input.action === 'start' || input.action === 'submit') {
        setNotice(
          next.mine.some((m) => m.status === 'pending' && m.body === input.body)
            ? t.held
            : t.sent,
        );
        if (input.action === 'start') {
          setDraft({ ...draft, ownerId: accountId, title: '', body: '' });
          setLibraryPage(1);
          select(next.lastActionStoryId ?? null);
        } else {
          const turns = { ...draft.turns };
          delete turns[input.leaseId];
          const anonymity = { ...draft.anonymity };
          delete anonymity[input.leaseId];
          setDraft({ ...draft, ownerId: accountId, turns, anonymity });
          setReaderTick((n) => n + 1);
        }
      }
    } catch (err) {
      if (alive.current) {
        setError(explain(err));
        if (
          input.action === 'presence' ||
          (err instanceof ApiError && err.code === 'RELAY_TASK_EXPIRED')
        )
          api
            .relayView()
            .then(update)
            .catch(() => {});
      }
    } finally {
      working.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function requestId(key: string) {
    const id = accountId + ':' + key;
    if (!requestIds.has(id)) requestIds.set(id, crypto.randomUUID());
    return requestIds.get(id)!;
  }
  const task = view?.assignments.find((a) => a.story.id === selection),
    story = reader?.story;
  const enabled = view?.settings.enabled ?? false,
    activeTask = !!task && task.lease.expiresAt > now;
  const body = task ? (draft.turns[task.lease.id] ?? '') : '',
    anonymous = task
      ? (draft.anonymity?.[task.lease.id] ?? task.lease.anonymous ?? true)
      : (draft.anonymous ?? true);
  const quota = view?.dailyStarts ?? { count: 0, limit: 2, resetAt: 0 },
    remaining = Math.max(0, quota.limit - quota.count);
  const recovered = Object.entries(draft.turns).filter(
    ([id, value]) => value && !view?.assignments.some((a) => a.lease.id === id),
  );
  const status = (state: string) =>
    state === 'review'
      ? t.review
      : state === 'complete'
        ? t.complete
        : state === 'paused'
          ? t.paused
          : state === 'archived'
            ? t.archived
            : state === 'deleted'
              ? t.deleted
              : t.waiting;
  const date = (value: number) =>
    new Date(value).toLocaleString(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  function posting(value: boolean) {
    setDraft(
      task
        ? {
            ...draft,
            ownerId: accountId,
            anonymity: { ...draft.anonymity, [task.lease.id]: value },
          }
        : { ...draft, ownerId: accountId, anonymous: value },
    );
  }
  function postingChoice() {
    return (
      <div className="relay-posting-choice">
        <div role="group" aria-label={t.identity}>
          <button
            type="button"
            aria-pressed={anonymous}
            onClick={() => posting(true)}
          >
            {t.anonymous}
          </button>
          <button
            type="button"
            aria-pressed={!anonymous}
            onClick={() => posting(false)}
          >
            {t.named}
          </button>
        </div>
        <small>{anonymous ? t.anonymousHint : t.namedHint}</small>
      </div>
    );
  }
  function pager(
    page: number,
    pages: number,
    change: (n: number) => void,
    kind: string,
  ) {
    return (
      <nav className="relay-pager" aria-label={kind}>
        <button
          type="button"
          aria-label={`${t.previous} · ${kind}`}
          disabled={page <= 1}
          onClick={() => change(page - 1)}
        >
          <Icon name="back" size={14} />
        </button>
        <span>
          {page} / {pages}
        </span>
        <button
          type="button"
          aria-label={`${t.nextPage} · ${kind}`}
          disabled={page >= pages}
          onClick={() => change(page + 1)}
        >
          <Icon name="arrow" size={14} />
        </button>
      </nav>
    );
  }
  return (
    <section className="garden relay-stage relay-v2" aria-label={t.next}>
      <div className="relay-surface">
        <header className="relay-header">
          <div className="relay-wordmark">
            <span className="relay-paper-icon">
              <RelayEmblem />
            </span>
            <div>
              <h1>{t.next}</h1>
            </div>
          </div>
          <button className="relay-return" onClick={onClose}>
            <Icon name="back" size={16} />
            {t.back}
          </button>
        </header>
        <aside className="relay-side-controls">
          <div className="relay-participate">
            {accountId ? (
              <>
                <label className="relay-willing">
                  <span>{t.willing}</span>
                  <input
                    type="checkbox"
                    checked={view?.willing ?? false}
                    disabled={busy || !enabled}
                    onChange={(e) => {
                      willing.current = e.target.checked;
                      if (view) setView({ ...view, willing: e.target.checked });
                      void run({
                        action: 'presence',
                        willing: e.target.checked,
                        locale,
                      });
                    }}
                  />
                  <span className="relay-switch" aria-hidden="true" />
                </label>
              </>
            ) : (
              <>
                <button className="relay-primary" onClick={onLogin}>
                  {t.login}
                  <Icon name="arrow" size={15} />
                </button>
                <p>{t.loginHint}</p>
              </>
            )}
            <button
              className="relay-start"
              aria-label={t.start}
              disabled={!enabled || busy || (!!accountId && !remaining)}
              onClick={() => (accountId ? select('new') : onLogin())}
            >
              <Icon name="plus" size={17} />
              {t.start}
              <span>{accountId ? `${remaining}/2` : ''}</span>
            </button>
          </div>
          <div className="relay-task-heading">
            <span>{t.tasks}</span>
            <small>
              {view?.assignments.length ?? 0}
              {view?.settings.maxAssignments
                ? ` / ${view.settings.maxAssignments}`
                : ' · ∞'}
            </small>
          </div>
          <div className="relay-task-list">
            {view?.assignments.map((a) => (
              <button
                key={a.lease.id}
                className={`${selection === a.story.id ? 'selected ' : ''}is-${a.lease.phase}`}
                aria-pressed={selection === a.story.id}
                onClick={() => select(a.story.id)}
              >
                <span className="relay-task-dot" />
                <div>
                  <small>
                    {a.lease.phase === 'invited' ? t.invitation : t.writing}
                    <time>{relayDuration(a.lease.expiresAt - now, t)}</time>
                  </small>
                  <strong>{a.story.title || t.deletedTitle}</strong>
                </div>
                <Icon name="arrow" size={14} />
              </button>
            ))}
            {!view?.assignments.length && (
              <p className="relay-task-empty">{t.noTask}</p>
            )}
          </div>
        </aside>
        <FeatureGate
          as="section"
          className="relay-library"
          showMessage={false}
          label={t.libraryMine}
          locale={locale}
          disabled={view?.featureEnabled === false}
        >
          <div className="relay-library-heading">
            <span>
              <Icon name="letter" size={16} />
              {t.libraryMine}
              <small>{library?.total ?? 0}</small>
            </span>
            <button
              type="button"
              aria-label={t.refresh}
              onClick={() => {
                setLibraryTick((n) => n + 1);
                setReaderTick((n) => n + 1);
              }}
            >
              <Icon name="refresh" size={13} />
            </button>
          </div>
          <div className="relay-story-list" aria-busy={libraryBusy}>
            {libraryBusy && (
              <LoadingState
                kind="story"
                label={t.loading}
                compact={true}
                inline={!!library}
              />
            )}
            {library?.items.map((s) => (
              <button
                key={s.id}
                className={`relay-story-pick ${selection === s.id ? 'selected' : ''}`}
                aria-pressed={selection === s.id}
                onClick={() => select(s.id)}
              >
                <span className="relay-list-number">
                  {String(s.turnCount ?? s.turns.length).padStart(2, '0')}
                </span>
                <div>
                  <strong>{s.title || t.deletedTitle}</strong>
                  <small>
                    {status(s.state)}
                    <i />
                    {s.startedByMe
                      ? t.started
                      : s.joinedByMe
                        ? t.joined
                        : date(s.updatedAt)}
                  </small>
                </div>
              </button>
            ))}
            {ready && !libraryBusy && !library?.items.length && (
              <p className="relay-list-empty">
                {accountId ? t.noMine : t.loginHint}
              </p>
            )}
          </div>
          {library &&
            library.pages > 1 &&
            pager(library.page, library.pages, setLibraryPage, t.stories)}
          {!!recovered.length && (
            <details className="relay-mine relay-recovered">
              <summary>
                {t.drafts} · {recovered.length}
              </summary>
              {recovered.map(([id, text]) => (
                <div key={id}>
                  <textarea readOnly value={text} aria-label={t.drafts} />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(text)
                        .then(() => setNotice(t.copied))
                        .catch(() => setError(t.error));
                    }}
                  >
                    {t.copy}
                  </button>
                </div>
              ))}
            </details>
          )}
        </FeatureGate>
        <FeatureGate
          locale={locale}
          disabled={view?.featureEnabled === false}
          className={`relay-main ${selection === 'new' ? 'is-composing' : ''}`}
        >
          {(error || notice || cacheFailed) && (
            <div className="relay-feedback" aria-live="polite">
              {error ? (
                <p role="alert">{error}</p>
              ) : notice ? (
                <p className="success">{notice}</p>
              ) : null}
              {cacheFailed && <p role="alert">{t.cachedFailed}</p>}
            </div>
          )}
          {selection === 'new' && accountId ? (
            <form
              className="relay-new"
              aria-label={t.start}
              onSubmit={(e) => {
                e.preventDefault();
                void run({
                  action: 'start',
                  title: draft.title.trim(),
                  body: draft.body.trim(),
                  anonymous: draft.anonymous ?? true,
                  requestId: requestId(
                    'start:' + draft.title + ':' + draft.body + ':' + anonymous,
                  ),
                });
              }}
            >
              <div className="relay-compose-sheet">
                <label className="sr-only" htmlFor="relay-title">
                  {t.title}
                </label>
                <input
                  id="relay-title"
                  className="relay-title-input"
                  placeholder={t.title}
                  maxLength={relayTitleLimit}
                  required
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      ownerId: accountId,
                      title: e.target.value,
                    })
                  }
                />
                <label className="sr-only" htmlFor="relay-beginning">
                  {t.beginning}
                </label>
                <textarea
                  id="relay-beginning"
                  className="relay-writing-paper"
                  placeholder={t.beginning}
                  maxLength={relayBodyLimit}
                  required
                  value={draft.body}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      ownerId: accountId,
                      body: e.target.value,
                    })
                  }
                />
              </div>
              <div className="relay-new-toolbar">
                {postingChoice()}
                <div className="relay-paper-foot">
                  <span>
                    {draft.body.length} / {relayBodyLimit}
                  </span>
                  <button
                    className="relay-primary"
                    disabled={
                      busy ||
                      !enabled ||
                      !remaining ||
                      !draft.title.trim() ||
                      !draft.body.trim()
                    }
                  >
                    {busy ? (
                      <LoadingState inline kind="story" label={t.saving} />
                    ) : (
                      t.send
                    )}
                    <Icon name="arrow" size={17} />
                  </button>
                </div>
              </div>
              <p className="relay-draft-note">
                {!remaining ? t.startLimit : t.privateDraft}
              </p>
            </form>
          ) : (
            <>
              <section className="relay-reading-card" aria-busy={readerBusy}>
                {story ? (
                  <>
                    <div className="relay-story-heading">
                      <h2>{story.title || t.deletedTitle}</h2>
                      <span className={`relay-state-tag is-${story.state}`}>
                        {status(story.state)}
                      </span>
                    </div>
                    <div
                      className="relay-scroll-paper"
                      tabIndex={0}
                      aria-label={story.title || t.deletedTitle}
                    >
                      {story.state === 'deleted' ? (
                        <p className="relay-deleted-note">{t.deletedStory}</p>
                      ) : (
                        story.turns.map((p, i) => (
                          <article
                            className={`relay-paragraph ${p.mine ? 'is-mine' : ''}`}
                            key={p.id}
                          >
                            <span>
                              {String(story.turnOffset + i + 1).padStart(
                                2,
                                '0',
                              )}
                            </span>
                            <div>
                              <p>
                                {p.body ||
                                  (p.status === 'deleted'
                                    ? t.deletedPart
                                    : t.hidden)}
                              </p>
                              <footer>
                                {!p.anonymous && p.authorName && (
                                  <strong>{p.authorName}</strong>
                                )}
                                <time
                                  dateTime={new Date(p.createdAt).toISOString()}
                                >
                                  {date(p.createdAt)}
                                </time>
                                <span>
                                  {[p.location?.region, p.location?.country]
                                    .filter(Boolean)
                                    .join(' · ') || t.noLocation}
                                </span>
                                {p.mine && <small>{t.minePart}</small>}
                                {p.status === 'pending' && (
                                  <small>{t.pending}</small>
                                )}
                                {p.status === 'rejected' && (
                                  <small>{t.rejected}</small>
                                )}
                              </footer>
                            </div>
                          </article>
                        ))
                      )}
                    </div>
                    {reader && reader.pages > 1 && (
                      <div className="relay-reader-foot">
                        {pager(
                          reader.page,
                          reader.pages,
                          setReaderPage,
                          t.readStory,
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="relay-empty">
                    {readerBusy || !ready ? (
                      <LoadingState kind="story" label={t.loading} />
                    ) : (
                      <>
                        <PlazaArt kind="relay" />
                        <p role="status">{t.emptyReading}</p>
                      </>
                    )}
                  </div>
                )}
              </section>
              {task && (
                <section className={`relay-turn-desk is-${task.lease.phase}`}>
                  <div className="relay-turn-heading">
                    <span>
                      <i />
                      {task.lease.phase === 'invited'
                        ? t.invitation
                        : t.writing}
                    </span>
                    <time
                      aria-label={`${t.remaining} ${relayDuration(task.lease.expiresAt - now, t)}`}
                      title={`${t.due} ${date(task.lease.expiresAt)}`}
                    >
                      {relayDuration(task.lease.expiresAt - now, t)}
                    </time>
                  </div>
                  {!activeTask ? (
                    <p className="relay-expired">{t.expired}</p>
                  ) : task.lease.phase === 'invited' ? (
                    <>
                      <p className="relay-invite-rule">
                        {t.writeWindow}{' '}
                        {relayDuration(
                          (view?.settings.writingMinutes ?? 4320) * 60000,
                          t,
                        )}{' '}
                        · {t.due} {date(task.lease.expiresAt)}
                      </p>
                      <div className="relay-compose-toolbar">
                        {postingChoice()}
                        <div className="relay-invite-actions">
                          <button
                            className="relay-text"
                            disabled={busy}
                            onClick={() =>
                              void run({
                                action: 'skip',
                                storyId: task.story.id,
                                leaseId: task.lease.id,
                              })
                            }
                          >
                            {t.skip}
                          </button>
                          <button
                            className="relay-primary"
                            disabled={busy || !enabled || !story}
                            onClick={() =>
                              void run({
                                action: 'accept',
                                storyId: task.story.id,
                                leaseId: task.lease.id,
                                anonymous,
                              })
                            }
                          >
                            {t.accept}
                            <Icon name="arrow" size={16} />
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run({
                          action: 'submit',
                          storyId: task.story.id,
                          leaseId: task.lease.id,
                          body: body.trim(),
                          anonymous,
                          requestId: requestId(
                            task.lease.id + ':' + body + ':' + anonymous,
                          ),
                        });
                      }}
                    >
                      <label className="sr-only" htmlFor="relay-continuation">
                        {t.continue}
                      </label>
                      <textarea
                        id="relay-continuation"
                        className="relay-continuation"
                        placeholder={t.continue}
                        value={body}
                        maxLength={relayBodyLimit}
                        required
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            ownerId: accountId,
                            turns: {
                              ...draft.turns,
                              [task.lease.id]: e.target.value,
                            },
                          })
                        }
                      />
                      <div className="relay-compose-toolbar">
                        {postingChoice()}
                        <div className="relay-write-actions">
                          <span>
                            {body.length} / {relayBodyLimit}
                          </span>
                          <button
                            type="button"
                            className="relay-text"
                            disabled={busy}
                            onClick={() =>
                              void run({
                                action: 'skip',
                                storyId: task.story.id,
                                leaseId: task.lease.id,
                              })
                            }
                          >
                            {t.skip}
                          </button>
                          <button
                            className="relay-primary"
                            disabled={busy || !enabled || !body.trim()}
                          >
                            {busy ? (
                              <LoadingState
                                inline
                                kind="story"
                                label={t.saving}
                              />
                            ) : (
                              t.send
                            )}
                            <Icon name="arrow" size={16} />
                          </button>
                        </div>
                      </div>
                      <small className="relay-draft-note">
                        {t.privateDraft}
                      </small>
                    </form>
                  )}
                </section>
              )}
            </>
          )}
        </FeatureGate>
      </div>
    </section>
  );
}
