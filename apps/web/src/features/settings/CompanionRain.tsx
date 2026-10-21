import { useEffect, useRef, useState, type RefObject } from 'react';
import { companionCatalog } from '@snh/contracts/companions';
import {
  CompanionArt,
  type CompanionExpression,
} from '../companions/CompanionArt';
import {
  emitCompanionAccent,
  emitSproutTrail,
  paintCompanionParticles,
  paintSproutOrbit,
  CompanionFlourishes,
} from '../companions/companion-effects';
import { CompanionRain, statementCompanionKinds } from './companion-rain';
export function StatementCompanions({
  frame,
}: {
  frame: RefObject<HTMLDivElement | null>;
}) {
  return <StatementCompanionLayer frame={frame} />;
}
function StatementCompanionLayer({
  frame,
}: {
  frame: RefObject<HTMLDivElement | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [faces, setFaces] = useState<
    Partial<Record<string, CompanionExpression>>
  >({});
  useEffect(() => {
    const root = host.current!,
      surface = canvas.current!,
      panel = frame.current!;
    const simulation = new CompanionRain();
    // The shared flight emitter updates its live ribbon in place. Keep the
    // same buffer for simulation and painting so its path survives each frame.
    const particles = simulation.particles;
    const ctx = surface.getContext('2d');
    const sprites = [
      ...root.querySelectorAll<HTMLButtonElement>('.statement-companion'),
    ];
    let last = 0,
      raf = 0,
      dpr = 1,
      disposed = false;
    let gathering = 0;
    const orbit = { next: 0, until: 0 };
    const flourishes = new CompanionFlourishes();
    let expressions: Partial<Record<string, CompanionExpression>> = {};
    const resize = () => {
      const r = root.getBoundingClientRect(),
        box = panel.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      surface.width = Math.round(r.width * dpr);
      surface.height = Math.round(r.height * dpr);
      simulation.resize(r.width, r.height, {
        x: box.x - r.x,
        y: box.y - r.y,
        width: box.width,
        height: box.height,
      });
    };
    const update = (time: number) => {
      if (disposed) return;
      if (!document.hidden) {
        const elapsed = last ? Math.min((time - last) / 1000, 0.25) : 1 / 60;
        const dt = Math.min(elapsed, 1 / 30);
        simulation.step(elapsed);
        const celebrate = simulation.gathering !== gathering;
        gathering = simulation.gathering;
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, surface.width / dpr, surface.height / dpr);
        }
        let facesChanged = false;
        const nextExpressions = { ...expressions };
        for (const [i, actor] of simulation.actors.entries()) {
          const sprite = sprites[i]!,
            b = actor.body;
          sprite.style.visibility = actor.spawned ? 'visible' : 'hidden';
          sprite.style.width = sprite.style.height = `${actor.size}px`;
          sprite.style.transform = `translate(${b.x - actor.size / 2}px,${b.y - actor.size / 2}px) rotate(${b.angle}rad)`;
          if (actor.spawned && actor.expression !== 'sleepy')
            flourishes.update(
              particles,
              b,
              actor.kind,
              {
                x: b.x,
                y: b.y,
                w: actor.size,
                h: actor.size,
                flying: actor.flying,
                expression: actor.expression,
                vx: b.vx,
                vy: b.vy,
              },
              simulation.time,
            );
          if (celebrate && actor.spawned)
            emitCompanionAccent(
              particles,
              actor.kind,
              { x: b.x, y: b.y, w: actor.size, h: actor.size },
              simulation.gatheringAction === 'accent' ? 1.1 : 0.6,
            );
          if (expressions[actor.kind] !== actor.expression) {
            nextExpressions[actor.kind] = actor.expression;
            facesChanged = true;
          }
          if (actor.spawned && actor.flying) {
            const sample = {
              x: b.x,
              y: b.y,
              w: actor.size,
              h: actor.size,
              vx: b.vx,
              vy: b.vy,
              expression: actor.expression,
            };
            if (actor.kind === 'sprout') {
              emitSproutTrail(
                particles,
                sample,
                simulation.time,
                dt * 1000,
                false,
              );
              if (ctx) paintSproutOrbit(ctx, sample, simulation.time, orbit);
            } else if (actor.kind !== 'comet' && Math.random() < dt * 3)
              emitCompanionAccent(particles, actor.kind, sample, 0.6);
          }
        }
        if (facesChanged) {
          expressions = nextExpressions;
          setFaces(nextExpressions);
        }
        if (ctx) simulation.activities.paint(ctx);
        const activity = simulation.activities.kind ?? 'idle';
        if (root.dataset.activity !== activity) {
          root.dataset.activity = activity;
          panel
            .querySelector('.dialog-body')
            ?.toggleAttribute('inert', activity === 'photo');
        }
        paintCompanionParticles(ctx, particles, dt * 1000);
        if (particles.length > 180) particles.splice(0, particles.length - 180);
      }
      last = time;
      raf = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    observer.observe(panel);
    panel.addEventListener('animationend', resize);
    window.addEventListener('resize', resize);
    const visibility = () => {
      last = 0;
      for (const id of simulation.grips.keys()) simulation.release(id, true);
    };
    document.addEventListener('visibilitychange', visibility);
    const pointers = new Map<number, number>();
    const point = (event: PointerEvent) => {
      const r = root.getBoundingClientRect();
      return { x: event.clientX - r.left, y: event.clientY - r.top };
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const sprite = (event.target as Element).closest<HTMLButtonElement>(
        '.statement-companion',
      );
      if (!sprite) return;
      const actor = simulation.actors[Number(sprite.dataset.actor)]!;
      if (!simulation.grab(event.pointerId, actor.kind, point(event))) return;
      event.preventDefault();
      sprite.focus({ preventScroll: true });
      sprite.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, event.timeStamp);
      emitCompanionAccent(
        particles,
        actor.kind,
        { x: actor.body.x, y: actor.body.y, w: actor.size, h: actor.size },
        0.7,
      );
    };
    const move = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      simulation.move(
        event.pointerId,
        point(event),
        event.timeStamp - pointers.get(event.pointerId)!,
      );
      pointers.set(event.pointerId, event.timeStamp);
    };
    const up = (event: PointerEvent) => {
      simulation.release(event.pointerId, event.type !== 'pointerup');
      pointers.delete(event.pointerId);
    };
    const key = (event: KeyboardEvent) => {
      const sprite = (event.target as Element).closest<HTMLButtonElement>(
        '.statement-companion',
      );
      if (
        !sprite ||
        ![
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          ' ',
          'Enter',
        ].includes(event.key)
      )
        return;
      event.preventDefault();
      if (simulation.activities.locked) return;
      const actor = simulation.actors[Number(sprite.dataset.actor)]!;
      actor.body.impulse(
        event.key === 'ArrowLeft'
          ? -actor.body.mass * 130
          : event.key === 'ArrowRight'
            ? actor.body.mass * 130
            : 0,
        actor.body.mass * (event.key === 'ArrowDown' ? 160 : -210),
      );
      actor.reactionUntil = simulation.time + 1200;
    };
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('lostpointercapture', up);
    root.addEventListener('keydown', key);
    resize();
    raf = requestAnimationFrame(update);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      panel.removeEventListener('animationend', resize);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('lostpointercapture', up);
      root.removeEventListener('keydown', key);
      panel.querySelector('.dialog-body')?.removeAttribute('inert');
      simulation.dispose();
    };
  }, [frame]);
  return (
    <div className="statement-companions" ref={host}>
      <canvas ref={canvas} aria-hidden="true" />
      {statementCompanionKinds.map((kind, index) => (
        <button
          type="button"
          key={kind}
          data-actor={index}
          data-kind={kind}
          className="statement-companion"
          aria-label={companionCatalog[kind].name}
        >
          <CompanionArt kind={kind} expression={faces[kind] ?? 'surprised'} />
        </button>
      ))}
    </div>
  );
}
