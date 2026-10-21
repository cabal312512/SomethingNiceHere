import { PhotoConstellation, photoMagicTiming } from './photo-constellation';
import { emitCompanionFlourish } from '../companions/companion-flourishes';
import { emitCalculatorArrivalPulse } from '../companions/calculator-effects';
import {
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { EntityDamage } from '../entities/damage';
import {
  CompanionCombat,
  type Combatant,
  type CombatPoint,
} from '../companions/companion-combat';
import { paintCompanionCombat } from '../companions/companion-combat-paint';
import { emitCometTrail } from '../companions/comet-effects';
import {
  paintSproutControl,
  emitCompanionAccent,
  type CompanionParticle,
} from '../companions/companion-effects';
import type { RainActor } from './companion-rain';
import type { CompanionExpression } from '../companions/CompanionArt';

type Frame = {
  actors: readonly RainActor[];
  width: number;
  height: number;
  time: number;
  dt: number;
  held: boolean;
  gravity?: number;
  particles: CompanionParticle[];
};
type Activity = {
  kind: 'photo' | 'chase' | 'dash';
  start: number;
  from: Map<CompanionKind, CombatPoint>;
  waved: boolean;
  beats: number;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
export const statementActivityTiming = {
  firstPhoto: 5000,
  approach: photoMagicTiming.gatherStart + photoMagicTiming.gatherDuration,
  pose: 4000,
  charge: 1100,
  scatter: 1600,
  photoCooldown: 15000,
} as const;

/** Authored activities own temporary poses; rain physics owns all other motion. */
export class StatementActivities {
  readonly constellation = new PhotoConstellation();
  readonly vitality = new EntityDamage(false);
  combat = new CompanionCombat(this.vitality);
  readonly controlled = new Set<CompanionKind>();
  private readonly poses = new Map<CompanionKind, CombatPoint>();
  private activity?: Activity;
  private nextCheck = 9000;
  private initialPhoto = false;
  private photoAfter = 0;
  private readonly contactRatios = new Map<CompanionKind, number>();
  private lastFrame?: Frame;
  constructor(private random: () => number = Math.random) {}
  needsInitialPhoto(now: number) {
    return !this.initialPhoto && now >= statementActivityTiming.firstPhoto;
  }
  get kind() {
    return this.activity?.kind;
  }
  get locked() {
    return this.kind === 'photo';
  }
  private sample(a: RainActor): Combatant {
    return {
      kind: a.kind,
      id: a.kind,
      visualKey: a.body,
      x: a.body.x,
      y: a.body.y,
      vx: a.body.vx,
      vy: a.body.vy,
      size: a.size,
      team: a.kind === 'comet' ? 1 : 0,
    };
  }
  start(kind: Activity['kind'], f: Frame) {
    if (
      this.activity ||
      f.held ||
      !f.actors.every((a) => a.spawned || a.kind === 'calculator') ||
      (kind === 'photo' && f.time < this.photoAfter)
    )
      return false;
    if (
      kind === 'dash' &&
      !f.actors.some((a) => a.kind === 'calculator' && a.spawned)
    )
      return false;
    this.activity = {
      kind,
      start: f.time,
      from: new Map(
        f.actors.map((a) => [a.kind, { x: a.body.x, y: a.body.y }]),
      ),
      waved: false,
      beats: 0,
    };
    for (const a of f.actors) {
      if (
        kind === 'photo' ||
        a.kind === 'comet' ||
        (kind === 'chase' && a.kind === 'sprout')
      ) {
        a.flight = undefined;
        a.next = Infinity;
      }
    }
    if (kind === 'photo') {
      this.initialPhoto = true;
      this.constellation.clear();
    }
    if (kind === 'photo')
      for (const a of f.actors) {
        this.contactRatios.set(a.kind, a.body.circle / a.size);
        a.body.circle = a.size * 0.46;
        a.body.sync();
      }
    if (kind === 'dash') {
      const star = f.actors.find((a) => a.kind === 'comet')!,
        calc = f.actors.find((a) => a.kind === 'calculator')!;
      this.combat.request(
        'dash',
        this.sample(star),
        this.sample(calc),
        f.time,
        this.random,
      );
    }
    return true;
  }
  interrupt(actors: readonly RainActor[], now: number) {
    if (this.locked) return false;
    if (this.activity) this.finish(actors, now);
    return true;
  }
  private finish(actors: readonly RainActor[], now: number) {
    if (this.locked)
      this.photoAfter = now + statementActivityTiming.photoCooldown;
    for (const a of actors) {
      const ratio = this.contactRatios.get(a.kind);
      if (ratio !== undefined) {
        a.body.circle = a.size * ratio;
        a.body.sync();
      }
      if (!this.controlled.has(a.kind)) continue;
      a.flight = undefined;
      a.next = now + 3000 + this.random() * 4000;
      if (a.cloud) {
        a.cloud.mode = 'float';
        a.cloud.x = a.body.x;
        a.cloud.y = a.body.y;
      }
    }
    this.constellation.clear();
    this.contactRatios.clear();
    this.activity = undefined;
    this.controlled.clear();
    this.poses.clear();
    this.combat.stop();
    this.combat = new CompanionCombat(this.vitality);
    this.nextCheck = now + 4500 + this.random() * 3500;
  }
  private place(
    a: RainActor,
    point: CombatPoint,
    f: Frame,
    face: CompanionExpression,
  ) {
    this.controlled.add(a.kind);
    this.poses.set(a.kind, point);
    a.body.vx = (point.x - a.body.x) / Math.max(0.008, f.dt);
    a.body.vy = (point.y - a.body.y) / Math.max(0.008, f.dt);
    a.body.x = point.x;
    a.body.y = point.y;
    a.body.angle *= Math.exp(-f.dt * 8);
    a.body.omega = 0;
    a.body.sync();
    a.expression = face;
    a.flying = defaultFlyingCompanions.includes(a.kind) || this.locked;
  }
  step(f: Frame) {
    this.lastFrame = f;
    this.poses.clear();
    this.controlled.clear();
    for (const a of f.actors) {
      this.vitality.ensure(a.kind, a.kind);
      this.vitality.statuses.grantInvulnerability(a.kind, 'statement-scene');
    }
    if (!this.activity && this.needsInitialPhoto(f.time) && !f.held)
      this.start('photo', f);
    if (!this.activity && f.time >= this.nextCheck && !f.held) {
      this.nextCheck = f.time + 5000;
      const roll = this.random();
      if (roll < 0.36 && f.time >= this.photoAfter) this.start('photo', f);
      else if (roll < 0.62) this.start('chase', f);
      else if (roll < 0.73) this.start('dash', f);
    }
    const activity = this.activity;
    if (!activity) return;
    const age = f.time - activity.start;
    if (activity.kind === 'photo') {
      const t = statementActivityTiming;
      const charging = age >= t.approach + t.pose;
      for (const [index, a] of f.actors.entries()) {
        if (!a.spawned) continue;
        if (age < photoMagicTiming.gatherStart && a.kind !== 'sprout') continue;
        if (
          a.kind === 'sprout' &&
          age < photoMagicTiming.casterArrival + photoMagicTiming.launchSpan
        ) {
          const from = activity.from.get(a.kind)!;
          const progress = ease(age / photoMagicTiming.casterArrival);
          this.place(
            a,
            {
              x:
                from.x +
                (f.width * 0.5 - Math.min(240, f.width * 0.32) - from.x) *
                  progress,
              y: from.y + (f.height * 0.48 - from.y) * progress,
            },
            f,
            'glowing',
          );
          continue;
        }
        this.controlled.add(a.kind);
        if (age < t.approach + t.pose + t.charge) {
          const b = a.body,
            phase = index * 2.399;
          const outer = a.kind === 'calculator';
          const side =
            (a.anchor?.x ?? activity.from.get(a.kind)?.x ?? 0) < f.width / 2
              ? -1
              : 1;
          const x =
            f.width * 0.5 +
            (outer
              ? side * Math.min(f.width * 0.38, 210)
              : Math.sin(age * 0.0023 + phase) * 11);
          const y =
            f.height * 0.5 + (outer ? 0 : Math.cos(age * 0.0028 + phase) * 9);
          const cap = f.width < 540 ? 210 : 320,
            response = 1 - Math.exp(-f.dt * 4.2);
          b.vx += (clamp((x - b.x) * 1.6, -cap, cap) - b.vx) * response;
          b.vy += (clamp((y - b.y) * 1.6, -cap, cap) - b.vy) * response;
          b.vy -= (f.gravity ?? 640) * f.dt;
          b.angle +=
            (clamp(b.vx * 0.0008, -0.16, 0.16) - b.angle) *
            (1 - Math.exp(-f.dt * 7));
          b.omega = 0;
          b.wake();
          a.flying = true;
          const faces: CompanionExpression[] = [
            'happy',
            'content',
            'wink',
            'excited',
          ];
          a.expression = outer
            ? 'unimpressed'
            : charging
              ? a.kind === 'comet'
                ? 'twinkle'
                : 'surprised'
              : faces[(index + Math.floor(age / 850)) % faces.length]!;
        }
      }
      const caster = f.actors.find((a) => a.kind === 'sprout')!;
      this.constellation.step({
        time: f.time,
        dt: f.dt,
        start: activity.start,
        width: f.width,
        height: f.height,
        caster: { x: caster.body.x, y: caster.body.y, size: caster.size },
      });
      // Two shared beats, never the ordinary jump/activity scheduler.
      while (
        activity.beats < 2 &&
        age >= t.approach + 900 + activity.beats * 1500
      ) {
        for (const a of f.actors) {
          if (!a.spawned) continue;
          const sample = {
            x: a.body.x,
            y: a.body.y,
            w: a.size * 1.5,
            h: a.size * 1.5,
          };
          if (a.kind === 'calculator')
            emitCalculatorArrivalPulse(f.particles, sample, this.random);
          else {
            emitCompanionFlourish(
              f.particles,
              a.kind,
              sample,
              1.3,
              this.random,
            );
            emitCompanionAccent(f.particles, a.kind, sample, 2.2, this.random);
          }
        }
        activity.beats++;
      }
      if (age >= t.approach + t.pose + t.charge && !activity.waved) {
        const star = f.actors.find((a) => a.kind === 'comet')!;
        this.combat.releaseWave(
          this.sample(star),
          f.time,
          f.actors.map((a) => this.sample(a)),
          f,
        );
        this.constellation.explode(f.time);
        activity.waved = true;
      }
      if (activity.waved)
        for (const a of f.actors)
          if (a.spawned) {
            a.expression =
              a.kind === 'calculator'
                ? 'unimpressed'
                : a.kind === 'comet'
                  ? 'twinkle'
                  : 'surprised';
          }
      if (age > t.approach + t.pose + t.charge + t.scatter)
        this.finish(f.actors, f.time);
    } else if (activity.kind === 'chase') {
      for (const [i, kind] of (['comet', 'sprout'] as const).entries()) {
        const a = f.actors.find((a) => a.kind === kind)!;
        const phase = age / 1150 - i * 0.4;
        const target = {
          x:
            f.width * 0.5 +
            Math.sin(phase) * Math.max(0, f.width * 0.5 - a.size),
          y:
            f.height * 0.45 +
            Math.sin(phase * 1.7) * Math.max(0, f.height * 0.35 - a.size),
        };
        const from = activity.from.get(kind)!,
          blend = ease(age / 1000);
        this.place(
          a,
          {
            x: from.x + (target.x - from.x) * blend,
            y: from.y + (target.y - from.y) * blend,
          },
          f,
          Math.floor(age / 650) % 3 ? 'excited' : 'wink',
        );
      }
      if (age > 8500) this.finish(f.actors, f.time);
    } else {
      this.controlled.add('comet');
      if (age > 1100) this.finish(f.actors, f.time);
    }
    const samples = f.actors
      .filter((a) => a.spawned)
      .map((a) => this.sample(a));
    this.combat.step(f.dt, f.time, samples, f.particles, this.random, {
      width: f.width,
      height: f.height,
    });
    for (const a of f.actors) {
      const sample = samples.find((s) => s.kind === a.kind);
      if (activity.kind === 'dash' && a.kind === 'comet' && sample)
        this.place(a, sample, f, 'excited');
      const impulse = this.combat.takeImpulse(a.kind);
      if (impulse) {
        if (a.kind === 'calculator') a.recoilUntil = f.time + 900;
        a.body.vx += impulse.x;
        a.body.vy += impulse.y;
        a.body.wake();
      }
      if (this.controlled.has(a.kind) && a.kind === 'comet')
        emitCometTrail(
          f.particles,
          { ...a.body, w: a.size, h: a.size },
          f.time,
          f.dt * 1000,
          activity.kind === 'dash',
        );
    }
  }
  applyPoses(actors: readonly RainActor[]) {
    for (const a of actors) {
      const point = this.poses.get(a.kind);
      if (point) {
        a.body.x = point.x;
        a.body.y = point.y;
        a.body.sync();
      }
    }
  }
  paint(ctx: CanvasRenderingContext2D) {
    const f = this.lastFrame;
    if (!f) return;
    paintCompanionCombat(ctx, this.combat, f.time, f.width, f.height);
    const a = this.activity;
    if (!a || a.kind !== 'photo') return;
    const age = f.time - a.start;
    this.constellation.paint(ctx);
    for (const actor of f.actors) {
      if (!actor.spawned) continue;
      if (
        age >= photoMagicTiming.gatherStart &&
        age < statementActivityTiming.approach &&
        !defaultFlyingCompanions.includes(actor.kind)
      )
        paintSproutControl(
          ctx,
          { ...actor.body, w: actor.size, h: actor.size },
          f.time,
          1.5,
        );
    }
  }
  dispose() {
    this.constellation.clear();
    this.combat.stop();
    this.vitality.clear();
    this.controlled.clear();
    this.poses.clear();
    this.activity = undefined;
    this.lastFrame = undefined;
  }
}
