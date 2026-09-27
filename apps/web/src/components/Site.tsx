import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import type { Kind, Locale } from '@snh/contracts';
import { localePath } from '@snh/shared';
import { copy, kinds } from '../lib/i18n';
import { GlassChoice } from './GlassChoice';
import { Icon } from './Icon';
import { Dialog } from './Dialog';
import { ChunkBoundary } from './ChunkBoundary';
import { GlassSurface } from './GlassSurface';
import { BrandMark, PlayMark } from './SignatureMarks';
import { FeaturePanel } from '../features/garden/FeaturePanel';
import { registerGardenTools } from '../lib/webmcp';
import { useSiteControls } from '../lib/site-controls';
const Composer = lazy(() => import('../features/compose/Composer'));
const Pocket = lazy(() => import('../features/pocket/Pocket'));
const Workshop = lazy(() => import('../features/game/Workshop'));
const icons = {
  borrow: 'sun',
  found: 'leaf',
  patch: 'patch',
  letter: 'letter',
} as const;
function Motif({ kind }: { kind: Kind }) {
  if (kind === 'borrow')
    return (
      <div className="clock-motif" aria-hidden="true">
        <div className="clock-rim" />
        <div className="clock-face">
          <span>10</span>
          <small>min</small>
        </div>
        <span className="clock-glint" />
      </div>
    );
  if (kind === 'found')
    return (
      <div className="discovery-motif" aria-hidden="true">
        <span className="lens lens-back" />
        <span className="lens lens-front">
          <Icon name="leaf" size={52} />
        </span>
        <span className="glass-spark">
          <Icon name="spark" size={22} />
        </span>
      </div>
    );
  if (kind === 'patch')
    return (
      <div className="patch-motif" aria-hidden="true">
        <span className="patch-layer" />
        <span className="patch-front">
          <Icon name="plus" size={54} />
        </span>
      </div>
    );
  return (
    <div className="mail-motif" aria-hidden="true">
      <span className="mail-back" />
      <span className="mail-front">
        <Icon name="letter" size={69} />
      </span>
      <span className="mail-spark">
        <Icon name="spark" size={21} />
      </span>
    </div>
  );
}
export default function Site({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const settings = useSiteControls();
  const reduced = useReducedMotion();
  const [entered, setEntered] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState<Kind | null>(null);
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState<'about' | 'compose' | 'pocket' | null>(
    null,
  );
  const [composeKind, setComposeKind] = useState<Kind>('borrow');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (active && !settings.modules[active].enabled) {
      setActive(null);
      const url = new URL(location.href);
      url.searchParams.delete('corner');
      history.replaceState(null, '', url);
      setNotice(t.moduleClosed);
    }
  }, [active, settings, t.moduleClosed]);
  const gardenRef = useRef<HTMLHeadingElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const skyX = useSpring(pointerX, { stiffness: 22, damping: 18 });
  const skyY = useSpring(pointerY, { stiffness: 22, damping: 18 });
  useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(location.search);
      setEntered(['garden', 'play'].includes(params.get('place') ?? ''));
      setPlaying(params.get('place') === 'play');
      const next = params.get('corner');
      setActive(kinds.includes(next as Kind) ? (next as Kind) : null);
    };
    sync();
    setReady(true);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 6500);
    return () => clearTimeout(timer);
  }, [notice]);
  function navigate(enter: boolean, corner: Kind | null = null, play = false) {
    setEntered(enter);
    setPlaying(play);
    setActive(corner);
    const url = new URL(location.href);
    url.search = '';
    if (enter) url.searchParams.set('place', play ? 'play' : 'garden');
    if (corner) url.searchParams.set('corner', corner);
    history.pushState(null, '', url);
    if (enter)
      requestAnimationFrame(() =>
        gardenRef.current?.focus({ preventScroll: true }),
      );
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  useEffect(() => registerGardenTools((corner) => navigate(true, corner)), []);
  function compose(kind: Kind) {
    if (
      settings.readOnly ||
      !settings.submissions ||
      !settings.modules[kind].submissions
    ) {
      setNotice(t.submissionsPaused);
      return;
    }
    setComposeKind(kind);
    setDialog('compose');
  }
  const query = playing
    ? '?place=play'
    : entered
      ? `?place=garden${active ? `&corner=${active}` : ''}`
      : '';
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: 'spring', stiffness: 110, damping: 25 }}
    >
      <div
        inert={!ready}
        data-ready={ready}
        className={`world ${entered ? 'in-garden' : 'at-entrance'} ${playing ? 'in-play' : ''}`}
        onPointerMove={(event) => {
          if (reduced || entered || event.pointerType !== 'mouse') return;
          pointerX.set((event.clientX / window.innerWidth - 0.5) * -16);
          pointerY.set((event.clientY / window.innerHeight - 0.5) * -10);
        }}
        onPointerLeave={() => {
          pointerX.set(0);
          pointerY.set(0);
        }}
      >
        <div className="world-background" aria-hidden="true">
          <motion.img
            src="/images/open-sky.webp"
            alt=""
            width="1536"
            height="1024"
            fetchPriority="high"
            style={{ x: skyX, y: skyY }}
            animate={{ scale: entered && !reduced ? 1.035 : 1 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="atmosphere" />
        </div>
        <header className="site-header">
          <a
            className="brand"
            href={localePath(locale)}
            onClick={(event) => {
              event.preventDefault();
              navigate(false);
            }}
            aria-label={`${t.home} · Something Nice Here`}
          >
            <span className="brand-mark">
              <BrandMark />
            </span>
            <span>
              Something
              <br />
              <strong>Nice Here.</strong>
            </span>
          </a>
          <div className="header-end">
            <div className="language-switch">
              <GlassChoice
                compact
                locale={locale}
                label={t.language}
                value={locale}
                options={[
                  { value: 'zh', label: '中文' },
                  { value: 'en', label: 'English' },
                  { value: 'ja', label: '日本語' },
                  { value: 'ko', label: '한국어' },
                ]}
                onChange={(lang) => {
                  location.href = localePath(lang as Locale) + query;
                }}
              />
            </div>
            <button
              className="icon-button game-button"
              aria-label={t.game}
              title={t.game}
              aria-pressed={playing}
              onClick={() => navigate(true, null, !playing)}
            >
              <PlayMark />
            </button>
            <button
              className="icon-button pocket-button"
              aria-label={t.my}
              title={t.my}
              onClick={() => setDialog('pocket')}
            >
              <Icon name="pocket" size={21} />
            </button>
          </div>
        </header>
        <main id="main-content">
          <AnimatePresence mode="wait" initial={false}>
            {playing ? (
              <motion.section
                key="play"
                className="play-room"
                initial={{ opacity: 0, y: reduced ? 0 : 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ChunkBoundary message={t.error} retry={t.retry}>
                  <Suspense
                    fallback={
                      <p className="loading" role="status">
                        {t.loading}
                      </p>
                    }
                  >
                    <Workshop
                      locale={locale}
                      suspended={dialog !== null}
                      onClose={() => {
                        navigate(true);
                        requestAnimationFrame(() =>
                          document
                            .querySelector<HTMLButtonElement>('.game-button')
                            ?.focus({ preventScroll: true }),
                        );
                      }}
                    />
                  </Suspense>
                </ChunkBoundary>
              </motion.section>
            ) : !entered ? (
              <motion.section
                key="entrance"
                className="entrance"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: reduced ? 0 : -35,
                  filter: reduced ? 'none' : 'blur(8px)',
                }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="portal-light" aria-hidden="true" />
                <div className="entrance-copy">
                  <h1>
                    <span className="title-line">
                      <span>Something</span>
                    </span>
                    <span className="title-line">
                      <span>
                        Nice Here<span className="title-point">.</span>
                      </span>
                    </span>
                    <span className="sr-only">{t.coverTitle}</span>
                  </h1>
                  <motion.button
                    className="enter-button"
                    aria-label={t.enter}
                    whileTap={reduced ? {} : { scale: 0.96 }}
                    onClick={() => navigate(true)}
                  >
                    <span className="portal-orbit" aria-hidden="true" />
                    <span className="portal-shell" aria-hidden="true">
                      <span className="portal-lens" />
                      <svg viewBox="0 0 40 40" fill="none">
                        <path
                          d="M11 20h17m-7-7 7 7-7 7"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </motion.button>
                </div>
              </motion.section>
            ) : (
              <motion.section
                key="garden"
                className="garden"
                initial={{
                  opacity: 0,
                  scale: reduced ? 1 : 0.94,
                  y: reduced ? 0 : 30,
                }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1 className="sr-only" tabIndex={-1} ref={gardenRef}>
                  {t.greeting}
                </h1>
                <div className={`garden-grid ${active ? 'has-focus' : ''}`}>
                  {kinds
                    .filter((kind) => settings.modules[kind].enabled)
                    .map((kind, i) => (
                      <GlassSurface
                        key={kind}
                        index={i}
                        label={t[kind]}
                        focused={active === kind}
                        resting={!!active && active !== kind}
                        className={`corner corner-${kind} ${active === kind ? 'is-active' : ''} ${active && active !== kind ? 'is-resting' : ''}`}
                      >
                        {active === kind ? (
                          <motion.div
                            className="active-room"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{
                              opacity: {
                                duration: 0.24,
                                delay: 0.04,
                              },
                            }}
                          >
                            <div className="active-heading">
                              <span className="active-icon">
                                <Icon name={icons[kind]} size={24} />
                              </span>
                              <h2>{t[kind]}</h2>
                              <button
                                className="icon-button"
                                onClick={() => navigate(true)}
                                aria-label={t.overview}
                              >
                                <Icon name="close" />
                              </button>
                            </div>
                            <FeaturePanel
                              key={kind}
                              kind={kind}
                              locale={locale}
                              onCompose={() => compose(kind)}
                              notify={setNotice}
                              readOnly={settings.readOnly}
                              canSubmit={
                                !settings.readOnly &&
                                settings.submissions &&
                                settings.modules[kind].submissions
                              }
                            />
                          </motion.div>
                        ) : (
                          <button
                            className="corner-open"
                            onClick={() => navigate(true, kind)}
                            aria-label={`${t.open} · ${t[kind]}`}
                          >
                            <Motif kind={kind} />
                            <div className="corner-label">
                              <h2>{t[kind]}</h2>
                              <span className="circle-arrow">
                                <Icon name="arrow" size={21} />
                              </span>
                            </div>
                          </button>
                        )}
                      </GlassSurface>
                    ))}
                </div>
                {!kinds.some((kind) => settings.modules[kind].enabled) && (
                  <p className="garden-paused" role="status">
                    {t.moduleClosed}
                  </p>
                )}
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>
      {dialog && (
        <Dialog
          title={
            dialog === 'compose'
              ? t.composeTitle
              : dialog === 'pocket'
                ? t.myTitle
                : t.aboutTitle
          }
          closeLabel={t.close}
          onClose={() => setDialog(null)}
          wide={dialog === 'compose'}
        >
          <ChunkBoundary key={dialog} message={t.error} retry={t.retry}>
            <Suspense
              fallback={
                <p className="loading" role="status">
                  {t.loading}
                </p>
              }
            >
              {dialog === 'compose' ? (
                <Composer
                  locale={locale}
                  initialKind={composeKind}
                  onClose={() => setDialog(null)}
                  settings={settings}
                />
              ) : dialog === 'pocket' ? (
                <Pocket locale={locale} notify={setNotice} />
              ) : (
                <div className="about-content">
                  <p>{t.aboutBody}</p>
                  <h3>{t.privacy}</h3>
                  <p>{t.privacyBody}</p>
                  <p>{t.retention}</p>
                  <button
                    className="button secondary"
                    onClick={() => setDialog('pocket')}
                  >
                    {t.my}
                    <Icon name="pocket" size={18} />
                  </button>
                </div>
              )}
            </Suspense>
          </ChunkBoundary>
        </Dialog>
      )}
      <div
        className={`toast ${notice ? 'visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        {notice && (
          <>
            <Icon name="check" size={18} />
            {notice}
          </>
        )}
      </div>
    </MotionConfig>
  );
}
