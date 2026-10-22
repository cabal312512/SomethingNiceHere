import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@snh/contracts';
import { Icon } from '../../components/Icon';
import { plazaCopy } from '../plaza/copy';
import { gameCopy } from './copy';
import { WorkshopIcon } from './WorkshopIcon';
import type { Game } from './core/game';
import { WorkshopActors, type WorkshopActorView } from './WorkshopActors';
import './game-entry.css';
import './entry-powers.css';
import { LoadingState } from '../../components/LoadingState';
import { EntryPowerControls, type EntryPowerState } from './EntryPowerControls';
/** A working miniature of the workshop with shared tools and a responsive control rail. */
export function GameEntry({
  locale,
  onOpen,
  suspended = false,
  mushroom = true,
}: {
  locale: Locale;
  onOpen: () => void;
  suspended?: boolean;
  mushroom?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    world = useRef<Game | null>(null),
    paused = useRef(suspended),
    mushroomRef = useRef(mushroom),
    [tool, setTool] = useState<'hand' | 'bomb'>('hand'),
    [actors, setActors] = useState<WorkshopActorView[]>([]),
    [ready, setReady] = useState(false),
    [activePowers, setActivePowers] = useState<EntryPowerState>({
      megabomb: false,
      storm: false,
    }),
    t = gameCopy[locale];
  useEffect(() => {
    let alive = true;
    void import('./core/game.js').then(({ Game }) => {
      if (!alive || !canvas.current) return;
      const game = new Game(canvas.current, {
        profile: 'entry',
        entryMushroom: mushroomRef.current,
        onActors: setActors,
      });
      world.current = game;
      game.onChange = () => {
        setTool(game.tool as 'hand' | 'bomb');
        setActivePowers(game.entryEffects);
      };
      if (paused.current) game.pause('overlay');
      game.renderOnce();
      setReady(true);
    });
    return () => {
      alive = false;
      world.current?.dispose();
      world.current = null;
    };
  }, []);
  useEffect(() => {
    paused.current = suspended;
    if (suspended) world.current?.pause('overlay');
    else world.current?.resume('overlay');
  }, [suspended]);
  useEffect(() => {
    mushroomRef.current = mushroom;
    world.current?.setEntryMushroom(mushroom);
  }, [mushroom]);
  return (
    <section
      className="plaza-card plaza-game game-entry"
      aria-label={plazaCopy[locale].game}
    >
      <div className="game-entry-trim" aria-hidden="true">
        <i />
        <i />
        <span />
        <b />
      </div>
      <header className="game-entry-heading">
        <h2>{plazaCopy[locale].game}</h2>
        <button
          className="game-entry-arrow"
          aria-label={plazaCopy[locale].game}
          title={plazaCopy[locale].game}
          onClick={onOpen}
        >
          <Icon name="arrow" size={16} />
        </button>
      </header>
      <div className="game-entry-workshop">
        <EntryPowerControls
          locale={locale}
          active={activePowers}
          ready={ready && !suspended}
          onTrigger={(id) => world.current?.triggerEntryEffect(id)}
        />
        <div className="game-entry-stage">
          {!ready && (
            <LoadingState
              compact
              kind="game"
              label={plazaCopy[locale].loading}
            />
          )}
          <canvas
            ref={canvas}
            tabIndex={0}
            role="application"
            aria-label={t.surface}
            aria-description={t.miniKeyboard}
          />
          <i aria-hidden="true" />
          <WorkshopActors actors={actors} engine={world} />
        </div>
        <div className="game-entry-controls">
          <div
            className="game-entry-mini-card game-entry-toolbox"
            role="group"
            aria-label={t.tools}
          >
            {(['hand', 'bomb'] as const).map((id) => (
              <button
                key={id}
                className="game-entry-tool"
                title={id === 'bomb' ? t.miniBomb : t.toolNames[id]}
                aria-label={id === 'bomb' ? t.miniBomb : t.toolNames[id]}
                aria-pressed={tool === id}
                onClick={() => {
                  world.current?.setTool(id);
                }}
              >
                <WorkshopIcon name={id} size={18} />
              </button>
            ))}
          </div>
          <div className="game-entry-mini-card game-entry-actions">
            <button
              aria-label={t.add}
              title={t.add}
              onClick={() => world.current?.addEntryToy()}
            >
              <Icon name="plus" size={16} />
            </button>
            <button
              aria-label={t.reset}
              title={t.reset}
              onClick={() => world.current?.loadPreset('entry')}
            >
              <Icon name="refresh" size={15} />
            </button>
            <span className="game-entry-palette" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
