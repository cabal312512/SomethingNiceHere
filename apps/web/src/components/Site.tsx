import { StoryComingSoonNotice } from './StoryComingSoonNotice';
import { LoadingState } from './LoadingState';
import { useDesktopLayout } from '../lib/use-desktop-layout';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ComponentProps,
} from 'react';
import { changeGlassScene } from '../lib/scene-transition';
import { BackgroundMusicProvider } from '../features/settings/BackgroundMusic';
import { usePageCompanionsBlocked } from '../features/companions/page-companions/preferences';
import {
  warmPocket,
  takePocketSnapshot,
  type PocketSnapshot,
} from '../features/pocket/pocket-resource';
import { motion, MotionConfig, useMotionValue, useSpring } from 'motion/react';
import type { Kind, Locale } from '@snh/contracts';
import { localePath } from '@snh/shared';
import { copy, kinds } from '../lib/i18n';
import { LanguageMenu } from './LanguageMenu';
import { CornerMotif } from './CornerMotif';
import { Icon } from './Icon';
import { Dialog } from './Dialog';
import { ChunkBoundary } from './ChunkBoundary';
import { GlassSurface } from './GlassSurface';
import { BrandMark, PocketMark } from './SignatureMarks';
import { optionalExperience } from '../lib/optional-experience';
import { OptionalExperienceView } from './OptionalExperienceView';
import { FeaturePanel } from '../features/garden/FeaturePanel';
import { registerGardenTools } from '../lib/webmcp';
import { useSiteControls, SiteSettingsContext } from '../lib/site-controls';
import { FeatureCover, FeatureGate } from './FeatureGate';
import { MobileDesktopNotice } from './MobileDesktopNotice';
import Plaza from '../features/plaza/Plaza';
import { plazaCopy } from '../features/plaza/copy';
import type { RelayDraft } from '../features/plaza/Relay';
import type { CoreMemory } from '../features/plaza/world/core-world';
const loadRelay = () => import('../features/plaza/Relay');
const Relay = lazy(loadRelay);
import type { JournalDraft } from '../features/journal/Journal';
const loadJournal = () => import('../features/journal/Journal');
const Journal = lazy(loadJournal);
const loadCanvas = () => import('../features/canvas/CollaborativeCanvas');
const CollaborativeCanvas = lazy(loadCanvas);
const Composer = lazy(() => import('../features/compose/Composer'));
const loadPocket = () => import('../features/pocket/Pocket');
const Pocket = lazy(loadPocket);
const loadWorkshop = () => import('../features/game/Workshop');
const Workshop = lazy(loadWorkshop);
const PageCompanions = lazy(
  () => import('../features/companions/page-companions/PageCompanions'),
);
const icons = {
  borrow: 'sun',
  found: 'leaf',
  patch: 'patch',
  letter: 'letter',
} as const;
type ReturnView = {
  search: string;
  hash: string;
  state: unknown;
};
type Place =
  | 'plaza'
  | 'garden'
  | 'relay'
  | 'journal'
  | 'canvas'
  | 'play'
  | 'pocket'
  | 'experience';
export default function Site({ locale }: { locale: Locale }) {
  useDesktopLayout();
  const t = copy[locale];
  const settings = useSiteControls();
  const pageCompanionsBlocked = usePageCompanionsBlocked();
  const [entered, setEntered] = useState(false);
  const [place, setPlace] = useState<Place>('plaza');
  const coreMemory = useRef<CoreMemory>({ generation: 0 });
  const currentPlace = useRef<Place>('plaza');
  const [relayStarting, setRelayStarting] = useState(false);
  const [journalDraft, setJournalDraft] = useState<JournalDraft | null>(null);
  const [relayDraft, setRelayDraft] = useState<RelayDraft>({
    ownerId: null,
    title: '',
    body: '',
    turns: {},
  });
  const playReturn = useRef<ReturnView>({
    search: '?place=plaza',
    hash: '',
    state: null,
  });
  const experienceReturn = useRef<ReturnView>({
    search: '?place=plaza',
    hash: '',
    state: null,
  });
  // Keep mutation IDs across temporary visits to the account screen.
  const relayRequests = useRef(new Map<string, string>());
  const [playing, setPlaying] = useState(false);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [changingRoom, setChangingRoom] = useState(false);
  const pocketReturn = useRef<ReturnView>({
    search: '?place=plaza',
    hash: '',
    state: null,
  });
  const sceneLock = useRef(false);
  const [pocketData, setPocketData] = useState<PocketSnapshot>();
  const [PocketView, setPocketView] = useState<
    ComponentType<ComponentProps<typeof Pocket>>
  >(() => Pocket);
  const [WorkshopView, setWorkshopView] = useState<
    ComponentType<ComponentProps<typeof Workshop>>
  >(() => Workshop);
  const [active, setActive] = useState<Kind | null>(null);
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState<'about' | 'compose' | null>(null);
  const [composeKind, setComposeKind] = useState<Kind>('borrow');
  const [notice, setNotice] = useState('');
  const [storyNotice, setStoryNotice] = useState(0);
  const gardenRef = useRef<HTMLHeadingElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const skyX = useSpring(pointerX, { stiffness: 22, damping: 18 });
  const skyY = useSpring(pointerY, { stiffness: 22, damping: 18 });
  useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(location.search);
      let requestedDestination = params.get('place');
      if (
        optionalExperience?.comingSoon &&
        requestedDestination === optionalExperience.id
      ) {
        requestedDestination = 'plaza';
        setStoryNotice(Date.now());
      }
      const destination =
        optionalExperience && requestedDestination === optionalExperience.id
          ? 'experience'
          : requestedDestination;
      if (
        destination === 'plaza' &&
        !['plaza', 'pocket', 'play'].includes(currentPlace.current)
      ) {
        coreMemory.current = {
          generation: coreMemory.current.generation + 1,
          selectedScene:
            coreMemory.current.snapshot?.scene ??
            coreMemory.current.selectedScene,
        };
      }
      setRelayStarting(destination === 'relay' && params.get('mode') === 'new');
      const resolvedPlace = [
        'plaza',
        'garden',
        'relay',
        'journal',
        'canvas',
        'play',
        'pocket',
        ...(optionalExperience ? ['experience'] : []),
      ].includes(destination ?? '')
        ? (destination as Place)
        : 'plaza';
      currentPlace.current = resolvedPlace;
      setPlace(resolvedPlace);
      setEntered(Boolean(requestedDestination));
      setPlaying(params.get('place') === 'play');
      setPocketOpen(params.get('place') === 'pocket');
      if (params.get('place') === 'pocket') {
        setPocketData(undefined);
        const saved = history.state?.pocketReturn as ReturnView | undefined;
        if (
          saved &&
          typeof saved.search === 'string' &&
          typeof saved.hash === 'string'
        )
          pocketReturn.current = saved;
      }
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
  useEffect(() => {
    const preload = () => {
      void loadPocket().catch(() => {});
      void loadWorkshop().catch(() => {});
    };
    const timer = window.setTimeout(preload, 1000);
    return () => window.clearTimeout(timer);
  }, []);
  async function changeScene(update: () => void) {
    if (sceneLock.current) return;
    sceneLock.current = true;
    setChangingRoom(true);
    try {
      await changeGlassScene(update);
    } finally {
      sceneLock.current = false;
      setChangingRoom(false);
    }
  }
  function warmPocketRoom() {
    if (pocketOpen || changingRoom || sceneLock.current) return;
    void loadPocket().catch(() => {});
    void warmPocket().catch(() => {});
  }
  function applyNavigate(
    enter: boolean,
    corner: Kind | null = null,
    play = false,
    pocket = false,
    target: Place = 'garden',
  ) {
    if (
      enter &&
      !pocket &&
      !play &&
      target === 'plaza' &&
      !['pocket', 'play'].includes(currentPlace.current)
    ) {
      coreMemory.current = {
        generation: coreMemory.current.generation + 1,
        selectedScene:
          coreMemory.current.snapshot?.scene ??
          coreMemory.current.selectedScene,
      };
    }
    currentPlace.current = pocket ? 'pocket' : play ? 'play' : target;
    setEntered(enter);
    setPlaying(play);
    setPocketOpen(pocket);
    setPlace(pocket ? 'pocket' : play ? 'play' : target);
    setActive(corner);
    setRelayStarting(false);
    const url = new URL(location.href);
    url.search = '';
    if (enter)
      url.searchParams.set(
        'place',
        pocket
          ? 'pocket'
          : play
            ? 'play'
            : target === 'experience' && optionalExperience
              ? optionalExperience.id
              : target,
      );
    if (corner) url.searchParams.set('corner', corner);
    history.pushState(null, '', url);
    if (enter)
      requestAnimationFrame(() =>
        gardenRef.current?.focus({ preventScroll: true }),
      );
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function navigate(
    enter: boolean,
    corner: Kind | null = null,
    play = false,
    pocket = false,
    target: Place = 'garden',
  ) {
    if (sceneLock.current || changingRoom) return;
    const changesScene =
      enter !== entered ||
      play !== playing ||
      pocket !== pocketOpen ||
      (pocket ? 'pocket' : play ? 'play' : target) !== place;
    if (changesScene) {
      void (async () => {
        setChangingRoom(true);
        const workshop = play ? await loadWorkshop() : null;
        await changeScene(() => {
          if (workshop) setWorkshopView(() => workshop.default);
          applyNavigate(enter, corner, play, pocket, target);
        });
      })().catch(() => {
        setChangingRoom(false);
        setNotice(t.error);
      });
    } else applyNavigate(enter, corner, play, pocket, target);
  }
  function openPlace(target: Place, corner: Kind | null = null) {
    navigate(true, corner, false, false, target);
  }
  function openRelay(start = false) {
    if (sceneLock.current || changingRoom) return;
    void loadRelay()
      .then(() =>
        changeScene(() => {
          applyNavigate(true, null, false, false, 'relay');
          if (start) {
            const url = new URL(location.href);
            url.searchParams.set('mode', 'new');
            history.replaceState(null, '', url);
            setRelayStarting(true);
          }
        }),
      )
      .catch(() => setNotice(t.error));
  }
  function openJournal() {
    if (sceneLock.current || changingRoom) return;
    void loadJournal()
      .then(() =>
        changeScene(() => applyNavigate(true, null, false, false, 'journal')),
      )
      .catch(() => setNotice(t.error));
  }
  function openCanvas() {
    if (sceneLock.current || changingRoom) return;
    void loadCanvas()
      .then(() =>
        changeScene(() => applyNavigate(true, null, false, false, 'canvas')),
      )
      .catch(() => setNotice(t.error));
  }
  function openSmall(kind?: Kind) {
    if (sceneLock.current || changingRoom) return;
    void changeScene(() => {
      applyNavigate(true, kind ?? null, false, false, 'garden');
      if (kind) {
        const url = new URL(location.href);
        url.searchParams.set('from', 'plaza');
        history.replaceState(null, '', url);
      }
    });
  }
  function closeCorner() {
    if (new URLSearchParams(location.search).get('from') === 'plaza')
      openPlace('plaza');
    else openPlace('garden');
  }
  function showGame() {
    if (playing) {
      restoreView(playReturn.current);
      return;
    }
    playReturn.current = {
      search: location.search,
      hash: location.hash,
      state: history.state,
    };
    navigate(true, null, true);
  }
  function showExperience() {
    if (!optionalExperience) return;
    if (optionalExperience.comingSoon) {
      setStoryNotice(Date.now());
      return;
    }
    if (place === 'experience') {
      void restoreView(experienceReturn.current);
      return;
    }
    experienceReturn.current = {
      search: location.search,
      hash: location.hash,
      state: history.state,
    };
    openPlace('experience');
  }
  function restoreView(previous: ReturnView) {
    return changeScene(() => {
      const url = new URL(location.href);
      url.search = previous.search;
      url.hash = previous.hash;
      history.pushState(previous.state, '', url);
      window.dispatchEvent(
        new PopStateEvent('popstate', { state: previous.state }),
      );
    });
  }
  async function showPocket(open: boolean) {
    if (sceneLock.current || changingRoom) return;
    setDialog(null);
    try {
      if (open) {
        const previous = {
          search: location.search,
          hash: location.hash,
          state: history.state,
        };
        setChangingRoom(true);
        const [module, data] = await Promise.all([
          loadPocket(),
          takePocketSnapshot().catch(() => undefined),
        ]);
        pocketReturn.current = previous;
        await changeScene(() => {
          setPocketView(() => module.default);
          setPocketData(data);
          applyNavigate(true, active, false, true);
          history.replaceState({ pocketReturn: previous }, '', location.href);
        });
      } else {
        const previous = pocketReturn.current;
        const workshop =
          new URLSearchParams(previous.search).get('place') === 'play'
            ? await loadWorkshop()
            : null;
        await changeScene(() => {
          if (workshop) setWorkshopView(() => workshop.default);
          const url = new URL(location.href);
          url.search = previous.search;
          url.hash = previous.hash;
          history.pushState(previous.state, '', url);
          window.dispatchEvent(
            new PopStateEvent('popstate', { state: previous.state }),
          );
        });
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLButtonElement>('.pocket-button')
            ?.focus({ preventScroll: true }),
        );
      }
    } catch {
      setChangingRoom(false);
      setNotice(t.error);
    }
  }
  useEffect(() => {
    if (!pocketOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      )
        showPocket(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [pocketOpen, changingRoom, active]);
  useEffect(() => registerGardenTools((corner) => navigate(true, corner)), []);
  function compose(kind: Kind) {
    if (!settings.modules[kind].enabled) {
      setNotice(t.moduleClosed);
      return;
    }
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
  const query = entered
    ? `?place=${place}${place === 'garden' && active ? `&corner=${active}` : ''}${place === 'garden' && typeof location !== 'undefined' && new URLSearchParams(location.search).get('from') === 'plaza' ? '&from=plaza' : ''}${place === 'relay' && relayStarting ? '&mode=new' : ''}`
    : '';
  return (
    <BackgroundMusicProvider>
      <SiteSettingsContext.Provider value={settings}>
        <MotionConfig
          transition={{ type: 'spring', stiffness: 110, damping: 25 }}
        >
          <div
            inert={!ready}
            data-ready={ready}
            className={`world ${entered ? 'in-garden' : 'at-entrance'} ${playing ? 'in-play' : ''} ${pocketOpen ? 'in-pocket' : ''} ${place === 'experience' ? (optionalExperience?.worldClass ?? '') : ''}`}
            onPointerMove={(event) => {
              if (entered || event.pointerType !== 'mouse') return;
              pointerX.set((event.clientX / window.innerWidth - 0.5) * -16);
              pointerY.set((event.clientY / window.innerHeight - 0.5) * -10);
            }}
            onPointerLeave={() => {
              pointerX.set(0);
              pointerY.set(0);
            }}
          >
            {storyNotice > 0 && (
              <StoryComingSoonNotice
                key={storyNotice}
                locale={locale}
                onClose={() => setStoryNotice(0)}
              />
            )}
            <MobileDesktopNotice locale={locale} />
            <div className="world-background" aria-hidden="true">
              <motion.img
                src="/images/open-sky.webp"
                alt=""
                width="1536"
                height="1024"
                fetchPriority="high"
                style={{ x: skyX, y: skyY }}
                animate={{ scale: entered ? 1.035 : 1 }}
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
                {optionalExperience && (
                  <button
                    className="icon-button header-tool experience-button"
                    aria-label={optionalExperience.label(locale)}
                    title={optionalExperience.label(locale)}
                    aria-pressed={place === 'experience'}
                    disabled={changingRoom}
                    onClick={showExperience}
                  >
                    <optionalExperience.Mark />
                  </button>
                )}
                <LanguageMenu
                  locale={locale}
                  label={t.language}
                  query={query}
                />
                <button
                  className="icon-button header-tool pocket-button"
                  aria-label={t.my}
                  title={t.my}
                  aria-pressed={pocketOpen}
                  disabled={changingRoom}
                  onPointerEnter={warmPocketRoom}
                  onFocus={warmPocketRoom}
                  onClick={() => void showPocket(!pocketOpen)}
                >
                  <PocketMark />
                </button>
              </div>
            </header>
            <main
              id="main-content"
              className="scene-stage"
              aria-busy={changingRoom}
            >
              {changingRoom && (
                <div className="scene-loading-hint">
                  <LoadingState inline label={t.loading} />
                </div>
              )}
              <>
                {pocketOpen ? (
                  <section key="pocket" className="garden pocket-stage">
                    <ChunkBoundary message={t.error} retry={t.retry}>
                      <Suspense
                        fallback={
                          <LoadingState kind="pocket" label={t.loading} />
                        }
                      >
                        <PocketView
                          locale={locale}
                          notify={setNotice}
                          onClose={() => void showPocket(false)}
                          initialData={pocketData}
                        />
                      </Suspense>
                    </ChunkBoundary>
                  </section>
                ) : playing ? (
                  <section key="play" className="garden game-stage">
                    <ChunkBoundary message={t.error} retry={t.retry}>
                      <Suspense
                        fallback={
                          <LoadingState kind="game" label={t.loading} />
                        }
                      >
                        <WorkshopView
                          locale={locale}
                          suspended={dialog !== null || changingRoom}
                          onClose={() => {
                            void restoreView(playReturn.current).then(() =>
                              document
                                .querySelector<HTMLButtonElement>(
                                  '.game-entry-arrow',
                                )
                                ?.focus({ preventScroll: true }),
                            );
                          }}
                        />
                      </Suspense>
                    </ChunkBoundary>
                  </section>
                ) : place === 'experience' && optionalExperience ? (
                  <section key="experience" className="garden experience-stage">
                    <ChunkBoundary message={t.error} retry={t.retry}>
                      <Suspense
                        fallback={<LoadingState kind="sky" label={t.loading} />}
                      >
                        <OptionalExperienceView
                          experience={optionalExperience}
                          locale={locale}
                          suspended={dialog !== null || changingRoom}
                          onClose={() =>
                            void restoreView(experienceReturn.current)
                          }
                        />
                      </Suspense>
                    </ChunkBoundary>
                  </section>
                ) : !entered ? (
                  <section key="entrance" className="entrance">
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
                        whileTap={{ scale: 0.96 }}
                        onClick={() => openPlace('plaza')}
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
                  </section>
                ) : place === 'plaza' ? (
                  <Plaza
                    locale={locale}
                    onSmall={openSmall}
                    onRelay={openRelay}
                    onJournal={openJournal}
                    onCanvas={openCanvas}
                    onGame={showGame}
                    coreMemory={coreMemory}
                    suspended={dialog !== null || changingRoom}
                  />
                ) : place === 'canvas' ? (
                  <ChunkBoundary message={t.error} retry={t.retry}>
                    <Suspense
                      fallback={
                        <section className="garden">
                          <LoadingState kind="canvas" label={t.loading} />
                        </section>
                      }
                    >
                      <CollaborativeCanvas
                        locale={locale}
                        onClose={() => openPlace('plaza')}
                      />
                    </Suspense>
                  </ChunkBoundary>
                ) : place === 'journal' ? (
                  <ChunkBoundary message={t.error} retry={t.retry}>
                    <Suspense
                      fallback={
                        <section className="garden">
                          <LoadingState kind="journal" label={t.loading} />
                        </section>
                      }
                    >
                      <Journal
                        locale={locale}
                        onClose={() => openPlace('plaza')}
                        onLogin={() => void showPocket(true)}
                        draft={journalDraft}
                        setDraft={setJournalDraft}
                      />
                    </Suspense>
                  </ChunkBoundary>
                ) : place === 'relay' ? (
                  <ChunkBoundary message={t.error} retry={t.retry}>
                    <Suspense
                      fallback={
                        <section className="garden">
                          <LoadingState kind="story" label={t.loading} />
                        </section>
                      }
                    >
                      <Relay
                        locale={locale}
                        onClose={() => openPlace('plaza')}
                        onLogin={() => void showPocket(true)}
                        draft={relayDraft}
                        setDraft={setRelayDraft}
                        requestIds={relayRequests.current}
                        onModeChange={setRelayStarting}
                      />
                    </Suspense>
                  </ChunkBoundary>
                ) : (
                  <section key="garden" className="garden small-stage">
                    <h1 className="sr-only" tabIndex={-1} ref={gardenRef}>
                      {t.greeting}
                    </h1>
                    <div className={`garden-grid ${active ? 'has-focus' : ''}`}>
                      {kinds.map((kind, i) => (
                        <GlassSurface
                          key={kind}
                          index={i}
                          label={t[kind]}
                          focused={active === kind}
                          resting={!!active && active !== kind}
                          className={`corner corner-${kind} ${active === kind ? 'is-active' : ''} ${active && active !== kind ? 'is-resting' : ''} ${active === kind && !settings.modules[kind].enabled ? 'feature-disabled' : ''}`}
                        >
                          {!active && kind === kinds[0] && (
                            <button
                              className="small-return"
                              onClick={() => openPlace('plaza')}
                            >
                              <Icon name="back" size={14} />
                              {plazaCopy[locale].back}
                            </button>
                          )}
                          {active === kind ? (
                            <motion.div
                              className="active-room"
                              inert={
                                !settings.modules[kind].enabled || undefined
                              }
                              initial={false}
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
                                  onClick={closeCorner}
                                  aria-label={plazaCopy[locale].back}
                                >
                                  <Icon name="close" />
                                </button>
                              </div>
                              <FeaturePanel
                                key={kind}
                                kind={kind}
                                locale={locale}
                                disabled={!settings.modules[kind].enabled}
                                onCompose={() => compose(kind)}
                                notify={setNotice}
                                readOnly={settings.readOnly}
                                canSubmit={
                                  settings.modules[kind].enabled &&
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
                              <CornerMotif kind={kind} />
                              <div className="corner-label">
                                <span className="corner-caption">
                                  <h2>{t[kind]}</h2>
                                </span>
                                <span
                                  className="circle-arrow"
                                  aria-hidden="true"
                                >
                                  <Icon name="arrow" size={21} />
                                </span>
                              </div>
                            </button>
                          )}
                          {active === kind &&
                            !settings.modules[kind].enabled && (
                              <>
                                <FeatureCover locale={locale} />
                                <button
                                  className="feature-escape"
                                  onClick={closeCorner}
                                >
                                  <Icon name="back" size={14} />
                                  {plazaCopy[locale].back}
                                </button>
                              </>
                            )}
                        </GlassSurface>
                      ))}
                    </div>
                  </section>
                )}
              </>
            </main>
          </div>
          {!pageCompanionsBlocked &&
            !playing &&
            place !== 'play' &&
            !changingRoom &&
            place !== 'experience' &&
            (pocketOpen || (entered && place !== 'plaza')) && (
              <Suspense fallback={null}>
                <PageCompanions
                  key={pocketOpen ? 'pocket' : place}
                  page={
                    pocketOpen ? 'pocket' : place === 'plaza' ? 'garden' : place
                  }
                />
              </Suspense>
            )}
          {dialog && (
            <Dialog
              title={dialog === 'compose' ? t[composeKind] : t.aboutTitle}
              closeLabel={t.close}
              onClose={() => setDialog(null)}
              className={
                dialog === 'compose'
                  ? `dialog-compose dialog-compose-${composeKind}`
                  : ''
              }
            >
              <ChunkBoundary key={dialog} message={t.error} retry={t.retry}>
                <Suspense
                  fallback={<LoadingState kind="sky" label={t.loading} />}
                >
                  {dialog === 'compose' ? (
                    <FeatureGate
                      locale={locale}
                      disabled={!settings.modules[composeKind].enabled}
                    >
                      <Composer
                        key={composeKind}
                        locale={locale}
                        initialKind={composeKind}
                        onClose={() => setDialog(null)}
                        settings={settings}
                      />
                    </FeatureGate>
                  ) : (
                    <div className="about-content">
                      <p>{t.aboutBody}</p>
                      <h3>{t.privacy}</h3>
                      <p>{t.privacyBody}</p>
                      <p>{t.retention}</p>
                      <button
                        className="button secondary"
                        onClick={() => showPocket(true)}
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
      </SiteSettingsContext.Provider>
    </BackgroundMusicProvider>
  );
}
