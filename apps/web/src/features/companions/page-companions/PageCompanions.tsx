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
import { usePageCompanionsBlocked } from './preferences';
import { collectPageSurfaces } from './page-surfaces';
import { syncCalculatorWeapon } from '../calculator-weapon';
import { choosePageEvent, pageEventCasts } from './event-selection';
import {
  HomeSproutTravel,
  type HomeSproutPort,
} from '../../plaza/world/home-sprout-travel';

export type CompanionPage =
  'journal' | 'play' | 'canvas' | 'garden' | 'relay' | 'pocket';

/** A pointer-transparent foreground, entirely outside each feature's cards. */
export type WorkshopPageConfig = {
  preset: Preset;
  roster: WorkshopCompanionRoster;
  locateInside?: (kind: CompanionKind) => PagePoint | undefined;
  transfers?: { kind: CompanionKind; from: PagePoint; to?: PagePoint }[];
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
    page === 'play' || page === 'plaza' ? null : choosePageEvent(),
  );
  const cast = home
    ? homePageCast
    : workshop
      ? workshopPageCast
      : pageEventCasts[event ?? 'bring-a-friend'];
  const homeRef = useRef(home);
  homeRef.current = home;
  const simulation = useRef<PageCompanionWorld | null>(null);
  const workshopRef = useRef(workshop);
  const configured = useRef<WorkshopPageConfig | undefined>(undefined);
  workshopRef.current = workshop;
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    foreground = useRef<HTMLCanvasElement>(null);
  const [faces, setFaces] = useState<CompanionExpression[]>(
    cast.map(() => 'looking'),
  );
  useEffect(() => {
    const root = host.current!,
      surface = canvas.current!,
      ctx = surface.getContext('2d'),
      front = foreground.current,
      frontCtx = front?.getContext('2d') ?? undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const world = new PageCompanionWorld(
      reduced,
      Math.random,
      page === 'plaza' ? 'home' : page === 'play' ? 'workshop' : 'shared',
      event ?? 'bring-a-friend',
    );
    simulation.current = world;
    if (worldRef) worldRef.current = world;
    const travel = homeRef.current ? new HomeSproutTravel() : undefined;
    const nodes = [
      ...root.querySelectorAll<HTMLButtonElement>('.page-companion'),
    ];
    const replicaNodes = [
      ...root.querySelectorAll<HTMLElement>('.page-replica'),
    ];
    let raf = 0,
      last = 0,
      nextLayout = 0,
      dpr = 1,
      disposed = false;
    let expressions = cast.map<CompanionExpression>(() => 'looking');
    const orbit = { next: 7000, until: 0 };
    const resize = () => {
      const width = document.documentElement.clientWidth,
        height = innerHeight;
      const surfaces: PageSurface[] = collectPageSurfaces();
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
      const editing = !!document.activeElement?.matches(
        'input,textarea,[contenteditable="true"]',
      );
      root.style.display = modal || editing ? 'none' : '';
      if (!document.hidden && !modal && !editing) {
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
        if (homeRef.current)
          root.dataset.presence = world.isHolding
            ? 'held'
            : world.actors.some((a) => a.visible)
              ? 'outside'
              : 'inside';
        root.dataset.phase = world.phase;
        root.dataset.eventStage = world.eventStage ?? '';
        root.dataset.activeSkills = world.activeSkills.join(' ');
        let changed = false;
        for (const [i, node] of replicaNodes.entries()) {
          const replica = world.replicas[i];
          node.style.visibility = replica ? 'visible' : 'hidden';
          if (replica) {
            node.style.width = node.style.height = `${replica.size}px`;
            node.style.transform = `translate3d(${replica.x - replica.size / 2}px,${replica.y - replica.size / 2}px,0)`;
            node.dataset.entity = replica.id;
            syncCalculatorWeapon(
              node,
              replica.visualKey ?? replica,
              world.time,
            );
          }
        }
        const next = [...expressions];
        for (const [i, actor] of world.actors.entries()) {
          const node = nodes[i]!,
            b = actor.body;
          node.classList.toggle('is-hit', world.time < (actor.hitUntil ?? 0));
          node.style.visibility =
            actor.visible && world.time >= (actor.appearAt ?? 0)
              ? 'visible'
              : 'hidden';
          if (workshopRef.current)
            node.dataset.companionId = workshopRef.current.roster.get(
              actor.kind,
            ).id;
          node.style.width = node.style.height = `${actor.size}px`;
          node.style.transform = `translate3d(${b.x - actor.size / 2}px,${b.y - actor.size / 2}px,0) rotate(${b.angle}rad)`;
          if (actor.kind === 'calculator')
            syncCalculatorWeapon(node, b, world.time, b.angle);
          // Keep application buttons and text fields reachable even if an actor
          // happens to fly across them; the rest of the foreground is transparent.
          const under = document
            .elementsFromPoint(b.x, b.y)
            .find((e) => !root.contains(e));
          node.style.pointerEvents = under?.closest(
            'button,a,input,textarea,select,[contenteditable]',
          )
            ? 'none'
            : 'auto';
          if (expressions[i] !== actor.expression) {
            next[i] = actor.expression;
            changed = true;
          }
        }
        if (changed) {
          expressions = next;
          setFaces(next);
        }
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, surface.width / dpr, surface.height / dpr);
          if (frontCtx && front) {
            frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            frontCtx.clearRect(0, 0, front.width / dpr, front.height / dpr);
          }
          for (const tether of world.tethers) tether.paint(ctx, world.time);
          world.paintEvent(ctx, frontCtx);
          paintCompanionParticles(ctx, world.particles, dt * 1000);
          const leaf = world.actors.find((a) => a.kind === 'sprout');
          if (
            !reduced &&
            leaf?.visible &&
            !world.controllingSprout &&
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
      pointer = event.pointerId;
      movedAt = event.timeStamp;
      node.setPointerCapture(pointer);
      world.grab(cast[Number(node.dataset.actor)]!, {
        x: event.clientX,
        y: event.clientY,
      });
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
    root.addEventListener('pointerdown', down);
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
      simulation.current = null;
      if (worldRef) worldRef.current = null;
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('lostpointercapture', up);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', invalidateLayout, true);
      window.removeEventListener('blur', hidden);
      document.removeEventListener('visibilitychange', hidden);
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
      {(event === 'companion-battle' || event === 'calculator-ambush') && (
        <canvas
          className="page-combat-foreground"
          ref={foreground}
          aria-hidden="true"
        />
      )}
      {event === 'calculator-ambush' &&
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
    </div>,
    document.body,
  );
}
