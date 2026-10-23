import { materialStyles } from './core/material-style.js';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Locale } from '@snh/contracts';
import { Icon } from '../../components/Icon';
import {
  Game,
  type Material,
  type Preset,
  type Shape,
  type Tool,
} from './core/game.js';
import { gameCopy } from './copy';
import { WorkshopIcon } from './WorkshopIcon';
import { SceneArt, MaterialArt, SpecialArt } from './WorkshopArt';
import { WorkshopActors, type WorkshopActorView } from './WorkshopActors';
import PageCompanions, {
  type WorkshopPageConfig,
} from '../companions/page-companions/PageCompanions';
import type { PageCompanionWorld } from '../companions/page-companions/world';
import type { CompanionKind } from '@snh/contracts/companions';
import { useGravity } from './use-gravity';
import './workshop.css';
import './workshop-phone.css';
const tools: Tool[] = [
  'hand',
  'knife',
  'hammer',
  'bomb',
  'laser',
  'vortex',
  'megabomb',
  'storm',
  'crusher',
  'press',
];
const specials = [
  'rain',
  'planet',
  'flower',
  'ufo',
  'rocket',
  'mushroom',
  'snowglobe',
  'bloom',
  'jellyfish',
] as const;
const tones = [
  '#70cbb8',
  '#7dbdd7',
  '#d9ba80',
  '#b5a1dd',
  '#dfa8c2',
  '#a69bd6',
  '#e7b497',
  '#7bc9ce',
  '#91bba3',
  '#83bcd2',
];
export default function Workshop({
  locale,
  onClose,
  suspended,
}: {
  locale: Locale;
  onClose: () => void;
  suspended: boolean;
}) {
  const t = gameCopy[locale],
    canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Game | null>(null),
    [tool, setTool] = useState<Tool>('hand'),
    [preset, setPreset] = useState<Preset>('welcome'),
    [sound, setSound] = useState(false),
    [paused, setPaused] = useState(false),
    [slow, setSlow] = useState(false),
    [automatic, setAutomatic] = useState(false),
    [blooming, setBlooming] = useState(false),
    [tab, setTab] = useState<'spawn' | 'surprises' | 'gravity'>('spawn'),
    [mobilePanel, setMobilePanel] = useState<'scenes' | 'tools' | 'create'>(
      'scenes',
    ),
    [material, setMaterial] = useState<Material>('jelly'),
    [shape, setShape] = useState<Shape>('circle'),
    [size, setSize] = useState(64),
    [count, setCount] = useState(3),
    [actors, setActors] = useState<WorkshopActorView[]>([]);
  const outside = useRef<PageCompanionWorld | null>(null);
  const [companionConfig, setCompanionConfig] = useState<WorkshopPageConfig>();
  const [arriving, setArriving] = useState<ReadonlySet<CompanionKind>>(
    new Set(),
  );
  const arrivalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gravity = useGravity(engine, suspended || paused),
    tilt = gravity.status === 'active' || gravity.status === 'waiting',
    strength = Math.hypot(gravity.vector.x, gravity.vector.y) * 2,
    angle = Math.round(
      ((Math.atan2(gravity.vector.x, -gravity.vector.y) * 180) / Math.PI +
        360) %
        360,
    ),
    sensorNotice =
      gravity.status === 'unavailable'
        ? t.tiltUnavailable
        : gravity.status === 'denied'
          ? t.tiltDenied
          : '';
  useLayoutEffect(() => {
    if (!canvas.current) return;
    const game = new Game(canvas.current, {
      lowPower: matchMedia('(pointer: coarse)').matches,
      locale,
      onActors: setActors,
    });
    engine.current = game;
    setCompanionConfig({ preset: 'welcome', roster: game.companionRoster });
    game.onChange = () => {
      setTool(game.tool);
      setAutomatic(game.autoSpawn);
      setSlow(game.slow);
      setBlooming(game.bloomShowActive);
    };
    game.renderOnce();
    return () => {
      if (arrivalTimer.current) clearTimeout(arrivalTimer.current);
      engine.current = null;
      game.dispose();
    };
  }, []);
  useEffect(() => {
    engine.current?.setLocale(locale);
  }, [locale]);
  useLayoutEffect(() => {
    if (suspended) engine.current?.pause('overlay');
    else engine.current?.resume('overlay');
  }, [suspended]);
  useEffect(() => {
    if (paused) engine.current?.pause('user');
    else engine.current?.resume('user');
  }, [paused]);
  useLayoutEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        suspended ||
        document.querySelector('dialog[open]')
      )
        return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose, suspended]);
  const focusCanvas = () => canvas.current?.focus({ preventScroll: true });
  const chooseScene = (next: Preset) => {
    const game = engine.current;
    if (!game) return;
    const origins = new Map(game.getActorPositions().map((p) => [p.kind, p]));
    for (const actor of outside.current?.actors ?? [])
      if (actor.visible) {
        origins.set(actor.kind, {
          kind: actor.kind,
          x: actor.body.x,
          y: actor.body.y,
        });
        game.companionRoster.remember(
          actor.kind,
          actor.expression,
          actor.instance?.tone,
        );
      }
    setPreset(next);
    gravity.change({ x: 0, y: next === 'space' || next === 'orbit' ? 0 : 0.5 });
    game.loadPreset(next);
    const destinations = new Map(
      game.getActorPositions().map((p) => [p.kind, p]),
    );
    const handoffs = game.companionRoster.handoffs;
    setArriving(
      new Set(handoffs.filter((h) => h.to === 'inside').map((h) => h.kind)),
    );
    if (arrivalTimer.current) clearTimeout(arrivalTimer.current);
    arrivalTimer.current = setTimeout(() => setArriving(new Set()), 500);
    setCompanionConfig({
      preset: next,
      roster: game.companionRoster,
      locateInside: (kind) =>
        game.getActorPositions().find((p) => p.kind === kind),
      transfers: handoffs.flatMap((h) => {
        const from = origins.get(h.kind);
        return from
          ? [
              {
                kind: h.kind,
                from,
                to: h.to === 'inside' ? destinations.get(h.kind) : undefined,
              },
            ]
          : [];
      }),
    });
    focusCanvas();
  };
  const stick = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    gravity.change({
      x: (event.clientX - rect.x - rect.width / 2) / (rect.width * 0.34),
      y: (event.clientY - rect.y - rect.height / 2) / (rect.height * 0.34),
    });
  };
  return (
    <section className="workshop" aria-label={t.surface}>
      <div className="workshop-stage-card">
        <div className="workshop-stage">
          <canvas
            ref={canvas}
            tabIndex={0}
            role="application"
            aria-label={t.surface}
            aria-description={t.keyboard}
          />
          <WorkshopActors actors={actors} engine={engine} arriving={arriving} />
          {paused && (
            <button
              className="workshop-resume"
              aria-label={t.resume}
              onClick={() => setPaused(false)}
            >
              <Icon name="play" size={24} />
            </button>
          )}
        </div>
        <div className="workshop-stage-corners" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      {companionConfig && (
        <PageCompanions
          page="play"
          workshop={companionConfig}
          worldRef={outside}
        />
      )}
      <aside className="workshop-sidebar" data-panel={mobilePanel}>
        <nav className="workshop-panel-tabs" aria-label={t.title}>
          {(['scenes', 'tools', 'create'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={mobilePanel === id}
              onClick={() => setMobilePanel(id)}
            >
              <WorkshopIcon
                name={
                  id === 'tools'
                    ? tool
                    : id === 'create'
                      ? 'automatic'
                      : 'surprises'
                }
                size={17}
              />
              {id === 'scenes' ? t.scene : id === 'tools' ? t.tools : t.add}
            </button>
          ))}
          <button
            type="button"
            className="workshop-mobile-back"
            aria-label={t.close}
            onClick={onClose}
          >
            <Icon name="back" size={16} />
          </button>
        </nav>
        <section className="workshop-card workshop-scenes" aria-label={t.scene}>
          <header className="workshop-titlebar">
            <span className="workshop-title-mark">
              <WorkshopIcon name="surprises" size={20} />
            </span>
            <h1>{t.title}</h1>
            <button
              className="workshop-back"
              aria-label={t.close}
              onClick={onClose}
            >
              <Icon name="back" size={13} />
              {t.close}
            </button>
          </header>
          <div
            className="workshop-scene-grid"
            role="group"
            aria-label={t.scene}
          >
            {Object.entries(t.presets).map(([id, label]) => (
              <button
                key={id}
                aria-label={label}
                aria-pressed={preset === id}
                title={label}
                onClick={() => chooseScene(id as Preset)}
              >
                <SceneArt name={id} />
                <span>{label}</span>
                <i />
              </button>
            ))}
          </div>
          <div className="workshop-playback">
            <button
              className="workshop-action"
              title={t.reset}
              aria-label={t.reset}
              onClick={() => chooseScene(preset)}
            >
              <Icon name="refresh" size={16} />
            </button>
            <button
              className="workshop-action"
              title={t.clear}
              aria-label={t.clear}
              onClick={() => engine.current?.clear()}
            >
              <WorkshopIcon name="clear" size={17} />
            </button>
            <span />
            <button
              className="workshop-action"
              title={t.sound}
              aria-label={t.sound}
              aria-pressed={sound}
              onClick={() => {
                const next = !sound;
                setSound(next);
                engine.current?.audio.setEnabled(next);
                if (next) engine.current?.audio.init();
              }}
            >
              <WorkshopIcon name={sound ? 'sound' : 'mute'} size={16} />
            </button>
            <button
              className="workshop-action"
              title={t.slow}
              aria-label={t.slow}
              aria-pressed={slow}
              onClick={() => engine.current?.setSlow(!slow)}
            >
              <WorkshopIcon name="slow" size={16} />
            </button>
            <button
              className="workshop-action"
              title={paused ? t.resume : t.pause}
              aria-label={paused ? t.resume : t.pause}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              <Icon name={paused ? 'play' : 'pause'} size={16} />
            </button>
          </div>
        </section>
        <section
          className="workshop-card workshop-tools-card"
          aria-label={t.tools}
        >
          <header className="workshop-card-heading">
            <h2>{t.tools}</h2>
            <span className="workshop-current-tool">
              <WorkshopIcon name={tool} size={13} />
              {t.toolNames[tool]}
            </span>
          </header>
          <div className="workshop-tool-grid" role="group" aria-label={t.tools}>
            {tools.map((id, n) => (
              <button
                key={id}
                className={`workshop-tool workshop-tool-${id}`}
                style={{ '--tool-tone': tones[n] } as CSSProperties}
                aria-label={t.toolNames[id]}
                title={t.toolNames[id]}
                aria-pressed={tool === id}
                onClick={() => {
                  engine.current?.setTool(id);
                  focusCanvas();
                }}
              >
                <WorkshopIcon name={id} size={21} />
                <span>{t.toolNames[id]}</span>
              </button>
            ))}
          </div>
        </section>
        <section
          className="workshop-card workshop-create-card"
          aria-label={t.add}
        >
          <div
            className="workshop-create-tabs"
            role="tablist"
            aria-label={t.add}
          >
            {(['spawn', 'surprises', 'gravity'] as const).map((id) => (
              <button
                key={id}
                id={`workshop-tab-${id}`}
                role="tab"
                aria-selected={tab === id}
                aria-controls="workshop-create-body"
                onClick={() => setTab(id)}
              >
                <WorkshopIcon
                  name={
                    id === 'spawn'
                      ? 'automatic'
                      : id === 'gravity'
                        ? 'gravity'
                        : 'surprises'
                  }
                  size={16}
                />
                <span>
                  {id === 'spawn'
                    ? t.objects
                    : id === 'gravity'
                      ? t.gravity
                      : t.surprises}
                </span>
              </button>
            ))}
          </div>
          <div
            className="workshop-create-body"
            id="workshop-create-body"
            role="tabpanel"
            aria-labelledby={`workshop-tab-${tab}`}
          >
            {tab === 'spawn' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  engine.current?.queueSpawn({ material, shape, size, count });
                  focusCanvas();
                }}
              >
                <div className="workshop-extra-actions">
                  <button
                    type="button"
                    title={t.random}
                    aria-label={t.random}
                    onClick={() => engine.current?.randomSpawn()}
                  >
                    <WorkshopIcon name="random" size={15} />
                    {t.random}
                  </button>
                  <button
                    type="button"
                    className="workshop-auto"
                    role="switch"
                    aria-label={t.automatic}
                    aria-checked={automatic}
                    onClick={() => engine.current?.setAutoSpawn(!automatic)}
                  >
                    <WorkshopIcon name="automatic" size={15} />
                    {t.automatic}
                    <i className="automatic-light" />
                  </button>
                </div>
                <fieldset className="workshop-materials">
                  <legend className="sr-only">{t.material}</legend>
                  <div className="workshop-material-grid">
                    {Object.entries(t.materials).map(([id, label]) => (
                      <button
                        type="button"
                        key={id}
                        className="workshop-object-tile"
                        aria-label={label}
                        title={label}
                        aria-pressed={material === id}
                        onClick={() => {
                          setMaterial(id as Material);
                          setShape(materialStyles[id as Material].shape);
                        }}
                      >
                        <MaterialArt name={id} />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="workshop-spawn-controls">
                  <fieldset className="workshop-shapes">
                    <legend className="sr-only">{t.shape}</legend>
                    {Object.entries(t.shapes).map(([id, label]) => (
                      <button
                        type="button"
                        key={id}
                        aria-label={label}
                        title={label}
                        aria-pressed={shape === id}
                        onClick={() => setShape(id as Shape)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          fill="#b5e5de77"
                          stroke="currentColor"
                          strokeWidth="1.3"
                        >
                          {id === 'circle' ? (
                            <circle cx="12" cy="12" r="7.5" />
                          ) : id === 'square' ? (
                            <rect
                              x="4.5"
                              y="4.5"
                              width="15"
                              height="15"
                              rx="2.5"
                            />
                          ) : (
                            <path
                              d={
                                id === 'triangle'
                                  ? 'M12 4 21 20H3Z'
                                  : 'M8 4h8l5 8-5 8H8l-5-8Z'
                              }
                            />
                          )}
                        </svg>
                      </button>
                    ))}
                  </fieldset>
                  <label className="workshop-range">
                    <span>{t.size}</span>
                    <input
                      type="range"
                      aria-label={t.size}
                      min="25"
                      max="180"
                      value={size}
                      onChange={(e) => setSize(Number(e.target.value))}
                    />
                    <output>{size}</output>
                  </label>
                  <label className="workshop-range">
                    <span>{t.count}</span>
                    <input
                      type="range"
                      aria-label={t.count}
                      min="1"
                      max="30"
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                    />
                    <output>{count}</output>
                  </label>
                  <button
                    className="workshop-spawn"
                    type="submit"
                    aria-label={t.add}
                  >
                    <Icon name="plus" size={17} />
                    <span>{t.add}</span>
                  </button>
                </div>
              </form>
            ) : tab === 'surprises' ? (
              <div className="workshop-special-grid">
                {specials.map((id) => (
                  <button
                    key={id}
                    className="workshop-object-tile"
                    aria-label={t.specials[id]}
                    disabled={id === 'bloom' && blooming}
                    aria-pressed={id === 'bloom' ? blooming : undefined}
                    onClick={() => {
                      const game = engine.current;
                      if (!game) return;
                      if (id === 'rain') game.startToyRain();
                      else if (id === 'planet') game.spawnRingPlanet();
                      else if (id === 'ufo') game.spawnFlyingSaucer();
                      else if (id === 'bloom') game.startBloomShow();
                      else if (id === 'snowglobe' || id === 'jellyfish')
                        game.spawnCurio(id);
                      else game.spawnEggBatch(id);
                      focusCanvas();
                    }}
                  >
                    <SpecialArt name={id} />
                    <span>{t.specials[id]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="gravity-control">
                <div
                  className={`gravity-stick ${tilt ? 'is-sensing' : ''}`}
                  tabIndex={0}
                  role="slider"
                  aria-label={t.gravity}
                  aria-valuemin={0}
                  aria-valuemax={2}
                  aria-valuenow={Number(strength.toFixed(2))}
                  aria-valuetext={`${angle}° · ${strength.toFixed(1)} g`}
                  style={
                    {
                      '--gravity-x': gravity.vector.x,
                      '--gravity-y': gravity.vector.y,
                    } as CSSProperties
                  }
                  onPointerDown={(e) => {
                    if (e.button > 0) return;
                    e.preventDefault();
                    e.currentTarget.focus({ preventScroll: true });
                    e.currentTarget.setPointerCapture(e.pointerId);
                    stick(e);
                  }}
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId))
                      stick(e);
                  }}
                  onPointerUp={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId))
                      e.currentTarget.releasePointerCapture(e.pointerId);
                  }}
                  onKeyDown={(e) => {
                    const deltas: Record<string, [number, number]> = {
                      ArrowLeft: [-0.08, 0],
                      ArrowRight: [0.08, 0],
                      ArrowUp: [0, -0.08],
                      ArrowDown: [0, 0.08],
                    };
                    const d = deltas[e.key];
                    if (d) {
                      e.preventDefault();
                      gravity.change({
                        x: gravity.vector.x + d[0],
                        y: gravity.vector.y + d[1],
                      });
                    }
                    if (e.key === 'Home' || e.key === 'End') {
                      e.preventDefault();
                      gravity.change({ x: 0, y: e.key === 'Home' ? 0 : 0.5 });
                    }
                  }}
                >
                  <span className="gravity-orbit" />
                  <span className="gravity-crosshair" />
                  <span className="gravity-knob" />
                </div>
                <div className="gravity-caption">
                  <span>{tilt ? t.tilt : t.gravity}</span>
                  <output>
                    {strength.toFixed(1)}
                    <small> g</small>
                  </output>
                </div>
                <div className="gravity-buttons">
                  {gravity.touch && (
                    <button
                      className="workshop-action"
                      aria-label={
                        gravity.status === 'waiting' ? t.tiltWaiting : t.tilt
                      }
                      title={t.tilt}
                      aria-pressed={tilt}
                      onClick={() => {
                        if (tilt) gravity.manual();
                        else void gravity.enable();
                      }}
                    >
                      <WorkshopIcon name="tilt" size={18} />
                    </button>
                  )}
                  <button
                    className="workshop-action"
                    title={t.zero}
                    aria-label={t.zero}
                    onClick={() => gravity.change({ x: 0, y: 0 })}
                  >
                    <WorkshopIcon name="center" size={18} />
                    <span>{t.center}</span>
                  </button>
                  <button
                    className="workshop-action"
                    title={t.normal}
                    aria-label={t.normal}
                    onClick={() => gravity.change({ x: 0, y: 0.5 })}
                  >
                    <WorkshopIcon name="gravity" size={18} />
                  </button>
                </div>
                <p className="workshop-sensor-notice" role="status">
                  {sensorNotice}
                </p>
              </div>
            )}
          </div>
        </section>
      </aside>
    </section>
  );
}
