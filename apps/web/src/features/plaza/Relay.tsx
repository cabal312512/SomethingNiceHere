import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@snh/api-client';
import type { Locale } from '@snh/contracts';
import type { RelayAction, RelayView } from '@snh/contracts/relay';
import { Icon } from '../../components/Icon';
import { plazaCopy } from './copy';
import { PlazaArt } from './PlazaArt';
import { RelayEmblem } from './RelayEmblem';
import './relay.css';

export type RelayDraft = {
  ownerId: string | null;
  title: string;
  body: string;
  turns: Record<string, string>;
};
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
  const t = plazaCopy[locale];
  const [view, setView] = useState<RelayView>();
  const [accountId, setAccountId] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(
    draft.body ||
      draft.title ||
      (typeof location !== 'undefined' &&
        new URLSearchParams(location.search).get('mode') === 'new')
      ? 'new'
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);
  const alive = useRef(true);
  const working = useRef(false);
  const revision = useRef(0);
  const willing = useRef(false);
  const selectedRef = useRef(selection);
  selectedRef.current = selection;
  function select(next: string | null) {
    const url = new URL(location.href);
    if (next === 'new') url.searchParams.set('mode', 'new');
    else url.searchParams.delete('mode');
    history.replaceState(history.state, '', url);
    selectedRef.current = next;
    setSelection(next);
    onModeChange(next === 'new');
  }
  function update(v: RelayView) {
    offset.current = v.serverNow - Date.now();
    willing.current = v.willing;
    setView(v);
    setNow(v.serverNow);
    if (!selectedRef.current)
      select(v.assignments[0]?.story.id ?? v.stories[0]?.id ?? null);
  }
  useEffect(() => {
    alive.current = true;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    async function load() {
      try {
        const [context, v] = await Promise.all([
          api.account(),
          api.relayView(),
        ]);
        if (!alive.current) return;
        const id = context.account?.id ?? null;
        setAccountId(id);
        if (draft.ownerId && draft.ownerId !== id)
          setDraft({ ownerId: id, title: '', body: '', turns: {} });
        update(v);
        poll = setInterval(() => {
          if (document.hidden || working.current) return;
          const generation = revision.current;
          api
            .relayView()
            .then((next) => {
              if (
                alive.current &&
                !working.current &&
                generation === revision.current
              )
                update(next);
            })
            .catch(() => {
              if (alive.current) setError(t.offline);
            });
        }, 15000);
        if (id) {
          const pulse = () => {
            if (document.hidden || working.current) return;
            const generation = revision.current;
            api
              .relayAction({
                action: 'presence',
                willing: willing.current,
                locale,
              })
              .then((next) => {
                if (
                  alive.current &&
                  !working.current &&
                  generation === revision.current
                )
                  update(next);
              })
              .catch(() => {});
          };
          pulse();
          heartbeat = setInterval(pulse, 60000);
        }
      } catch {
        if (alive.current) setError(t.error);
      }
    }
    void load();
    const clock = setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => {
      alive.current = false;
      clearInterval(clock);
      clearInterval(poll);
      clearInterval(heartbeat);
    };
  }, [locale]);
  const dirty = !!(draft.body || Object.values(draft.turns).some(Boolean));
  useEffect(() => {
    if (!dirty) return;
    const before = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);
  function explain(error: unknown) {
    if (error instanceof ApiError) {
      if (error.code === 'RELAY_TASK_EXPIRED') return t.expired;
      if (error.code === 'RELAY_PAUSED' || error.code === 'SUBMISSIONS_PAUSED')
        return t.available;
      if (error.code === 'ACCOUNT_REQUIRED') return t.loginHint;
      if (error.status === 429 || error.code === 'RELAY_START_LIMIT')
        return t.limited;
    }
    return t.error;
  }
  async function run(input: RelayAction) {
    if (working.current) return;
    working.current = true;
    revision.current++;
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
        const pending = next.mine.some(
          (m) => m.status === 'pending' && m.body === input.body,
        );
        setNotice(pending ? t.held : t.sent);
        if (input.action === 'start') {
          setDraft({ ...draft, ownerId: accountId, title: '', body: '' });
          const created = next.stories.find((s) =>
            s.turns.some((p) => p.mine && p.body === input.body),
          );
          select(created?.id ?? null);
        } else {
          const turns = { ...draft.turns };
          delete turns[input.leaseId];
          setDraft({ ...draft, ownerId: accountId, turns });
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
    const scoped = accountId + ':' + key;
    if (!requestIds.has(scoped)) requestIds.set(scoped, crypto.randomUUID());
    return requestIds.get(scoped)!;
  }
  const task = view?.assignments.find((a) => a.story.id === selection);
  const story = task?.story ?? view?.stories.find((s) => s.id === selection);
  const activeTask = task && task.lease.expiresAt > now;
  const body = task ? (draft.turns[task.lease.id] ?? '') : '';
  const seconds = task
    ? Math.max(0, Math.ceil((task.lease.expiresAt - now) / 1000))
    : 0;
  const time = `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  const enabled = view?.settings.enabled ?? false;
  const recovered = Object.entries(draft.turns).filter(
    ([key, value]) =>
      value && !view?.assignments.some((a) => a.lease.id === key),
  );
  const statusLabel = (state: string) =>
    state === 'complete'
      ? t.complete
      : state === 'review'
        ? t.review
        : state === 'paused'
          ? t.paused
          : t.waiting;
  return (
    <section className="garden relay-stage" aria-label={t.next}>
      <div className="relay-surface">
        <header className="relay-header">
          <div className="relay-wordmark">
            <span className="relay-paper-icon">
              <RelayEmblem />
            </span>
            <div>
              <h1>{t.next}</h1>
              <p>{t.nextHint}</p>
            </div>
          </div>
          <button className="relay-return" onClick={onClose}>
            <Icon name="back" size={16} />
            {t.back}
          </button>
        </header>
        <div className="relay-layout">
          <aside className="relay-sidebar">
            <section className="relay-side-controls">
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
                          const checked = e.target.checked;
                          willing.current = checked;
                          if (view) setView({ ...view, willing: checked });
                          void run({
                            action: 'presence',
                            willing: checked,
                            locale,
                          });
                        }}
                      />
                      <span className="relay-switch" aria-hidden="true" />
                    </label>
                    <p>{view?.willing ? t.willingHint : t.noTask}</p>
                  </>
                ) : (
                  <>
                    <button className="relay-primary" onClick={onLogin}>
                      {t.login}
                      <Icon name="arrow" size={16} />
                    </button>
                    <p>{t.loginHint}</p>
                  </>
                )}
                <button
                  className="relay-start"
                  disabled={!enabled || busy}
                  onClick={() => {
                    if (!accountId) onLogin();
                    else select('new');
                  }}
                >
                  <Icon name="plus" size={17} />
                  {t.start}
                </button>
              </div>
              {!!view?.assignments.length && (
                <div className="relay-task-list">
                  {view.assignments.map((a) => (
                    <button
                      key={a.lease.id}
                      className={selection === a.story.id ? 'selected' : ''}
                      onClick={() => select(a.story.id)}
                    >
                      <span className="relay-task-dot" />
                      <div>
                        <small>
                          {a.lease.phase === 'invited'
                            ? t.invitation
                            : t.writing}
                        </small>
                        <strong>{a.story.title}</strong>
                      </div>
                      <Icon name="arrow" size={16} />
                    </button>
                  ))}
                </div>
              )}
            </section>
            <section className="relay-library" aria-label={t.stories}>
              <div className="relay-list-heading">
                <span>{t.stories}</span>
                <button
                  aria-label={t.refresh}
                  disabled={busy}
                  onClick={() => {
                    api
                      .relayView()
                      .then(update)
                      .catch(() => setError(t.error));
                  }}
                >
                  <Icon name="refresh" size={15} />
                </button>
              </div>
              <div className="relay-story-list">
                {view?.stories.map((s) => (
                  <button
                    key={s.id}
                    className={`relay-story-pick ${selection === s.id ? 'selected' : ''}`}
                    onClick={() => select(s.id)}
                  >
                    <span className="relay-list-number">
                      {String(s.turns.length).padStart(2, '0')}
                    </span>
                    <div>
                      <strong>{s.title}</strong>
                      <small>
                        {statusLabel(s.state)}
                        <i />
                        {s.turns.length}/{s.maxTurns}
                      </small>
                    </div>
                  </button>
                ))}
                {view && !view.stories.length && (
                  <p className="relay-list-empty">{t.nextEmpty}</p>
                )}
              </div>
              {!!view?.mine.length && (
                <details className="relay-mine">
                  <summary>
                    {t.mine} · {view.mine.length}
                  </summary>
                  {view.mine.map((m, i) => (
                    <div key={`${m.storyId}-${i}`}>
                      <strong>{m.title}</strong>
                      <small>
                        {m.status === 'pending' ? t.pending : t.rejected}
                      </small>
                      <p>{m.body}</p>
                    </div>
                  ))}
                </details>
              )}
              {!!recovered.length && (
                <details className="relay-mine relay-recovered">
                  <summary>
                    {t.drafts} · {recovered.length}
                  </summary>
                  {recovered.map(([id, body]) => (
                    <div key={id}>
                      <textarea readOnly value={body} aria-label={t.drafts} />
                      <p>{t.privateDraft}</p>
                    </div>
                  ))}
                </details>
              )}
            </section>
          </aside>
          <div className="relay-main">
            <div className="relay-feedback" aria-live="polite">
              {error ? (
                <p role="alert">{error}</p>
              ) : notice ? (
                <p className="success">{notice}</p>
              ) : !enabled && view ? (
                <p>{t.available}</p>
              ) : null}
            </div>
            {!view && !error ? (
              <div className="relay-empty">
                <PlazaArt kind="relay" />
                <p role="status">{t.loading}</p>
              </div>
            ) : selection === 'new' && accountId ? (
              <form
                className="relay-new"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    action: 'start',
                    title: draft.title.trim(),
                    body: draft.body.trim(),
                    requestId: requestId(
                      'start:' + draft.title + ':' + draft.body,
                    ),
                  });
                }}
              >
                <span className="relay-eyebrow">
                  01 <i />
                  {t.start}
                </span>
                <label className="sr-only" htmlFor="relay-title">
                  {t.title}
                </label>
                <input
                  id="relay-title"
                  className="relay-title-input"
                  placeholder={t.title}
                  maxLength={48}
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
                  maxLength={600}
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
                <div className="relay-paper-foot">
                  <span>{draft.body.length} / 600</span>
                  <button
                    className="relay-primary"
                    disabled={
                      busy ||
                      !enabled ||
                      !draft.title.trim() ||
                      !draft.body.trim()
                    }
                  >
                    {busy ? t.saving : t.send}
                    <Icon name="arrow" size={17} />
                  </button>
                </div>
                <p className="relay-draft-note">{t.privateDraft}</p>
              </form>
            ) : story ? (
              <div className="relay-reading">
                <div className="relay-story-heading">
                  <span className="relay-eyebrow">
                    {t.readStory} <i />
                    {story.turns.length}/{story.maxTurns}
                  </span>
                  <h2>{story.title}</h2>
                  <span className="relay-story-meta">
                    {story.participants} {t.people}
                    <i />
                    {statusLabel(story.state)}
                  </span>
                </div>
                <div
                  className="relay-scroll-paper"
                  tabIndex={0}
                  aria-label={story.title}
                >
                  {story.turns.map((p, i) => (
                    <article
                      className={`relay-paragraph ${p.mine ? 'is-mine' : ''}`}
                      key={p.id}
                    >
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <p>{p.body || t.hidden}</p>
                    </article>
                  ))}
                </div>
                {task ? (
                  <div className="relay-turn-desk">
                    <div className="relay-turn-heading">
                      <span>
                        <i />
                        {task.lease.phase === 'invited'
                          ? t.invitation
                          : t.writing}
                      </span>
                      <time aria-label={`${t.remaining} ${time}`}>{time}</time>
                    </div>
                    {!activeTask ? (
                      <p className="relay-expired">{t.expired}</p>
                    ) : task.lease.phase === 'invited' ? (
                      <div className="relay-invite-actions">
                        <p>{t.instructions}</p>
                        <button
                          className="relay-text"
                          disabled={busy}
                          onClick={() =>
                            void run({
                              action: 'skip',
                              storyId: story.id,
                              leaseId: task.lease.id,
                            })
                          }
                        >
                          {t.skip}
                        </button>
                        <button
                          className="relay-primary"
                          disabled={busy || !enabled}
                          onClick={() =>
                            void run({
                              action: 'accept',
                              storyId: story.id,
                              leaseId: task.lease.id,
                            })
                          }
                        >
                          {t.accept}
                          <Icon name="arrow" size={17} />
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run({
                            action: 'submit',
                            storyId: story.id,
                            leaseId: task.lease.id,
                            body: body.trim(),
                            requestId: requestId(task.lease.id + ':' + body),
                          });
                        }}
                      >
                        {story.turns.length === story.maxTurns - 1 && (
                          <p className="relay-last">{t.last}</p>
                        )}
                        <label className="sr-only" htmlFor="relay-continuation">
                          {t.continue}
                        </label>
                        <textarea
                          id="relay-continuation"
                          className="relay-continuation"
                          placeholder={t.continue}
                          value={body}
                          maxLength={600}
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
                        <div className="relay-write-actions">
                          <span>{body.length}/600</span>
                          {!task.lease.extended &&
                            view!.settings.extensionMinutes > 0 && (
                              <button
                                type="button"
                                className="relay-text"
                                disabled={busy || !enabled}
                                onClick={() =>
                                  void run({
                                    action: 'extend',
                                    storyId: story.id,
                                    leaseId: task.lease.id,
                                  })
                                }
                              >
                                {t.extend}
                              </button>
                            )}
                          <button
                            type="button"
                            className="relay-text"
                            disabled={busy}
                            onClick={() =>
                              void run({
                                action: 'skip',
                                storyId: story.id,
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
                            {busy ? t.saving : t.send}
                            <Icon name="arrow" size={17} />
                          </button>
                        </div>
                      </form>
                    )}
                    {!!body && !activeTask && (
                      <textarea
                        className="relay-continuation"
                        readOnly
                        value={body}
                        aria-label={t.privateDraft}
                      />
                    )}
                  </div>
                ) : (
                  <div className="relay-reading-foot">
                    <span>{statusLabel(story.state)}</span>
                    <span className="relay-dots" aria-hidden="true">
                      · · ·
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="relay-empty">
                <PlazaArt kind="relay" />
                <h2>{t.nextEmpty}</h2>
                <p>{t.instructions}</p>
                <button
                  className="relay-primary"
                  disabled={!enabled}
                  onClick={() => (accountId ? select('new') : onLogin())}
                >
                  {accountId ? t.start : t.login}
                  <Icon name="arrow" size={17} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
