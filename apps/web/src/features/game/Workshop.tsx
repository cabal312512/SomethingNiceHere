import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Locale } from '@snh/contracts';
import { GlassChoice } from '../../components/GlassChoice';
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
import { useGravity } from './use-gravity';
import './workshop.css';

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
] as const;
type Special = (typeof specials)[number];

export default function Workshop({
  locale,
  onClose,
  suspended,
}: {
  locale: Locale;
  onClose: () => void;
  suspended: boolean;
}) {
  const t = gameCopy[locale];
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Game | null>(null);
  const [tool, setTool] = useState<Tool>('hand');
  const [preset, setPreset] = useState<Preset>('welcome');
  const [sound, setSound] = useState(false);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const [sceneOpen, setSceneOpen] = useState(false);
  const [panel, setPanel] = useState<'tools' | 'spawn' | 'surprises' | null>(
    null,
  );
  const [material, setMaterial] = useState<Material>('jelly');
  const [shape, setShape] = useState<Shape>('circle');
  const [size, setSize] = useState(70);
  const [count, setCount] = useState(5);
  const gravity = useGravity(
    engine,
    suspended || paused || !!panel || sceneOpen,
  );
  const tilt = gravity.status === 'active' || gravity.status === 'waiting';
  const strength = Math.hypot(gravity.vector.x, gravity.vector.y) * 2;
  const angle = Math.round(
    ((Math.atan2(gravity.vector.x, -gravity.vector.y) * 180) / Math.PI + 360) %
      360,
  );
  const sensorNotice =
    gravity.status === 'unavailable'
      ? t.tiltUnavailable
      : gravity.status === 'denied'
        ? t.tiltDenied
        : '';

  useLayoutEffect(() => {
    if (!canvas.current) return;
    const game = new Game(canvas.current, {
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    engine.current = game;
    game.renderOnce();
    game.onChange = () => {
      setTool(game.tool);
      setAutomatic(game.autoSpawn);
      setSlow(game.slow);
    };
    canvas.current.focus({ preventScroll: true });
    return () => {
      engine.current = null;
      game.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (suspended || panel || sceneOpen) engine.current?.pause('overlay');
    else engine.current?.resume('overlay');
  }, [suspended, panel, sceneOpen]);
  useEffect(() => {
    if (paused) engine.current?.pause('user');
    else engine.current?.resume('user');
  }, [paused]);
  function selectTool(next: Tool) {
    engine.current?.setTool(next);
    setPanel(null);
    canvas.current?.focus({ preventScroll: true });
  }
  function closePanel() {
    setPanel(null);
    canvas.current?.focus({ preventScroll: true });
  }
  function chooseScene(next: Preset) {
    setPreset(next);
    gravity.change({ x: 0, y: next === 'space' || next === 'orbit' ? 0 : 0.5 });
    engine.current?.loadPreset(next);
  }
  function addSpecial(next: Special) {
    const game = engine.current;
    if (!game) return;
    if (next === 'rain') game.startToyRain();
    else if (next === 'planet') game.spawnRingPlanet();
    else if (next === 'ufo') game.spawnFlyingSaucer();
    else game.spawnEggBatch(next);
    closePanel();
  }
  function stick(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    gravity.change({
      x: (event.clientX - rect.x - rect.width / 2) / (rect.width * 0.34),
      y: (event.clientY - rect.y - rect.height / 2) / (rect.height * 0.34),
    });
  }
  const toolButtons = (
    <div className="workshop-tool-grid" role="group" aria-label={t.tools}>
      {tools.map((id) => (
        <button
          key={id}
          className={`workshop-tool workshop-tool-${id}`}
          style={
            {
              '--tool-tone': [
                '#58c7b1',
                '#74bde3',
                '#dec382',
                '#b49cde',
                '#e7a6c9',
                '#a395e0',
                '#eebca2',
                '#72ced3',
                '#99c3b3',
                '#7bbad6',
              ][tools.indexOf(id)],
            } as CSSProperties
          }
          aria-label={t.toolNames[id]}
          title={t.toolNames[id]}
          aria-pressed={tool === id}
          onClick={() => selectTool(id)}
        >
          <WorkshopIcon name={id} />
          <span>{t.toolNames[id]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <section
      className="workshop"
      aria-label={t.surface}
      onKeyDown={(event) => {
        if (
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          suspended ||
          document.querySelector('.choice-popover')
        )
          return;
        event.stopPropagation();
        if (panel) closePanel();
        else onClose();
      }}
    >
      <div className="workshop-panel">
        <div className="workshop-bar">
          <GlassChoice
            locale={locale}
            label={t.scene}
            value={preset}
            options={Object.entries(t.presets).map(([value, label]) => ({
              value,
              label,
              art: <SceneArt name={value} />,
            }))}
            onChange={(next) => chooseScene(next as Preset)}
            onOpenChange={setSceneOpen}
          />
          <div className="workshop-actions">
            <div className="workshop-action-group">
              <button
                className="workshop-action"
                title={t.reset}
                aria-label={t.reset}
                onClick={() => engine.current?.loadPreset(preset)}
              >
                <Icon name="refresh" size={18} />
              </button>
              <button
                className="workshop-action"
                title={t.clear}
                aria-label={t.clear}
                onClick={() => engine.current?.clear()}
              >
                <WorkshopIcon name="clear" size={18} />
              </button>
            </div>
            <div className="workshop-action-group">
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
                <WorkshopIcon name={sound ? 'sound' : 'mute'} size={18} />
              </button>
              <button
                className="workshop-action"
                title={t.slow}
                aria-label={t.slow}
                aria-pressed={slow}
                onClick={() => engine.current?.setSlow(!slow)}
              >
                <WorkshopIcon name="slow" size={18} />
              </button>
              <button
                className="workshop-action"
                title={paused ? t.resume : t.pause}
                aria-label={paused ? t.resume : t.pause}
                aria-pressed={paused}
                onClick={() => setPaused(!paused)}
              >
                <Icon name={paused ? 'play' : 'pause'} size={18} />
              </button>
            </div>
            <button
              className="workshop-action workshop-close"
              title={t.close}
              aria-label={t.close}
              onClick={onClose}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
        <div className="workshop-body">
          <div
            className="workshop-stage"
            onPointerDown={() => {
              if (panel) setPanel(null);
            }}
          >
            <canvas
              ref={canvas}
              tabIndex={0}
              role="application"
              aria-label={t.surface}
              aria-description={t.keyboard}
            />
            {paused && (
              <button
                className="workshop-resume"
                aria-label={t.resume}
                onClick={() => setPaused(false)}
              >
                <Icon name="play" size={26} />
              </button>
            )}
          </div>
          <aside className="workshop-rail">
            <div className="workshop-desktop-tools">{toolButtons}</div>
            <div className="workshop-quick-actions">
              <button
                className="workshop-mobile-tools workshop-rail-button"
                aria-label={t.tools}
                title={t.tools}
                aria-expanded={panel === 'tools'}
                onClick={() => setPanel(panel === 'tools' ? null : 'tools')}
              >
                <WorkshopIcon name={tool} />
                <span>{t.toolNames[tool]}</span>
                <span className="workshop-chevron" aria-hidden="true">
                  ⌄
                </span>
              </button>
              <button
                className="workshop-rail-button workshop-add"
                aria-expanded={panel === 'spawn'}
                onClick={() => setPanel(panel === 'spawn' ? null : 'spawn')}
              >
                <Icon name="plus" size={20} />
                <span>{t.add}</span>
              </button>
              <button
                className="workshop-rail-button workshop-random"
                onClick={() => engine.current?.randomSpawn()}
                title={t.random}
                aria-label={t.random}
              >
                <WorkshopIcon name="random" size={20} />
                <span>{t.random}</span>
              </button>
              <button
                className="workshop-rail-button workshop-auto"
                role="switch"
                aria-label={t.automatic}
                aria-checked={automatic}
                onClick={() => engine.current?.setAutoSpawn(!automatic)}
              >
                <WorkshopIcon name="automatic" size={20} />
                <span>{t.automatic}</span>
                <i className="automatic-light" aria-hidden="true" />
              </button>
              <button
                className="workshop-rail-button workshop-surprises"
                aria-label={t.surprises}
                aria-expanded={panel === 'surprises'}
                onClick={() =>
                  setPanel(panel === 'surprises' ? null : 'surprises')
                }
              >
                <WorkshopIcon name="surprises" size={20} />
                <span>{t.surprises}</span>
              </button>
            </div>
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
                aria-description={t.keyboard}
                style={
                  {
                    '--gravity-x': gravity.vector.x,
                    '--gravity-y': gravity.vector.y,
                  } as CSSProperties
                }
                onPointerDown={(event) => {
                  if (event.button > 0) return;
                  event.preventDefault();
                  event.currentTarget.focus({ preventScroll: true });
                  event.currentTarget.setPointerCapture(event.pointerId);
                  stick(event);
                }}
                onPointerMove={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId))
                    stick(event);
                }}
                onPointerUp={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId))
                    event.currentTarget.releasePointerCapture(event.pointerId);
                }}
                onKeyDown={(event) => {
                  const directions: Record<string, [number, number]> = {
                    ArrowLeft: [-0.08, 0],
                    ArrowRight: [0.08, 0],
                    ArrowUp: [0, -0.08],
                    ArrowDown: [0, 0.08],
                  };
                  const delta = directions[event.key];
                  if (delta) {
                    event.preventDefault();
                    gravity.change({
                      x: gravity.vector.x + delta[0],
                      y: gravity.vector.y + delta[1],
                    });
                  }
                  if (event.key === 'Home' || event.key === 'End') {
                    event.preventDefault();
                    gravity.change({ x: 0, y: event.key === 'Home' ? 0 : 0.5 });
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
                    <WorkshopIcon name="tilt" size={19} />
                  </button>
                )}
                <button
                  className="workshop-action gravity-center"
                  title={t.zero}
                  aria-label={t.zero}
                  onClick={() => gravity.change({ x: 0, y: 0 })}
                >
                  <WorkshopIcon name="center" size={19} />
                  <span>{t.center}</span>
                </button>
                <button
                  className="workshop-action"
                  title={t.normal}
                  aria-label={t.normal}
                  onClick={() => gravity.change({ x: 0, y: 0.5 })}
                >
                  <WorkshopIcon name="gravity" size={19} />
                </button>
              </div>
            </div>
          </aside>
          {panel && (
            <div
              className={`workshop-popover workshop-popover-${panel}`}
              role="dialog"
              aria-label={
                panel === 'tools'
                  ? t.tools
                  : panel === 'surprises'
                    ? t.surprises
                    : t.add
              }
            >
              <div className="workshop-popover-title">
                {panel === 'tools'
                  ? t.tools
                  : panel === 'surprises'
                    ? t.surprises
                    : t.add}
              </div>
              <button
                className="workshop-popover-close workshop-action"
                aria-label={t.dismiss}
                autoFocus
                onClick={closePanel}
              >
                <Icon name="close" size={18} />
              </button>
              {panel === 'tools' ? (
                toolButtons
              ) : panel === 'surprises' ? (
                <div className="workshop-special-grid">
                  {specials.map((id) => (
                    <button
                      key={id}
                      className="workshop-object-tile"
                      aria-label={t.specials[id]}
                      onClick={() => addSpecial(id)}
                    >
                      <SpecialArt name={id} />
                      <span>{t.specials[id]}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    engine.current?.queueSpawn({
                      material,
                      shape,
                      size,
                      count,
                    });
                    setPanel(null);
                    canvas.current?.focus({ preventScroll: true });
                  }}
                >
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
                          onClick={() => setMaterial(id as Material)}
                        >
                          <MaterialArt name={id} />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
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
                          width="21"
                          height="21"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          fill="#c0eee775"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        >
                          {id === 'circle' ? (
                            <circle cx="12" cy="12" r="8" />
                          ) : id === 'square' ? (
                            <rect x="4" y="4" width="16" height="16" rx="3" />
                          ) : (
                            <path
                              d={
                                id === 'triangle'
                                  ? 'M12 3 22 21H2Z'
                                  : 'M8 3h8l6 9-6 9H8l-6-9Z'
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
                      onChange={(event) => setSize(Number(event.target.value))}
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
                      onChange={(event) => setCount(Number(event.target.value))}
                    />
                    <output>{count}</output>
                  </label>
                  <button
                    className="button primary workshop-spawn"
                    type="submit"
                    aria-label={t.add}
                  >
                    <Icon name="plus" size={22} />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
        <span className="workshop-sensor-notice" role="status">
          {sensorNotice}
        </span>
      </div>
    </section>
  );
}
