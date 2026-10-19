import type { CompanionKind } from '@snh/contracts/companions';
import type { Body } from '../game/core/physics.js';
import type { CompanionExpression } from './companion-expressions';

type GroundActor = {
  kind: CompanionKind;
  body: Body;
  size: number;
  expression: CompanionExpression;
};
type GroundPlan = {
  next: number;
  face: CompanionExpression;
  faceUntil: number;
};
const profiles = {
  lantern: { hop: 175, speed: 130, pause: 750, face: 'happy' },
  moss: { hop: 100, speed: 65, pause: 1800, face: 'determined' },
  ember: { hop: 230, speed: 155, pause: 650, face: 'excited' },
  plum: { hop: 145, speed: 90, pause: 1350, face: 'shy' },
} as const;
const restingFaces: readonly CompanionExpression[] = [
  'idle',
  'content',
  'looking',
  'wink',
];

/** Independent ground decisions. Pair relationships never impose a shared movement target. */
export class GroundCompanionMotion {
  private plans = new WeakMap<Body, GroundPlan>();
  reset(body: Body) {
    this.plans.delete(body);
  }
  /** Fear changes the destination and expression, while the owning physics world keeps landings real. */
  evade(
    actor: GroundActor,
    threat: { x: number },
    now: number,
    dt: number,
    width: number,
    grounded: boolean,
    reduced: boolean,
    random: () => number,
  ) {
    const b = actor.body;
    let plan = this.plans.get(b);
    if (!plan) {
      plan = { next: now, face: 'scared', faceUntil: 0 };
      this.plans.set(b, plan);
    }
    const profile =
      profiles[actor.kind as keyof typeof profiles] ?? profiles.plum;
    let direction = b.x < threat.x ? -1 : 1;
    if (b.x < actor.size * 1.4) direction = 1;
    if (b.x > width - actor.size * 1.4) direction = -1;
    const rolling = actor.kind === 'pebble' || actor.kind === 'tide';
    if (grounded && now >= plan.next) {
      const scale = actor.size / 48;
      b.vx = direction * profile.speed * scale * (1 + random() * 0.35);
      if (!reduced && !rolling)
        b.vy = -profile.hop * scale * (0.8 + random() * 0.25);
      plan.next = now + profile.pause * 0.7 + random() * 1100;
    }
    b.vx *= Math.exp(-dt * (rolling ? 1.2 : grounded ? 9 : 0.25));
    b.omega +=
      ((rolling ? b.vx / Math.max(12, b.circle) : -b.angle * 7) -
        b.omega * (rolling ? 1 : 3)) *
      dt;
    actor.expression = 'scared';
    b.wake();
  }
  step(
    actor: GroundActor,
    now: number,
    dt: number,
    width: number,
    grounded: boolean,
    reduced: boolean,
    random: () => number,
  ) {
    const b = actor.body;
    let plan = this.plans.get(b);
    if (!plan) {
      plan = { next: now + 250 + random() * 650, face: 'idle', faceUntil: 0 };
      this.plans.set(b, plan);
    }
    const profile =
      profiles[actor.kind as keyof typeof profiles] ?? profiles.plum;
    let jumped = false;
    if (grounded && now >= plan.next) {
      const choice = random();
      plan.next = now + profile.pause + random() * 1500;
      if (choice < 0.42 || reduced) {
        plan.face =
          restingFaces[
            Math.min(
              restingFaces.length - 1,
              Math.floor(random() * restingFaces.length),
            )
          ]!;
      } else {
        const scale = actor.size / 48,
          destination =
            actor.size + random() * Math.max(1, width - actor.size * 2),
          direction = Math.sign(destination - b.x);
        b.vy = -profile.hop * scale * (0.85 + random() * 0.3);
        b.vx = direction * profile.speed * scale * (0.5 + random() * 0.5);
        plan.face = profile.face;
        plan.faceUntil = now + 500;
        jumped = true;
      }
    }
    // Landings stop the stride; there is no attraction or constant ground sliding.
    b.vx *= Math.exp(-dt * (grounded ? 12 : 0.35));
    b.omega += (-b.angle * 7 - b.omega * 3) * dt;
    if (
      grounded &&
      !jumped &&
      now >= plan.faceUntil &&
      plan.face === profile.face
    )
      plan.face = 'idle';
    actor.expression = plan.face;
    b.wake();
  }
}
