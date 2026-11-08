import { paintStyle, paintData, paintClass } from '../../../lib/scene-dom';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { companionCatalog } from '@snh/contracts/companions';
import { CompanionArt, type CompanionExpression } from '../CompanionArt';
import {
  paintCompanionParticles,
  paintSproutOrbit,
} from '../companion-effects';
import {
  PageCompanionWorld,
  workshopPageCast,
  homePageCast,
  type PageSurface,
} from './world';
import type { Preset } from '../../game/core/game';
import type { PagePoint } from './obstacles';
import type { WorkshopCompanionRoster } from '../../game/workshop-companion-roster';
import type { CompanionKind } from '@snh/contracts/companions';
import './page-companions.css';
import {
  usePageCompanionsBlocked,
  useCompanionsPeaceful,
  areCompanionsPeaceful,
} from './preferences';
import { PageLayout } from './page-layout';
import { PageSpeechLayer } from './page-speech';
import '../companion-chat.css';
import { syncCalculatorWeapon } from '../calculator-weapon';
import { measureCompanionContact } from '../companion-contact';
import {
  choosePageEvent,
  pageEventDisplayCasts,
  pageEncounterEvents,
} from './event-selection';
import {
  HomeSproutTravel,
  type HomeSproutPort,
} from '../../plaza/world/home-sprout-travel';
// Cursor input survives companion-world remounts when switching pages.
let lastMousePosition: PagePoint | undefined;
export type CompanionPage =
  'journal' | 'play' | 'canvas' | 'garden' | 'relay' | 'pocket';
/** A pointer-transparent foreground, entirely outside each feature's cards. */
export type WorkshopPageConfig = {
  preset: Preset;
  roster: WorkshopCompanionRoster;
  locateInside?: (kind: CompanionKind) => PagePoint | undefined;
  transfers?: {
    kind: CompanionKind;
    from: PagePoint;
    to?: PagePoint;
  }[];
};
type PageCompanionProps =
  | {
      page: 'plaza';
      home: RefObject<HomeSproutPort | null>;
      workshop?: never;
      worldRef?: never;
    }
  | {
      page: 'play';
      home?: never;
      workshop: WorkshopPageConfig;
      worldRef: RefObject<PageCompanionWorld | null>;
    }
  | {
      page: Exclude<CompanionPage, 'play'>;
      workshop?: never;
      home?: never;
      worldRef?: never;
    };
export default function PageCompanions(props: PageCompanionProps) {
  const blocked = usePageCompanionsBlocked();
  return blocked ? null : <PageCompanionLayer {...props} />;
}
function PageCompanionLayer({
  page,
  workshop,
  worldRef,
  home,
}: PageCompanionProps) {
  const [event] = useState(() =>
    page === 'play' || page === 'plaza'
      ? null
      : choosePageEvent(Math.random, areCompanionsPeaceful()),
  );
  const cast = home
    ? homePageCast
    : workshop
      ? workshopPageCast
      : pageEventDisplayCasts[event ?? 'bring-a-friend'];
  const supportsEncounter =
    !!home || !!workshop || (!!event && pageEncounterEvents.includes(event));
  const peaceful = useCompanionsPeaceful();
  const homeRef = useRef(home);
  homeRef.current = home;
  const simulation = useRef<PageCompanionWorld | null>(null);
  const workshopRef = useRef(workshop);
  const configured = useRef<WorkshopPageConfig | undefined>(undefined);
  workshopRef.current = workshop;
  const host = useRef<HTMLDivElement>(null),
    cornerSummon = useRef<HTMLButtonElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    foreground = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    simulation.current?.setPeaceful(peaceful);
  }, [peaceful]);
  const [faces, setFaces] = useState<CompanionExpression[]>(
    cast.map(() => 'looking'),
  );
  useEffect(() => {
    const root = host.current!,
      surface = canvas.current!,
      ctx = surface.getContext('2d'),
      front = foreground.current,
      frontCtx = front?.getContext('2d') ?? undefined;
    const world = new PageCompanionWorld(
      Math.random,
      page === 'plaza' ? 'home' : page === 'play' ? 'workshop' : 'shared',
      event ?? 'bring-a-friend',
    );
    const speech = new PageSpeechLayer(root);
    world.setPeaceful(areCompanionsPeaceful());
    if (lastMousePosition) world.pointerNear(lastMousePosition, false);
    simulation.current = world;
    if (worldRef) worldRef.current = world;
    const travel = homeRef.current ? new HomeSproutTravel() : undefined;
    const nodes = [
      ...root.querySelectorAll<HTMLButtonElement>('.page-companion'),
    ];
    for (const [i, node] of nodes.entries()) {
      const svg = node.querySelector<SVGSVGElement>(':scope > svg'),
        contact = svg && measureCompanionContact(svg);
      if (contact) world.setContact(cast[i]!, contact);
    }
    const replicaNodes = [
      ...root.querySelectorAll<HTMLElement>('.page-replica'),
    ];
    let raf = 0,
      last = 0,
      nextLayout = 0,
      dpr = 1,
      foregroundDirty = false,
      disposed = false;
    let expressions = cast.map<CompanionExpression>(() => 'looking');
    const orbit = { next: 7000, until: 0 };
    const layout = new PageLayout(root, () => {
      nextLayout = 0;
    });
    const resize = () => {
      const width = document.documentElement.clientWidth,
        height = innerHeight;
      const surfaces: PageSurface[] = layout.read();
      world.resize(width, height, surfaces);
      dpr = Math.min(devicePixelRatio || 1, 1.75);
      const w = Math.round(width * dpr),
        h = Math.round(height * dpr);
      if (surface.width !== w || surface.height !== h) {
        surface.width = w;
        surface.height = h;
      }
      if (front && (front.width !== w || front.height !== h)) {
        front.width = w;
        front.height = h;
      }
    };
    const update = (time: number) => {
      if (disposed) return;
      const modal = !!document.querySelector('dialog[open]');
      paintStyle(root, 'display', modal ? 'none' : '');
      if (!document.hidden && !modal) {
        if (time > nextLayout) {
          resize();
          nextLayout = time + 1000;
        }
        const elapsed = last
          ? Math.max(0, Math.min(0.25, (time - last) / 1000))
          : 1 / 60;
        const dt = Math.min(elapsed, 0.04);
        travel?.step(world, homeRef.current?.current ?? null);
        world.step(elapsed);
        const summon = cornerSummon.current;
        if (summon) {
          const available = world.canSummonCalculator;
          if (summon.disabled === available) summon.disabled = !available;
          paintData(root, 'calculatorReady', String(available));
        }
        if (homeRef.current)
          paintData(
            root,
            'presence',
            world.isHolding
              ? 'held'
              : world.actors.some((a) => a.visible)
                ? 'outside'
                : 'inside',
          );
        paintData(root, 'phase', world.phase);
        paintData(root, 'eventStage', world.eventStage ?? '');
        paintData(root, 'activeSkills', world.activeSkills.join(' '));
        if (world.encounter)
          paintData(
            root,
            'encounter',
            world.encounter.battling ? 'battling' : 'idle',
          );
        let next: CompanionExpression[] | undefined;
        for (const [i, node] of replicaNodes.entries()) {
          const replica = world.replicas[i];
          paintStyle(node, 'visibility', replica ? 'visible' : 'hidden');
          if (replica) {
            paintStyle(node, 'width', `${replica.size}px`);
            paintStyle(node, 'height', `${replica.size}px`);
            paintStyle(
              node,
              'transform',
              `translate3d(${replica.x - replica.size / 2}px,${replica.y - replica.size / 2}px,0)`,
            );
            paintData(node, 'entity', String(replica.id));
            syncCalculatorWeapon(
              node,
              replica.visualKey ?? replica,
              world.time,
            );
          }
        }
        for (const [i, actor] of world.actors.entries()) {
          const node = nodes[i]!,
            b = actor.body;
          paintData(node, 'paralyzed', String(world.isParalyzed(actor.kind)));
          if (actor.gaze || node.dataset.gaze === 'true') {
            paintData(node, 'gaze', String(!!actor.gaze));
            paintStyle(node, '--companion-look-x', `${actor.gaze?.x ?? 0}px`);
            paintStyle(node, '--companion-look-y', `${actor.gaze?.y ?? 0}px`);
          }
          paintClass(node, 'is-hit', world.time < (actor.hitUntil ?? 0));
          paintStyle(
            node,
            'visibility',
            actor.visible && world.time >= (actor.appearAt ?? 0)
              ? 'visible'
              : 'hidden',
          );
          if (actor.instance) paintData(node, 'companionId', actor.instance.id);
          paintStyle(node, 'width', `${actor.size}px`);
          paintStyle(node, 'height', `${actor.size}px`);
          const life = world.vitality.get(actor.kind);
          if (life) {
            const hp = String(Math.ceil(life.hp));
            if (node.dataset.hp !== hp) node.dataset.hp = hp;
          }
          paintStyle(
            node,
            'transform',
            `translate3d(${b.x - actor.size / 2}px,${b.y - actor.size / 2}px,0) rotate(${b.angle}rad)`,
          );
          if (actor.kind === 'calculator')
            syncCalculatorWeapon(node, b, world.time, b.angle);
          if (expressions[i] !== actor.expression) {
            (next ??= [...expressions])[i] = actor.expression;
          }
        }
        if (next) {
          expressions = next;
          setFaces(next);
        }
        speech.update(
          world.actors,
          world.time,
          document.documentElement.clientWidth,
          innerHeight,
        );
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, surface.width / dpr, surface.height / dpr);
          const hasForeground =
            (world.phase === 'intro' &&
              (event === 'companion-battle' ||
                event === 'calculator-ambush')) ||
            !!world.encounter?.foregroundActive;
          if (frontCtx && front && (hasForeground || foregroundDirty)) {
            frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            frontCtx.clearRect(0, 0, front.width / dpr, front.height / dpr);
            foregroundDirty = hasForeground;
          }
          for (const tether of world.tethers) tether.paint(ctx, world.time);
          world.paintEvent(ctx, frontCtx);
          paintCompanionParticles(ctx, world.particles, dt * 1000);
          const leaf = world.actors.find((a) => a.kind === 'sprout');
          if (
            leaf?.visible &&
            !world.controllingSprout &&
            !world.isParalyzed('sprout') &&
            world.time >= (leaf.appearAt ?? 0)
          )
            paintSproutOrbit(
              ctx,
              {
                ...leaf.body,
                w: leaf.size,
                h: leaf.size,
                expression: leaf.expression,
              },
              world.time,
              orbit,
            );
        }
      }
      last = time;
      // A completed walk-off event has no future actors to animate.
      if (
        !homeRef.current &&
        !workshopRef.current &&
        world.phase === 'roam' &&
        world.actors.every((a) => !a.visible) &&
        world.particles.length === 0
      )
        return;
      raf = requestAnimationFrame(update);
    };
    let pointer: number | undefined,
      movedAt = 0;
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || pointer !== undefined) return;
      const node = (event.target as Element).closest<HTMLButtonElement>(
        '.page-companion',
      );
      if (!node) return;
      event.preventDefault();
      if (
        !world.grab(cast[Number(node.dataset.actor)]!, {
          x: event.clientX,
          y: event.clientY,
        })
      )
        return;
      pointer = event.pointerId;
      movedAt = event.timeStamp;
      node.setPointerCapture(pointer);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      world.move(
        { x: event.clientX, y: event.clientY },
        (event.timeStamp - movedAt) / 1000,
      );
      movedAt = event.timeStamp;
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      world.release(event.type !== 'pointerup');
      pointer = undefined;
    };
    const hidden = () => {
      world.release(true);
      pointer = undefined;
      last = 0;
    };
    const invalidateLayout = () => {
      nextLayout = 0;
    };
    const hover = (event: PointerEvent) => {
      if (
        event.pointerType === 'mouse' &&
        !document.hidden &&
        root.style.display !== 'none'
      ) {
        lastMousePosition = { x: event.clientX, y: event.clientY };
        world.pointerNear(lastMousePosition, !event.buttons);
      }
    };
    root.addEventListener('pointerdown', down);
    const summonButton = cornerSummon.current;
    const summonCalculator = () => world.spawnCalculator(true);
    summonButton?.addEventListener('click', summonCalculator);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('lostpointercapture', up);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', invalidateLayout, {
      capture: true,
      passive: true,
    });
    window.addEventListener('blur', hidden);
    document.addEventListener('visibilitychange', hidden);
    document.addEventListener('pointermove', hover, { passive: true });
    resize();
    if (workshopRef.current)
      world.configureWorkshop(workshopRef.current.roster);
    configured.current = workshopRef.current;
    raf = requestAnimationFrame(update);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      travel?.dispose(world);
      world.dispose();
      layout.dispose();
      simulation.current = null;
      if (worldRef) worldRef.current = null;
      root.removeEventListener('pointerdown', down);
      summonButton?.removeEventListener('click', summonCalculator);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('lostpointercapture', up);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', invalidateLayout, true);
      window.removeEventListener('blur', hidden);
      document.removeEventListener('visibilitychange', hidden);
      document.removeEventListener('pointermove', hover);
    };
  }, [cast, event, page, worldRef]);
  useEffect(() => {
    if (workshop && configured.current !== workshop) {
      configured.current = workshop;
      simulation.current?.configureWorkshop(
        workshop.roster,
        workshop.transfers,
        workshop.locateInside,
      );
    }
  }, [workshop]);
  return createPortal(
    <div
      className="page-companions"
      data-page={page}
      data-event={event ?? undefined}
      data-mode={workshop || home ? 'roam' : undefined}
      data-preset={workshop?.preset}
      ref={host}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {supportsEncounter && (
        <button
          ref={cornerSummon}
          className="page-corner-summon"
          type="button"
          aria-label="召来小电"
          tabIndex={-1}
          disabled
        />
      )}
      {(home ||
        workshop ||
        supportsEncounter ||
        event === 'companion-battle' ||
        event === 'calculator-ambush') && (
        <canvas
          className="page-combat-foreground"
          ref={foreground}
          aria-hidden="true"
        />
      )}
      {(supportsEncounter || event === 'calculator-ambush') &&
        Array.from({ length: 1 }, (_, n) => (
          <div className="page-replica" aria-hidden="true" key={n}>
            <CompanionArt kind="calculator" expression="unimpressed" />
          </div>
        ))}
      {cast.map((kind, index) => (
        <button
          type="button"
          className="page-companion"
          data-actor={index}
          aria-label={companionCatalog[kind].name}
          tabIndex={-1}
          data-kind={kind}
          key={kind}
        >
          <CompanionArt
            kind={kind}
            expression={faces[index]}
            flying={kind !== 'calculator' || faces[index] !== 'crying'}
            tone={home?.current?.sproutTone ?? workshop?.roster.get(kind).tone}
          />
        </button>
      ))}
      {cast.map((kind) => (
        <span
          className="companion-chat page-companion-chat"
          data-kind={kind}
          key={`speech-${kind}`}
          hidden
        />
      ))}
    </div>,
    document.body,
  );
}
