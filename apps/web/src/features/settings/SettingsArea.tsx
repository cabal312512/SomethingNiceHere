import { useRef, useState } from 'react';
import type { Locale } from '@snh/contracts';
import { localePath } from '@snh/shared';
import { Icon } from '../../components/Icon';
import { languages } from '../../components/LanguageMenu';
import { changeGlassScene } from '../../lib/scene-transition';
import { CanvasEntry } from '../plaza/CanvasEntry';
import {
  useCompanionsPeaceful,
  setCompanionsPeaceful,
  usePageCompanionsBlocked,
  setPageCompanionsBlocked,
} from '../companions/page-companions/preferences';
import { useBackgroundMusic } from './BackgroundMusic';
import { ContactIcon, SettingsGear } from './SettingsArt';
import { Statements, type Statement } from './Statements';
import { settingsCopy } from './copy';
import './settings.css';
export function SettingsArea({
  locale,
  canvasTitle,
  onCanvas,
  onOverlayChange,
}: {
  locale: Locale;
  canvasTitle: string;
  onCanvas: () => void;
  onOverlayChange: (open: boolean) => void;
}) {
  const t = settingsCopy[locale],
    music = useBackgroundMusic();
  const [view, setView] = useState<'closed' | 'settings' | 'contact'>('closed');
  const [statement, setStatement] = useState<Statement | null>(null);
  const peaceful = useCompanionsPeaceful();
  const companionsBlocked = usePageCompanionsBlocked();
  const busy = useRef(false),
    panel = useRef<HTMLElement>(null),
    entrance = useRef<HTMLButtonElement>(null);
  async function change(next: typeof view) {
    if (busy.current) return;
    busy.current = true;
    try {
      await changeGlassScene(() => setView(next), 'cards');
      if (next !== 'closed' && matchMedia('(max-width: 600px)').matches)
        panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (next === 'closed') entrance.current?.focus({ preventScroll: true });
      else
        panel.current
          ?.querySelector<HTMLButtonElement>('button')
          ?.focus({ preventScroll: true });
    } finally {
      busy.current = false;
    }
  }
  function openStatement(next: Statement | null) {
    if (next) music.playInterlude();
    setStatement(next);
    onOverlayChange(next !== null);
  }
  return (
    <>
      {view === 'closed' ? (
        <>
          <button
            ref={entrance}
            type="button"
            className="plaza-card plaza-settings settings-entrance"
            aria-label={t.settings}
            aria-expanded={false}
            onClick={() => void change('settings')}
          >
            <SettingsGear />
          </button>
        </>
      ) : (
        <section
          ref={panel}
          className={`plaza-card plaza-preferences preferences-${view}`}
          aria-label={view === 'contact' ? t.contact : t.settings}
        >
          <div className="preferences-topline">
            <span>{view === 'contact' ? t.contact : t.settings}</span>
            <div className="preferences-heading-actions">
              {view === 'settings' && (
                <div className="preferences-language" aria-label={t.language}>
                  <Icon name="globe" size={13} />
                  {languages.map((language) => (
                    <a
                      href={localePath(language.value) + '?place=plaza'}
                      key={language.value}
                      lang={language.lang}
                      hrefLang={language.lang}
                      aria-label={language.label}
                      aria-current={
                        locale === language.value ? 'true' : undefined
                      }
                    >
                      {language.value === 'zh'
                        ? '中'
                        : language.value === 'ja'
                          ? '日'
                          : language.value === 'ko'
                            ? '한'
                            : 'EN'}
                    </a>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="preferences-close"
                aria-label={view === 'contact' ? t.back : t.close}
                onClick={() =>
                  void change(view === 'contact' ? 'settings' : 'closed')
                }
              >
                <Icon name={view === 'contact' ? 'back' : 'close'} size={14} />
              </button>
            </div>
          </div>
          {view === 'contact' ? (
            <div className="contact-card-content">
              <img
                className="author-avatar"
                src="/images/author-avatar.jpg?v=20261111"
                alt={t.author}
                width="76"
                height="76"
              />
              <div className="contact-details">
                <strong>cabal312512</strong>
                <div className="contact-links">
                  <a
                    href="https://x.com/cabal312512_"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="X · cabal312512_"
                  >
                    <ContactIcon name="x" />
                  </a>
                  <a
                    href="https://github.com/cabal312512"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub · cabal312512"
                  >
                    <ContactIcon name="github" />
                  </a>
                  <a
                    href="mailto:user31436@proton.me"
                    aria-label={`${t.email} · user31436@proton.me`}
                  >
                    <ContactIcon name="mail" />
                  </a>
                </div>
                <a className="contact-email" href="mailto:user31436@proton.me">
                  user31436@proton.me
                </a>
              </div>
            </div>
          ) : (
            <div className="preferences-content">
              <div className="preferences-audio">
                <button
                  type="button"
                  className={`music-toggle ${music.enabled ? 'is-on' : ''}`}
                  role="switch"
                  aria-checked={music.enabled}
                  aria-label={t.music}
                  title={
                    music.status === 'unavailable' ? undefined : t[music.status]
                  }
                  onClick={() =>
                    music.setPreferences({ enabled: !music.enabled })
                  }
                >
                  <span className="music-note" aria-hidden="true">
                    ♫
                  </span>
                  <i />
                </button>
                <div className="music-control">
                  <label htmlFor="background-music-volume">
                    {t.music}
                    <span>{Math.round(music.volume * 100)}%</span>
                  </label>
                  <input
                    id="background-music-volume"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={Math.round(music.volume * 100)}
                    aria-label={t.volume}
                    onChange={(event) =>
                      music.setPreferences({
                        volume: Number(event.currentTarget.value) / 100,
                      })
                    }
                  />
                  {music.status !== 'unavailable' && (
                    <small className="sr-only" role="status">
                      {t[music.status]}
                    </small>
                  )}
                </div>
              </div>
              <div className="preferences-behavior">
                <button
                  type="button"
                  className="preferences-companions"
                  role="switch"
                  aria-checked={companionsBlocked}
                  onClick={() => setPageCompanionsBlocked(!companionsBlocked)}
                >
                  <span>{t.blockCompanions}</span>
                  <i aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="preferences-companions"
                  role="switch"
                  aria-checked={peaceful}
                  onClick={() => setCompanionsPeaceful(!peaceful)}
                >
                  <span>
                    {t.peaceful}
                    <small>{t.peacefulHelp}</small>
                  </span>
                  <i aria-hidden="true" />
                </button>
              </div>
              <nav className="preferences-links" aria-label={t.settings}>
                <button type="button" onClick={() => void change('contact')}>
                  <Icon name="heart" size={14} />
                  <span>{t.contact}</span>
                </button>
                {(['credits', 'musicCredits', 'copyright'] as const).map(
                  (key) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => openStatement(key)}
                    >
                      <span aria-hidden="true" className="preference-symbol">
                        {key === 'credits'
                          ? '⌘'
                          : key === 'musicCredits'
                            ? '♪'
                            : '©'}
                      </span>
                      <span>{t[key]}</span>
                    </button>
                  ),
                )}
              </nav>
            </div>
          )}
        </section>
      )}
      <CanvasEntry title={canvasTitle} onOpen={onCanvas} />
      {statement && (
        <Statements
          locale={locale}
          section={statement}
          onClose={() => openStatement(null)}
        />
      )}
    </>
  );
}
