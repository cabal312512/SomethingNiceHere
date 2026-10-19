import type { CompanionKind } from '@snh/contracts/companions';
import type { Body } from '../../game/core/physics.js';
import type { CompanionExpression } from '../CompanionArt';
import {
  emitCompanionBurst,
  paintSproutControl,
  paintSproutOrbit,
  type CompanionParticle,
} from '../companion-effects';
import type { PageActor, PageSurface } from './world';
import type { PagePoint } from './obstacles';
import { CometFlight } from '../comet-behavior';
import { emitCometTrail } from '../comet-effects';
import type { Combatant } from '../combat/model';

export type Frame = {
  time: number;
  dt: number;
  elapsed: number;
  width: number;
  height: number;
  layoutVersion: number;
  reduced: boolean;
  landing: PageSurface;
  actors: readonly PageActor[];
  held?: Body;
  particles: CompanionParticle[];
  random: () => number;
  randomPosition(size: number): PagePoint;
  pairSeat(span: number, height: number): PagePoint;
  project(point: PagePoint, size: number, kind?: CompanionKind): PagePoint;
  navigate?(
    identity: object,
    from: PagePoint,
    goal: PagePoint,
    size: number,
    kind?: CompanionKind,
  ): PagePoint;
  pose(actor: PageActor, x: number, y: number, face: CompanionExpression): void;
  carry(
    leader: PageActor,
    passenger: PageActor,
    length?: number,
    freeSwing?: boolean,
    floor?: number,
  ): void;
  span(leader: PageActor, passenger: PageActor, length: number): void;
};
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const ease = (n: number) => {
  const p = clamp(n);
  return p * p * (3 - 2 * p);
};
const mix = (a: number, b: number, p: number) => a + (b - a) * ease(p);
const actor = (f: Frame, kind: CompanionKind) =>
  f.actors.find((a) => a.kind === kind)!;

/** Authored movement stays here; reusable flight and particle capabilities stay shared. */
export interface AuthoredPageEvent {
  readonly stage: string;
  readonly offscreen: ReadonlySet<CompanionKind>;
  readonly cometDash: boolean;
  readonly finished: boolean;
  readonly completionPhase?: 'roam' | 'interrupted';
  readonly allowsEncounter?: boolean;
  readonly controllingSprout?: boolean;
  readonly ownsCometTrail?: boolean;
  readonly activeSkills?: readonly string[];
  readonly replicas?: readonly Combatant[];
  readonly cardPassThrough?: ReadonlySet<CompanionKind>;
  readonly passesGacha?: ReadonlySet<CompanionKind>;
  interact?(time: number, kind?: CompanionKind): void;
  step(frame: Frame): void;
  paint(
    ctx: CanvasRenderingContext2D,
    time: number,
    reduced: boolean,
    foreground?: CanvasRenderingContext2D,
  ): void;
  dispose?(): void;
}

const chaseCloudFaces = [
  'straining',
  'straining',
  'determined',
  'straining',
  'surprised',
  'dizzy',
] as const;

export class EndlessChase implements AuthoredPageEvent {
  stage = 'arriving';
  readonly offscreen = new Set<CompanionKind>();
  finished = false;
  readonly completionPhase = 'interrupted' as const;
  private interruptedAt?: number;
  interact(time: number) {
    this.interruptedAt ??= time;
  }
  readonly ownsCometTrail = true;
  cometDash = false;
  private flight = new CometFlight();
  private entered = new Set<CompanionKind>();
  private travel = 0;
  step(f: Frame) {
    if (this.interruptedAt !== undefined) {
      this.stage = 'surprised';
      this.cometDash = false;
      this.offscreen.clear();
      for (const a of f.actors)
        if (a.visible) {
          a.expression = 'surprised';
          a.reactionUntil = f.time + 200;
          if (a.body !== f.held) {
            a.body.vx = a.body.vy = 0;
            a.body.angle *= Math.exp(-f.dt * 6);
            a.body.sync();
          }
        }
      if (f.time - this.interruptedAt >= 850) {
        this.finished = true;
        this.stage = 'released';
      }
      return;
    }
    const star = actor(f, 'comet'),
      leaf = actor(f, 'sprout');
    const scale = f.width < 700 ? 0.55 : 1;
    this.travel += f.dt * (f.reduced ? 0.18 : 1);
    const p = this.travel;
    this.stage = f.time < 3200 ? 'arriving' : 'chasing';
    this.cometDash = !f.reduced && Math.sin(p * 0.8) > 0.7;
    for (const [i, a] of f.actors.entries()) {
      const delay = i * 700;
      a.visible = f.time >= delay;
      if (!a.visible) continue;
      if (!this.entered.has(a.kind)) {
        this.entered.add(a.kind);
        a.body.x = f.width * (0.5 + i * 0.035);
        a.body.y = -a.size;
        a.body.vx = 0;
        a.body.vy = 100 * scale;
      }
      const entering = f.time - delay < 2000;
      if (entering) this.offscreen.add(a.kind);
      else this.offscreen.delete(a.kind);
      if (a.body === f.held) continue;
      if (a === star && !entering) {
        const b = a.body;
        a.expression = this.flight.update(
          b,
          a.size,
          f.time,
          f.dt,
          {
            width: f.width,
            height: f.height,
            floor: f.height - a.size * 0.55,
            active: true,
            tempo: 2.6,
            project: (point) => f.project(point, a.size),
            navigate: f.navigate
              ? (from, goal) => f.navigate!(a.body, from, goal, a.size)
              : undefined,
          },
          f.particles,
          f.reduced,
          f.random,
        );
        b.x = clamp(b.x + b.vx * f.dt, a.size * 0.55, f.width - a.size * 0.55);
        b.y = clamp(b.y + b.vy * f.dt, a.size * 0.55, f.height - a.size * 0.55);
        b.angle +=
          (clamp(b.vx * 0.00012, -0.35, 0.35) - b.angle) *
          (1 - Math.exp(-f.dt * 10));
        b.sync();
        this.cometDash = true;
        continue;
      }
      // Three different responses make a real pursuit, rather than a rigid train.
      const target = entering
        ? { x: f.width * (0.5 + i * 0.035), y: f.height * 0.25 }
        : a === leaf
          ? {
              x: star.body.x + star.body.vx * 0.12,
              y: star.body.y + star.body.vy * 0.12,
            }
          : leaf.body;
      const b = a.body,
        waypoint =
          !entering && f.navigate ? f.navigate(b, b, target, a.size) : target,
        dx = waypoint.x - b.x,
        dy = waypoint.y - b.y;
      const distance = Math.hypot(dx, dy) || 1;
      const speed =
        (a === star
          ? this.cometDash
            ? 1800
            : 1300
          : a === leaf
            ? 1050
            : 220) *
        scale *
        (f.reduced ? 0.35 : 1);
      const desired = Math.min(speed, distance * 2.5);
      const response =
        1 - Math.exp(-f.dt * (a === star ? 5 : a === leaf ? 7 : 2.5));
      b.vx += ((dx / distance) * desired - b.vx) * response;
      b.vy += ((dy / distance) * desired - b.vy) * response;
      b.x += b.vx * f.dt;
      b.y += b.vy * f.dt;
      if (!entering) {
        b.x = clamp(b.x, a.size * 0.55, f.width - a.size * 0.55);
        b.y = clamp(b.y, a.size * 0.55, f.height - a.size * 0.55);
      }
      b.angle += (clamp(b.vx * 0.0003, -0.3, 0.3) - b.angle) * response;
      b.sync();
      if (a === star)
        emitCometTrail(
          f.particles,
          { ...b, w: a.size, h: a.size },
          f.time,
          f.dt * 1000,
          true,
          f.reduced,
        );
      a.expression =
        a.kind === 'cloud'
          ? entering
            ? 'looking'
            : chaseCloudFaces[
                Math.floor(f.time / 1200) % chaseCloudFaces.length
              ]!
          : a === star
            ? Math.sin(p) > 0
              ? 'excited'
              : 'happy'
            : 'flying';
      if (a.cloud) a.cloud.mode = 'float';
    }
  }
  paint() {}
}

const tugTiming = {
  arrival: 900,
  grab: 1100,
  whirl: 1650,
  settle: 6800,
  leaf: 4200,
  control: 4400,
  pull: 6800,
  snap: 11900,
  exit: 12250,
  end: 14050,
} as const;

/** Event-only snatch, violent orbit and elastic recoil; dragging still pauses the script. */
export class BrothersTug implements AuthoredPageEvent {
  private interruptedAt?: number;
  get allowsEncounter() {
    return this.interruptedAt !== undefined;
  }
  interact(time: number, kind?: CompanionKind) {
    if (kind === 'sprout' || kind === 'comet' || kind === 'pebble')
      this.interruptedAt ??= time;
  }
  readonly cardPassThrough = new Set<CompanionKind>(['pebble']);
  readonly passesGacha = new Set<CompanionKind>(['comet', 'sprout', 'pebble']);
  stage = 'brothers';
  readonly offscreen = new Set<CompanionKind>();
  cometDash = false;
  finished = false;
  private clock = 0;
  private paused = false;
  private returnTime = 0;
  private returnFrom = new Map<CompanionKind, PagePoint>();
  private pullFrom = new Map<CompanionKind, PagePoint>();
  private recoilFrom = new Map<CompanionKind, PagePoint>();
  private control?: PageActor;
  private leaf?: PageActor;
  private strength = 0;
  private orbit = { next: Number.POSITIVE_INFINITY, until: 0 };
  private nextCharge = 0;
  private broken = false;
  private snatched = false;
  private interceptPoint?: PagePoint;
  get controllingSprout() {
    return !!this.control;
  }
  step(f: Frame) {
    if (this.interruptedAt !== undefined) {
      this.stage = 'surprised';
      this.control = undefined;
      this.strength = 0;
      this.cometDash = false;
      this.offscreen.clear();
      for (const a of f.actors) {
        if (!a.visible || !['sprout', 'comet', 'pebble'].includes(a.kind))
          continue;
        a.expression = 'surprised';
        a.reactionUntil = f.time + 200;
        if (f.held !== a.body) {
          a.body.vx = a.body.vy = 0;
          a.body.angle *= Math.exp(-f.dt * 7);
          a.body.sync();
        }
      }
      if (f.time - this.interruptedAt >= 850) {
        this.finished = true;
        this.stage = 'released';
      }
      return;
    }
    if (f.held) {
      this.paused = true;
      return;
    }
    if (this.paused) {
      this.paused = false;
      this.returnTime = 900;
      this.returnFrom = new Map(
        f.actors.map((a) => [a.kind, { x: a.body.x, y: a.body.y }]),
      );
    }
    if (this.returnTime > 0)
      this.returnTime = Math.max(0, this.returnTime - f.elapsed * 1000);
    else this.clock += f.elapsed * 1000;
    const t = this.clock,
      w = f.width,
      h = f.height;
    const pebble = actor(f, 'pebble'),
      tide = actor(f, 'tide');
    const star = actor(f, 'comet'),
      leaf = actor(f, 'sprout');
    const size = pebble.size,
      cx = w * 0.5,
      cy = h * 0.45;
    const ground = clamp(f.landing.y - size * 0.48 - 4, size * 0.6, h - size);
    const bx = clamp(
      f.landing.x + f.landing.width * 0.47,
      size * 2,
      w - size * 3,
    );
    const place = (
      a: PageActor,
      x: number,
      y: number,
      face: CompanionExpression,
    ) => {
      const start = this.returnFrom.get(a.kind);
      if (start && this.returnTime > 0) {
        const p = 1 - this.returnTime / 900;
        x = mix(start.x, x, p);
        y = mix(start.y, y, p);
      }
      f.pose(a, x, y, face);
    };
    const timing = tugTiming;
    star.visible = t >= timing.arrival && t < timing.exit;
    leaf.visible = t >= timing.leaf && t < timing.exit;
    pebble.visible = t < timing.exit;
    tide.visible = true;
    this.control = undefined;
    this.strength = 0;
    this.cometDash = false;
    this.offscreen.clear();
    const hop =
      t >= timing.exit && t < timing.end
        ? Math.abs(Math.sin(((t - timing.exit) / 600) * Math.PI)) * size * 0.85
        : 0;
    place(
      tide,
      bx + size * 1.3,
      ground - hop,
      t < timing.grab || t >= timing.exit
        ? 'happy'
        : t > timing.pull
          ? 'surprised'
          : 'looking',
    );
    if (t < timing.grab) {
      this.stage = 'brothers';
      place(pebble, bx, ground, t < timing.arrival ? 'happy' : 'surprised');
      if (star.visible) {
        this.offscreen.add('comet');
        place(
          star,
          w +
            size * 2 +
            (bx - w - size * 2) *
              clamp((t - timing.arrival) / (timing.grab - timing.arrival)),
          ground - size * 1.4,
          'excited',
        );
        this.cometDash = true;
      }
      return;
    }
    if (t < timing.pull) {
      if (!this.snatched) {
        this.snatched = true;
        emitCompanionBurst(
          f.particles,
          bx,
          ground,
          '#d9c3ff',
          f.reduced ? 3 : 18,
          1.6,
          f.random,
        );
      }
      const settle = ease((t - 6300) / (timing.settle - 6300));
      const whirl = Math.max(0, (t - timing.whirl) / 1000);
      const turn = -Math.PI / 2 + whirl * 12 + Math.sin(whirl * 7) * 0.26;
      const motion = f.reduced ? 0.12 : 1;
      // Cross-fade fast loops, repeated cross-screen dashes and figure eights.
      // Each path is continuous; the switches do not teleport the carrier.
      let flightX = Math.sin(turn) * w * 0.26,
        flightY = Math.cos(turn) * h * 0.17;
      const dashBlend =
        ease((whirl - 1) / 0.22) * (1 - ease((whirl - 2.25) / 0.22)) +
        ease((whirl - 3.45) / 0.22);
      flightX += (Math.sin(whirl * 19) * w * 0.31 - flightX) * dashBlend;
      flightY += (Math.sin(whirl * 5) * h * 0.1 - flightY) * dashBlend;
      const eightBlend =
        ease((whirl - 2.45) / 0.2) * (1 - ease((whirl - 3.25) / 0.2));
      flightX += (Math.sin(whirl * 14) * w * 0.28 - flightX) * eightBlend;
      flightY += (Math.sin(whirl * 28) * h * 0.16 - flightY) * eightBlend;
      let x = cx + size * 1.7 * settle + flightX * (1 - settle) * motion;
      let y = cy + flightY * (1 - settle) * motion;
      if (t < timing.whirl) {
        this.stage = 'snatching';
        // Keep travelling left after contact, then bank into the first fast loop.
        const p = clamp((t - timing.grab) / (timing.whirl - timing.grab));
        const coast = 1 - (1 - p) ** 3;
        x = bx + (cx - w * 0.26 * motion - bx) * coast;
        y = ground - size * 1.4 + (cy - ground + size * 1.4) * coast;
      } else this.stage = t < timing.settle ? 'whirling' : 'intercept';
      this.cometDash = t < timing.settle;
      place(
        star,
        x,
        y,
        t < timing.control
          ? 'excited'
          : t < timing.control + 260
            ? 'surprised'
            : 'straining',
      );
      const swing = ease((t - timing.whirl) / 650) * (1 - settle);
      const length = Math.min(size * (0.94 + swing * 1.8), w * 0.18);
      f.carry(star, pebble, length, true);
      pebble.expression =
        t < timing.whirl || t >= timing.control ? 'surprised' : 'dizzy';
      if (t >= timing.whirl && t < timing.settle) {
        pebble.body.angle =
          Math.atan2(pebble.body.y - star.body.y, pebble.body.x - star.body.x) -
          Math.PI / 2;
        pebble.body.sync();
      }
      if (this.returnTime > 0)
        place(pebble, pebble.body.x, pebble.body.y, pebble.expression);
      if (leaf.visible) {
        if (!this.interceptPoint)
          this.interceptPoint = {
            x: clamp(pebble.body.x - size * 1.8, size * 1.5, w - size * 1.5),
            y: clamp(pebble.body.y, size * 1.5, h - size * 1.5),
          };
        const entry = clamp((t - timing.leaf) / 180);
        const response = 1 - Math.exp(-f.dt * 16);
        const targetX = clamp(pebble.body.x - size * 1.8, size, w - size);
        const targetY = clamp(pebble.body.y, size, h - size);
        if (entry < 1) this.offscreen.add('sprout');
        place(
          leaf,
          entry < 1
            ? -size * 2 +
                (this.interceptPoint.x + size * 2) * (1 - (1 - entry) ** 3)
            : leaf.body.x + (targetX - leaf.body.x) * response,
          entry < 1
            ? this.interceptPoint.y
            : leaf.body.y + (targetY - leaf.body.y) * response,
          t < timing.control ? 'determined' : 'straining',
        );
      }
      if (t > timing.control) {
        this.control = pebble;
        this.leaf = leaf;
        this.strength = ease((t - timing.control) / 160);
      }
      return;
    }
    if (t < timing.snap) {
      this.stage = 'pulling';
      if (!this.pullFrom.size)
        this.pullFrom = new Map(
          [star, leaf, pebble].map((a) => [
            a.kind,
            { x: a.body.x, y: a.body.y },
          ]),
        );
      const progress = clamp((t - timing.pull) / (timing.snap - timing.pull));
      const pull = ease(progress),
        settle = (t - timing.pull) / 700,
        yank = f.reduced
          ? 0
          : Math.sin(progress * Math.PI * 12) * Math.sin(progress * Math.PI),
        stretch = pull + yank * 0.055;
      for (const [a, x, y] of [
        [star, cx + size * 1.8 + w * 0.26 * stretch, cy - yank * size * 0.15],
        [
          leaf,
          cx - size * 1.8 - w * 0.26 * stretch,
          cy + size * 0.2 + yank * size * 0.15,
        ],
        [pebble, cx + yank * size * 0.55, cy + size * 0.25],
      ] as const) {
        const start = this.pullFrom.get(a.kind)!;
        place(
          a,
          mix(start.x, x, settle),
          mix(start.y, y, settle),
          a === pebble ? 'surprised' : 'straining',
        );
        // Authored rhythmic yanks, with continuous motion rather than random jitter.
        a.body.angle =
          a === leaf
            ? -0.18 - pull * 0.38 - yank * 0.08
            : a === star
              ? 0.18 + pull * 0.38 + yank * 0.08
              : yank * 0.2;
      }
      const distance = Math.hypot(
        star.body.x - star.size * 0.3 - pebble.body.x,
        star.body.y - pebble.body.y,
      );
      f.span(star, pebble, distance / (1 + pull * 0.16));
      this.control = pebble;
      this.leaf = leaf;
      this.strength = 1 + pull * 1.1;
      if (!f.reduced && f.time > this.nextCharge) {
        this.nextCharge = f.time + mix(450, 140, pull);
        for (const [a, color] of [
          [leaf, '#a0ffe0'],
          [star, '#d6bdff'],
        ] as const)
          emitCompanionBurst(
            f.particles,
            a.body.x,
            a.body.y,
            color,
            4 + Math.floor(pull * 6),
            0.6 + pull * 1.1,
            f.random,
          );
      }
      return;
    }
    if (!this.broken) {
      this.broken = true;
      this.recoilFrom = new Map(
        [star, leaf, pebble].map((a) => [a.kind, { x: a.body.x, y: a.body.y }]),
      );
      const count = f.reduced ? 5 : 42;
      for (const [a, color] of [
        [star, '#d5bdff'],
        [pebble, '#b6ffe1'],
      ] as const)
        emitCompanionBurst(
          f.particles,
          (a.body.x + cx) / 2,
          cy,
          color,
          count,
          2.5,
          f.random,
        );
    }
    if (t < timing.exit) {
      this.stage = 'snapped';
      this.cometDash = true;
      const p = clamp((t - timing.snap) / (timing.exit - timing.snap));
      // Release stored tension at once, with a fast initial kick and no slow launch.
      const recoil = 1 - (1 - p) ** 2;
      for (const a of [star, leaf, pebble]) {
        this.offscreen.add(a.kind);
        const start = this.recoilFrom.get(a.kind)!;
        const endX =
          a === star ? w * 1.35 : -w * 0.35 - (a === leaf ? size * 2 : 0);
        place(
          a,
          start.x + (endX - start.x) * recoil,
          start.y,
          a === pebble ? 'surprised' : 'scared',
        );
      }
      return;
    }
    this.stage = t < timing.end ? 'celebrating' : 'finished';
    this.finished = t >= timing.end;
  }
  paint(ctx: CanvasRenderingContext2D, time: number, reduced: boolean) {
    if (!this.control || !this.leaf || this.strength <= 0) return;
    const b = this.control.body,
      leaf = this.leaf,
      scale = 1 + Math.max(0, this.strength - 1) * 0.45;
    paintSproutControl(
      ctx,
      { ...b, w: this.control.size * scale, h: this.control.size * scale },
      time,
      Math.min(1, this.strength),
      reduced,
    );
    if (!reduced) {
      this.orbit.until = time + 700;
      paintSproutOrbit(
        ctx,
        { ...leaf.body, w: leaf.size * scale, h: leaf.size * scale },
        time,
        this.orbit,
      );
    }
  }
}
