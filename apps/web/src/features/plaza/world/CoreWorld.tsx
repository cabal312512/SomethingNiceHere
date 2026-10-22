import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { Locale } from '@snh/contracts';
import { companionCatalog } from '@snh/contracts/companions';
import { CompanionArt } from '../../companions/CompanionArt';
import { HabitatArt } from '../../companions/HabitatArt';
import {
  CoreWorld as World,
  type CoreEntity,
  type CoreMemory,
} from './core-world';
import {
  MillRotor,
  PropArt,
  WorldBackdrop,
  WorldForeground,
} from './SceneryArt';
import { anotherScene, type CoreScene } from './scenes';
import { initialPlazaScene } from './scene-visits';
import { fragmentColors } from './fragment-colors';
import './core-world.css';
import '../../companions/companion-chat.css';
const labels: Record<Locale, string> = {
  zh: '互动场景。抓取伙伴和景物可移动，拨动风车叶片可旋转。也可用 Tab 选择物件、方向键或回车互动。',
  en: 'Interactive scene. Drag companions and scenery, or turn the windmill sails. Tab selects an object; arrows or Enter interact.',
  ja: '仲間や景色をドラッグして動かせます。風車の羽根も回せます。Tabで選択し、矢印やEnterで操作できます。',
  ko: '친구와 사물을 끌어 움직이고 풍차 날개를 돌려 보세요. Tab으로 선택하고 화살표나 Enter로 조작할 수 있어요.',
};
const switchLabels: Record<Locale, string> = {
  zh: '随机切换场景',
  en: 'Random scene',
  ja: '場面をランダムに切り替える',
  ko: '장면 무작위 전환',
};
const resetLabels: Record<Locale, string> = {
  zh: '重置当前场景',
  en: 'Reset current scene',
  ja: '現在の場面をリセット',
  ko: '현재 장면 초기화',
};
export function CoreWorld({
  locale,
  memory,
  suspended = false,
  engineRef,
  onSceneChange,
}: {
  locale: Locale;
  memory: RefObject<CoreMemory>;
  suspended?: boolean;
  engineRef?: RefObject<World | null>;
  onSceneChange?: (scene: CoreScene) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null),
    pointer = useRef<number | null>(null);
  const [round, setRound] = useState(0);
  const paused = useRef(suspended);
  const entered = useRef(false);
  paused.current = suspended;
  const [view, setView] = useState<{
    items: CoreEntity[];
    height: number;
    scene: CoreScene;
  }>({ items: [], height: 600, scene: 'meadow' });
  const localeRef = useRef(locale);
  const sceneChangeRef = useRef(onSceneChange);
  sceneChangeRef.current = onSceneChange;
  localeRef.current = locale;
  useLayoutEffect(() => {
    if (!host.current || !canvas.current) return;
    if (!entered.current) {
      entered.current = true;
      const introductoryScene = initialPlazaScene();
      if (introductoryScene === undefined) {
        const previous =
          memory.current.snapshot?.scene ?? memory.current.selectedScene;
        memory.current = {
          generation: memory.current.generation + 1,
          selectedScene: previous ? anotherScene(previous) : undefined,
        };
      } else if (!memory.current.snapshot) {
        memory.current.selectedScene = introductoryScene;
      }
    }
    const generation = memory.current.generation;
    const engine = new World(
      host.current,
      canvas.current,
      (items, height, scene) => {
        setView({ items, height, scene });
        sceneChangeRef.current?.(scene);
      },
      localeRef.current,
      memory.current.snapshot,
      memory.current.selectedScene,
    );
    engine.paused = paused.current;
    world.current = engine;
    if (engineRef) engineRef.current = engine;
    return () => {
      engine.up(true);
      engine.recallSprout(false);
      engine.recallCalculator();
      if (memory.current.generation === generation)
        memory.current.snapshot = engine.capture();
      engine.dispose();
      world.current = null;
      if (engineRef) engineRef.current = null;
    };
  }, [memory, round, engineRef]);
  useEffect(() => {
    world.current?.setLocale(locale);
  }, [locale]);
  useEffect(() => {
    if (world.current) world.current.paused = suspended;
  }, [suspended]);
  const point = (event: { clientX: number; clientY: number }) => {
    const rect = host.current!.getBoundingClientRect(),
      scale = 1000 / rect.width;
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
  };
  const release = (cancel: boolean) => {
    if (pointer.current === null) return;
    const id = pointer.current;
    pointer.current = null;
    world.current?.up(cancel);
    if (host.current?.hasPointerCapture(id))
      host.current.releasePointerCapture(id);
  };
  const restart = (scene: CoreScene) => {
    release(true);
    memory.current = {
      generation: memory.current.generation + 1,
      selectedScene: scene,
    };
    setRound((value) => value + 1);
  };
  return (
    <div
      ref={host}
      className={`core-world core-world-${view.scene}`}
      data-scene={view.scene}
      aria-label={labels[locale]}
      role="group"
      onPointerDown={(event) => {
        if (pointer.current !== null || event.button !== 0) return;
        const entity = (event.target as Element).closest<HTMLElement>(
          '[data-core-id]',
        );
        if (!entity) return;
        event.preventDefault();
        const p = point(event);
        pointer.current = event.pointerId;
        host.current!.setPointerCapture(event.pointerId);
        world.current?.down(
          entity.dataset.coreId!,
          p.x,
          p.y,
          !!(event.target as Element).closest('[data-core-rotor]'),
        );
      }}
      onPointerMove={(event) => {
        if (event.pointerId === pointer.current) {
          const p = point(event);
          world.current?.move(p.x, p.y);
        }
      }}
      onPointerUp={(event) => {
        if (event.pointerId === pointer.current) release(false);
      }}
      onPointerCancel={() => release(true)}
      onLostPointerCapture={() => release(true)}
    >
      <button
        type="button"
        className="core-scene-control core-scene-switch"
        aria-label={switchLabels[locale]}
        onClick={() =>
          restart(anotherScene(world.current?.scene ?? view.scene))
        }
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 7h3c4 0 6 10 10 10h3m-4-4 4 4-4 4M4 17h3c1.6 0 3-1.6 4-3m2-4c1.1-1.7 2.4-3 4-3h3m-4-4 4 4-4 4"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="3" cy="7" r="1" fill="currentColor" />
          <circle cx="3" cy="17" r="1" fill="currentColor" />
        </svg>
      </button>
      <button
        type="button"
        className="core-scene-control core-scene-reset"
        aria-label={resetLabels[locale]}
        onClick={() => restart(world.current?.scene ?? view.scene)}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4.1 9a8 8 0 1 1-.1 6M3 4v5h5"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div className="core-world-surface" style={{ height: view.height }}>
        <WorldBackdrop scene={view.scene} height={view.height} />
        <canvas className="core-particles" ref={canvas} aria-hidden="true" />
        <div className="core-shadows" aria-hidden="true">
          {view.items
            .filter(
              (item) =>
                !item.actor &&
                view.scene !== 'sky' &&
                view.scene !== 'cloud-room' &&
                view.scene !== 'raft',
            )
            .map((item) => (
              <span
                key={item.id}
                className="core-contact-shadow"
                style={{ width: item.w * 0.64 }}
                ref={(node) => world.current?.bind(item.id, node, true)}
              />
            ))}
        </div>
        <div className="core-entities">
          {view.items.map((item) => (
            <div
              key={item.id}
              data-core-id={item.id}
              className={`core-entity ${item.actor ? 'core-companion' : ''} ${item.prop ? `core-prop-${item.prop}` : ''} ${item.fragment ? 'core-fragment' : ''}`}
              style={
                {
                  width: item.w,
                  height: item.h,
                  '--object-color': item.color,
                } as React.CSSProperties
              }
              ref={(node) => world.current?.bind(item.id, node)}
              tabIndex={item.fragment ? -1 : 0}
              role="img"
              aria-label={
                item.actor ? companionCatalog[item.actor].name : undefined
              }
              onKeyDown={(event) => {
                if (
                  [
                    'Enter',
                    ' ',
                    'ArrowLeft',
                    'ArrowRight',
                    'ArrowUp',
                    'ArrowDown',
                  ].includes(event.key)
                ) {
                  event.preventDefault();
                  world.current?.nudge(item.id, event.key);
                }
              }}
            >
              <div className="core-object-art">
                {item.actor ? (
                  <CompanionArt
                    kind={item.actor}
                    expression={item.expression}
                    tone={item.tone}
                    flying={item.flying}
                  />
                ) : item.fragment ? (
                  <HabitatArt
                    palette={fragmentColors(
                      item.fragment.prop,
                      item.color,
                      item.variant,
                    )}
                    object={{
                      kind: 'piece',
                      source:
                        item.fragment.prop === 'house'
                          ? 'house'
                          : item.material === 'wood'
                            ? 'tree'
                            : 'flower',
                      part: item.fragment.part,
                    }}
                  />
                ) : item.prop ? (
                  <PropArt
                    kind={item.prop}
                    color={item.color}
                    variant={item.variant}
                    expression={item.expression}
                    sceneHeight={view.height}
                    tone={item.tone}
                  />
                ) : null}
              </div>
              {item.prop === 'mill' && !item.fragment && (
                <div
                  className="core-mill-rotor"
                  data-core-rotor
                  ref={(node) => world.current?.bindRotor(node)}
                >
                  <MillRotor />
                </div>
              )}
              {item.actor === 'cloud' && (
                <span className="core-cloud-sleep" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </div>
          ))}
        </div>
        <WorldForeground scene={view.scene} height={view.height} />
        <div className="core-dialogues">
          {view.items
            .filter((item) => item.bubble)
            .map((item) => (
              <span
                className="core-chat companion-chat"
                key={`${item.id}-${item.bubble}`}
                data-speaker={item.id}
                data-kind={item.actor}
                ref={(node) => world.current?.bindBubble(item.id, node)}
              >
                {item.bubble}
              </span>
            ))}
        </div>
      </div>
    </div>
  );
}
