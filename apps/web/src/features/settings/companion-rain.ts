import { StatementActivities } from './statement-activities';
import { desktopLayout } from '../../lib/desktop-layout';
import {
  collectibleCompanionKinds,
  companionSize,
  type CompanionKind,
} from '@snh/contracts/companions';
import { CometFlight } from '../companions/comet-behavior';
import type { CompanionParticle } from '../companions/companion-effects';
import { Physics, type Body, type PhysicsPoint } from '../game/core/physics.js';
import { pinRigidBody } from '../game/core/rigid-grip.js';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
  type SproutExcursion,
} from '../companions/sprout-behavior';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
  type CloudMotion,
} from '../companions/cloud-behavior';
import type { CompanionExpression } from '../companions/CompanionArt';
import {
  driveCompanionRoll,
  isRollingCompanion,
} from '../companions/companion-locomotion.js';
import {
  PageCardGeometry,
  walksOnCardTops,
} from '../companions/page-companions/card-geometry';
export const statementCompanionKinds: readonly CompanionKind[] =
  collectibleCompanionKinds;
export type RainActor = {
  kind: CompanionKind;
  body: Body;
  size: number;
  spawned: boolean;
  anchor?: PhysicsPoint;
  recoilUntil?: number;
  next: number;
  flight?: SproutExcursion;
  cloud?: CloudMotion;
  flying: boolean;
  expression: CompanionExpression;
  reactionUntil: number;
  reaction: CompanionExpression;
};
type Frame = {
  x: number;
  y: number;
  width: number;
  height: number;
};
type Grip = {
  body: Body;
  target: PhysicsPoint;
  local: PhysicsPoint;
  velocity: PhysicsPoint;
  movedAt: number;
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
/** A small adapter over the workshop's physics and shared companion behaviours. */
export class CompanionRain {
  readonly activities: StatementActivities;
  private readonly hasCalculator: boolean;
  readonly world = new Physics.World(1, 1);
  readonly actors: RainActor[];
  readonly particles: CompanionParticle[] = [];
  private cometFlight = new CometFlight();
  readonly grips = new Map<number, Grip>();
  private cards = new PageCardGeometry();
  private frame: Frame = { x: 0, y: 200, width: 1, height: 1 };
  private width = 1;
  private height = 1;
  private nextGathering = 5600;
  gathering = 0;
  gatheringAction: 'jump' | 'accent' = 'accent';
  time = 0;
  constructor(private random = Math.random) {
    this.activities = new StatementActivities(random);
    this.hasCalculator = random() < 0.75;
    this.world.gravity = 640;
    this.world.ceiling = -300;
    this.world.floorInset = -250;
    this.actors = statementCompanionKinds.map((kind, index) => ({
      kind,
      body: Physics.Body.circle(0, -100, companionSize(kind, 25), {
        bounce: 0.58,
        friction: 0.38,
        density: kind === 'pebble' ? 1.5 : 1,
      }),
      size: companionSize(kind, 68),
      spawned: false,
      next: 6000 + index * 600,
      cloud: kind === 'cloud' ? cloudMotion(0, 0) : undefined,
      flying: false,
      expression: 'surprised',
      reactionUntil: 0,
      reaction: 'happy',
    }));
    this.world.onImpact = (a, b, speed) => {
      if (speed < 30) return;
      for (const actor of this.actors)
        if (actor.cloud && (actor.body === a || actor.body === b))
          wakeCloud(actor.cloud, this.time);
    };
  }
  resize(width: number, height: number, frame: Frame) {
    const sx = width / this.width,
      sy = height / this.height;
    this.width = width;
    this.height = height;
    this.frame = frame;
    this.world.resize(width, height);
    this.cards.resize(width, height, [frame]);
    const baseSize =
      clamp(width * 0.052, 44, 76) * desktopLayout(width, height).scale;
    for (const actor of this.actors) {
      const size = companionSize(actor.kind, baseSize);
      actor.body.scale(size / actor.size);
      actor.size = size;
      if (actor.spawned) {
        actor.body.x = clamp(actor.body.x * sx, size / 2, width - size / 2);
        actor.body.y = clamp(actor.body.y * sy, -size * 2, height + size);
        // A resized frame must not swallow a companion.
        const b = actor.body,
          r = b.circle;
        if (
          walksOnCardTops(actor.kind) &&
          !this.activities.controlled.has(actor.kind) &&
          b.x + r > frame.x &&
          b.x - r < frame.x + frame.width &&
          b.y + r > frame.y &&
          b.y - r < frame.y + frame.height
        )
          b.y = frame.y - r - 2;
        actor.flight = undefined;
        actor.body.wake();
        actor.body.sync();
      }
    }
  }
  step(dt: number) {
    // Schedule entrances by visible elapsed time, even on a slow device.
    this.time += Math.min(dt, 0.25) * 1000;
    dt = Math.min(dt, 1 / 30);
    for (const grip of this.grips.values()) {
      if (this.time - grip.movedAt > 80) grip.velocity = { x: 0, y: 0 };
    }
    const frame = this.frame;
    if (this.activities.needsInitialPhoto(this.time))
      for (const id of this.grips.keys()) this.release(id, true);
    this.activities.step({
      actors: this.actors,
      width: this.width,
      height: this.height,
      time: this.time,
      dt,
      held: this.grips.size > 0,
      gravity: this.world.gravity,
      particles: this.particles,
    });
    if (!this.activities.kind && this.time >= this.nextGathering) {
      this.gathering++;
      this.gatheringAction = this.gathering % 2 ? 'jump' : 'accent';
      this.nextGathering = this.time + 6500 + this.random() * 3500;
      const expressions: CompanionExpression[] = [
        'excited',
        'happy',
        'wink',
        'glowing',
      ];
      for (const [index, actor] of this.actors.entries()) {
        if (
          !actor.spawned ||
          actor.kind === 'calculator' ||
          actor.cloud?.mode === 'sleep'
        )
          continue;
        actor.reaction =
          expressions[(index + this.gathering) % expressions.length]!;
        actor.reactionUntil = this.time + 1700;
        actor.expression = actor.reaction;
        const held = [...this.grips.values()].some(
          (grip) => grip.body === actor.body,
        );
        if (this.gatheringAction === 'jump' && !held) {
          actor.body.vy = -210 - actor.size * 0.7;
          actor.body.wake();
        }
      }
    }
    for (const [index, actor] of this.actors.entries()) {
      const b = actor.body;
      if (
        !actor.spawned &&
        (actor.kind !== 'calculator' || this.hasCalculator) &&
        this.time >= 100 + index * 290
      ) {
        actor.spawned = true;
        b.x =
          this.width / 2 +
          (this.random() - 0.5) * Math.min(170, this.width * 0.4);
        b.y = -actor.size;
        if (actor.kind === 'calculator') {
          const margin = actor.size * 0.7,
            side = Math.floor(this.random() * 2);
          const band = Math.min(this.width * 0.18, 150);
          const inset = margin + this.random() * Math.max(0, band - margin);
          b.x = side === 0 ? inset : this.width - inset;
          b.y = margin + this.random() * (this.height - margin * 2);
          actor.anchor = { x: b.x, y: b.y };
        }
        b.vx = actor.kind === 'calculator' ? 0 : (this.random() - 0.5) * 230;
        b.omega = actor.kind === 'calculator' ? 0 : (this.random() - 0.5) * 3;
        b.sync();
        this.world.add(b);
      }
      if (!actor.spawned) continue;
      if (b.y > this.height + actor.size) {
        // Keep the fall's horizontal position: the next entrance is directly above it.
        b.x = clamp(b.x, actor.size / 2, this.width - actor.size / 2);
        b.y = -actor.size;
        b.vy = 30;
        b.vx *= 0.25;
        b.wake();
        b.sync();
        actor.flight = undefined;
      }
      if ([...this.grips.values()].some((grip) => grip.body === b)) continue;
      if (this.activities.controlled.has(actor.kind)) continue;
      if (actor.kind === 'calculator') {
        actor.anchor ??= { x: b.x, y: b.y };
        const anchor = actor.anchor,
          blend = 1 - Math.exp(-dt * 5);
        b.vx += ((anchor.x - b.x) * 5 - b.vx) * blend;
        b.vy += ((anchor.y - b.y) * 5 - b.vy) * blend;
        b.vy -= this.world.gravity * dt;
        b.omega += (-b.angle * 8 - b.omega * 4) * dt;
        b.wake();
        actor.flying = true;
        actor.expression = 'unimpressed';
        continue;
      }
      actor.flying = false;
      actor.expression = 'idle';
      if (actor.kind === 'comet' && this.time > 4000) {
        actor.expression = this.cometFlight.update(
          b,
          actor.size,
          this.time,
          dt,
          {
            width: this.width,
            height: Math.max(140, frame.y),
            floor: Math.max(100, frame.y - actor.size / 2),
          },
          this.particles,
          this.random,
        );
        actor.flying = true;
      }
      if (this.time > actor.next && ['sprout', 'cloud'].includes(actor.kind)) {
        const space = {
          width: this.width,
          height: Math.max(140, frame.y * 1.7),
          floor: Math.max(100, frame.y - actor.size / 2),
          gravity: this.world.gravity,
        };
        if (actor.cloud) {
          chooseCloudMotion(
            actor.cloud,
            this.time,
            space.width,
            space.height,
            this.random,
          );
          actor.next = this.time + 6000;
        } else {
          actor.flight = chooseSproutExcursion(
            { ...b, w: actor.size },
            this.time,
            space,
            () => this.random() * 0.22,
          );
          actor.next = this.time + 14000 + this.random() * 10000;
        }
      }
      if (actor.flight) {
        const result = advanceSproutExcursion(actor.flight, b, this.time, dt, {
          width: this.width,
          height: frame.y,
          floor: frame.y - actor.size / 2,
          gravity: this.world.gravity,
        });
        if (result) {
          actor.flying = result.levitating;
          actor.expression = result.expression;
        } else actor.flight = undefined;
      }
      if (actor.cloud?.mode === 'sleep') {
        actor.expression = 'sleepy';
        actor.flying = true;
        b.vx *= Math.exp(-dt * 6);
        b.vy *= Math.exp(-dt * 6);
      }
      if (actor.cloud?.mode === 'float' && this.time > 6000) {
        const targetY = Math.min(
          actor.cloud.y || 85,
          frame.y - actor.size * 0.7,
        );
        b.wake();
        steerCloud(b, { x: actor.cloud.x, y: targetY }, this.time, dt);
        actor.flying = true;
        actor.expression = 'looking';
      }
      if (actor.flying) b.vy -= this.world.gravity * dt;
      if (this.time < actor.reactionUntil) actor.expression = actor.reaction;
      if (isRollingCompanion(actor.kind)) driveCompanionRoll(b, dt);
      else b.omega += (-b.angle * 4 - b.omega * 2) * dt;
      // Occasional small bounces keep the companions on the frame lively.
      if (
        !actor.flying &&
        b.y > frame.y - actor.size &&
        b.y < frame.y &&
        Math.abs(b.vy) < 12 &&
        this.random() < dt * 0.1
      ) {
        b.vy = -150;
        b.vx += (this.random() - 0.5) * 140;
        b.wake();
      }
    }
    for (let i = 0; i < 2; i++) {
      for (const actor of this.actors)
        if (actor.spawned) this.cards.before(actor.body);
      for (const grip of this.grips.values()) pinRigidBody(grip);
      this.world.step(dt / 2);
      for (const actor of this.actors)
        if (
          actor.spawned &&
          walksOnCardTops(actor.kind) &&
          !this.activities.controlled.has(actor.kind) &&
          ![...this.grips.values()].some((grip) => grip.body === actor.body)
        )
          this.cards.land(actor.body);
      for (const grip of this.grips.values()) pinRigidBody(grip);
    }
    this.activities.applyPoses(this.actors);
    const calculator = this.actors.find((a) => a.kind === 'calculator');
    if (
      calculator?.spawned &&
      !this.activities.controlled.has('calculator') &&
      ![...this.grips.values()].some((g) => g.body === calculator.body) &&
      this.time >= (calculator.recoilUntil ?? 0)
    ) {
      if (calculator.recoilUntil) {
        calculator.anchor = {
          x: clamp(
            calculator.body.x,
            calculator.size / 2,
            this.width - calculator.size / 2,
          ),
          y: clamp(
            calculator.body.y,
            calculator.size / 2,
            this.height - calculator.size / 2,
          ),
        };
        calculator.recoilUntil = undefined;
      }
      if (calculator.anchor)
        Object.assign(calculator.body, calculator.anchor, {
          vx: 0,
          vy: 0,
          angle: 0,
          omega: 0,
        });
      calculator.body.sync();
    }
  }
  grab(pointer: number, kind: CompanionKind, point: PhysicsPoint) {
    if (!this.activities.interrupt(this.actors, this.time)) return false;
    const actor = this.actors.find((a) => a.kind === kind)!;
    if (
      !actor.spawned ||
      [...this.grips.values()].some((g) => g.body === actor.body)
    )
      return;
    const b = actor.body,
      dx = point.x - b.x,
      dy = point.y - b.y;
    this.grips.set(pointer, {
      body: b,
      target: point,
      local: {
        x: dx * Math.cos(b.angle) + dy * Math.sin(b.angle),
        y: -dx * Math.sin(b.angle) + dy * Math.cos(b.angle),
      },
      velocity: { x: 0, y: 0 },
      movedAt: this.time,
    });
    actor.flight = undefined;
    actor.next = this.time + 4500;
    actor.expression = 'surprised';
    actor.reaction = 'surprised';
    actor.reactionUntil = this.time + 1200;
    if (actor.cloud) wakeCloud(actor.cloud, this.time);
    return true;
  }
  move(pointer: number, point: PhysicsPoint, elapsed: number) {
    const grip = this.grips.get(pointer);
    if (!grip) return;
    grip.movedAt = this.time;
    const dt = Math.max(0.008, elapsed / 1000);
    grip.velocity = {
      x: clamp((point.x - grip.target.x) / dt, -950, 950),
      y: clamp((point.y - grip.target.y) / dt, -950, 950),
    };
    grip.target = {
      x: clamp(point.x, 20, this.width - 20),
      y: clamp(point.y, 0, this.height),
    };
    pinRigidBody(grip);
  }
  dispose() {
    this.activities.dispose();
    this.grips.clear();
    this.world.clear();
    this.particles.length = 0;
  }
  release(pointer: number, cancelled = false) {
    const grip = this.grips.get(pointer);
    if (!grip) return;
    if (cancelled) grip.velocity = { x: 0, y: 0 };
    pinRigidBody(grip);
    this.grips.delete(pointer);
    const actor = this.actors.find((a) => a.body === grip.body)!;
    if (actor.kind === 'calculator')
      actor.anchor = { x: actor.body.x, y: actor.body.y };
    actor.reaction = 'happy';
    actor.reactionUntil = this.time + 1400;
  }
}
