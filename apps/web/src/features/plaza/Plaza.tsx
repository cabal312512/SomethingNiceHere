import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Kind, Locale } from '@snh/contracts';
import type { RelayView } from '@snh/contracts/relay';
import { api } from '@snh/api-client';
import { copy, kinds } from '../../lib/i18n';
import { Icon } from '../../components/Icon';
import { plazaCopy } from './copy';
import { LittleArt } from './PlazaArt';
import { RelayEntryArt } from './RelayEntryArt';
import { SettingsArea } from '../settings/SettingsArea';
import './plaza.css';
import './relay-entry.css';
import './small-entry.css';
import './plaza-phone.css';
import { JournalEntry } from '../journal/JournalEntry';
import { CoreWorld } from './world/CoreWorld';
import type { CoreMemory, CoreWorld as World } from './world/core-world';
import PageCompanions from '../companions/page-companions/PageCompanions';
import { GameEntry } from '../game/GameEntry.tsx';
import type { CoreScene } from './world/scenes';
import { LoadingMark } from '../../components/LoadingState';

export default function Plaza({
  locale,
  onSmall,
  onRelay,
  onJournal,
  onCanvas,
  onGame,
  coreMemory,
  suspended,
}: {
  locale: Locale;
  onSmall: (kind?: Kind) => void;
  onRelay: (start?: boolean) => void;
  onJournal: () => void;
  onCanvas: () => void;
  onGame: () => void;
  coreMemory: RefObject<CoreMemory>;
  suspended?: boolean;
}) {
  const t = plazaCopy[locale];
  const [relay, setRelay] = useState<RelayView>();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [settingsOverlay, setSettingsOverlay] = useState(false);
  const [coreScene, setCoreScene] = useState<CoreScene | undefined>(
    coreMemory.current.snapshot?.scene ?? coreMemory.current.selectedScene,
  );
  const coreEngine = useRef<World | null>(null);
  const serverOffset = useRef(0);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    let alive = true;
    let reading = false;
    let available = false;
    function apply(view: RelayView, authenticated: boolean) {
      serverOffset.current = view.serverNow - Date.now();
      available = authenticated && view.willing && view.settings.enabled;
      setSignedIn(authenticated);
      setRelay(view);
      setFailed(false);
    }
    async function refresh() {
      if (reading) return;
      reading = true;
      try {
        const [context, view] = await Promise.all([
          api.account(),
          api.relayView(),
        ]);
        if (alive) apply(view, !!context.account);
      } catch {
        if (alive) setFailed(true);
      } finally {
        reading = false;
      }
    }
    refreshRef.current = refresh;
    void refresh();
    const poll = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    const heartbeat = window.setInterval(() => {
      if (document.hidden || !available || reading) return;
      reading = true;
      api
        .relayAction({ action: 'presence', willing: true, locale })
        .then((view) => {
          if (alive) apply(view, true);
        })
        .catch(() => {
          if (alive) {
            available = false;
            setFailed(true);
          }
        })
        .finally(() => {
          reading = false;
        });
    }, 60000);
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      alive = false;
      refreshRef.current = null;
      window.clearInterval(poll);
      window.clearInterval(heartbeat);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [locale]);
  const assignments =
    relay?.assignments.filter(
      (a) => a.lease.expiresAt > Date.now() + serverOffset.current,
    ) ?? [];
  const entryState = failed
    ? 'error'
    : signedIn === null
      ? 'loading'
      : !signedIn
        ? 'guest'
        : assignments.some((a) => a.lease.phase === 'writing')
          ? 'writing'
          : assignments.length
            ? 'invited'
            : relay?.settings.enabled === false
              ? 'paused'
              : 'empty';
  const statusLabel =
    entryState === 'error'
      ? t.entryError
      : entryState === 'loading'
        ? t.entryLoading
        : entryState === 'guest'
          ? t.entryGuest
          : entryState === 'writing'
            ? t.entryWriting
            : entryState === 'invited'
              ? t.entryReceived.replace('{count}', String(assignments.length))
              : entryState === 'paused'
                ? t.entryPaused
                : t.entryEmpty;
  return (
    <section className="garden plaza-stage" aria-label={t.plaza}>
      <div className="plaza-grid">
        <section
          className="plaza-card plaza-core"
          aria-labelledby="plaza-heading"
        >
          <h1 className="sr-only" id="plaza-heading" tabIndex={-1}>
            {t.plaza}
          </h1>
          <CoreWorld
            locale={locale}
            memory={coreMemory}
            engineRef={coreEngine}
            suspended={suspended || settingsOverlay}
            onSceneChange={setCoreScene}
          />
        </section>
        <JournalEntry locale={locale} onOpen={onJournal} />
        <GameEntry
          locale={locale}
          onOpen={onGame}
          suspended={suspended || settingsOverlay}
          mushroom={
            !coreScene || !['raft', 'burrow', 'pond'].includes(coreScene)
          }
        />
        <SettingsArea
          locale={locale}
          canvasTitle={t.canvas}
          onCanvas={onCanvas}
          onOverlayChange={setSettingsOverlay}
        />
        <section
          className="plaza-card plaza-small small-entry"
          aria-label={t.small}
        >
          <div className="plaza-card-heading">
            <h2>{t.small}</h2>
            <span className="small-entry-header-decor" aria-hidden="true">
              <svg viewBox="0 0 100 13" fill="none">
                <path
                  d="M2 8c13-12 21 10 35-1s21 8 34-1 17-1 27-2"
                  stroke="currentColor"
                  strokeWidth=".8"
                  strokeDasharray="1 4"
                  strokeLinecap="round"
                />
                <circle cx="15" cy="5" r="2.2" fill="#b5dcec" />
                <rect
                  x="36"
                  y="4"
                  width="4"
                  height="4"
                  rx="1"
                  fill="#d9ecb7"
                  transform="rotate(-15 38 6)"
                />
                <path d="m61 3 3 2-1 4-3-1-1-3 2-2Z" fill="#dec5eb" />
                <path d="m83 2 5 3-5 3-2-3 2-3Z" fill="#eaddaa" />
              </svg>
            </span>
            <button
              className="plaza-text-button"
              aria-label={`${t.small} · ${t.all}`}
              onClick={() => onSmall()}
            >
              <Icon name="arrow" size={16} />
            </button>
          </div>
          <div className="plaza-little-grid">
            {kinds.map((kind) => (
              <button
                key={kind}
                className={`plaza-little plaza-little-${kind}`}
                onClick={() => onSmall(kind)}
                aria-label={`${copy[locale].open} · ${copy[locale][kind]}`}
                title={copy[locale][kind]}
              >
                <LittleArt kind={kind} />
              </button>
            ))}
          </div>
        </section>
        <section
          className="plaza-card plaza-relay plaza-relay-entry"
          aria-label={t.next}
        >
          <button
            className="relay-entry-open"
            onClick={() => onRelay()}
            aria-label={t.next}
          />
          <div className="plaza-card-heading">
            <h2>{t.next}</h2>
            <span className="plaza-round-arrow" aria-hidden="true">
              <Icon name="arrow" size={18} />
            </span>
          </div>
          <div className="relay-entry-scene">
            <RelayEntryArt />
          </div>
          <div className="relay-entry-actions">
            <button
              className={`relay-entry-status is-${entryState}`}
              onClick={() =>
                entryState === 'error' ? void refreshRef.current?.() : onRelay()
              }
              aria-label={`${t.next} · ${statusLabel}`}
            >
              <span className="relay-status-symbol" aria-hidden="true">
                {entryState === 'loading' ? (
                  <LoadingMark kind="story" />
                ) : (
                  <Icon
                    name={
                      entryState === 'invited'
                        ? 'letter'
                        : entryState === 'writing'
                          ? 'clock'
                          : entryState === 'guest'
                            ? 'pocket'
                            : entryState === 'error'
                              ? 'refresh'
                              : entryState === 'paused'
                                ? 'pause'
                                : 'spark'
                    }
                    size={13}
                  />
                )}
              </span>
              <span role="status" aria-live="polite">
                {statusLabel}
              </span>
            </button>
            <button
              className="relay-entry-start"
              disabled={relay?.settings.enabled === false}
              onClick={() => onRelay(true)}
            >
              <Icon name="plus" size={12} />
              {t.entryStart}
            </button>
          </div>
        </section>
      </div>
      <PageCompanions page="plaza" home={coreEngine} />
    </section>
  );
}
