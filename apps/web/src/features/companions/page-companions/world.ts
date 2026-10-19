import { hoverCalculator } from '../calculator-behavior';
import { calculatorReaction } from '../calculator-reaction';
import { Physics, type Body } from '../../game/core/physics.js';
import { pinRigidBody } from '../../game/core/rigid-grip.js';
import type { CompanionKind } from '@snh/contracts/companions';
import {
  defaultFlyingCompanions,
  companionCatalog,
  companionSize,
} from '@snh/contracts/companions';
import { CompanionRope } from '../companion-rope';
import {
  pageEventCasts,
  pageEventDisplayCasts,
  pageEncounterEvents,
  type PageEventId,
} from './event-selection';
import type { AuthoredPageEvent } from './authored-events';
import { createPageEvent } from './event-factory';
import {
  PageCardGeometry,
  walksOnCardTops,
  type PageSurface,
} from './card-geometry';
import { GroundCompanionMotion } from '../ground-behavior';
export type { PageSurface } from './card-geometry';
import type { CompanionExpression } from '../CompanionArt';
import { CometFlight } from '../comet-behavior';
import { emitCometTrail } from '../comet-effects';
import { emitCompanionTransfer } from '../companion-transfer';
import type { PagePoint } from './obstacles';
import type {
  WorkshopCompanionRoster,
  CompanionInstance,
} from '../../game/workshop-companion-roster';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
  redirectCloudFlight,
  type CloudMotion,
} from '../cloud-behavior';
import {
  CompanionFlourishes,
  emitCompanionAccent,
  emitSproutTrail,
  type CompanionParticle,
} from '../companion-effects';
import { PageEncounter, type EncounterFrame } from './page-encounter';
import type { CompanionContact } from '../companion-contact';

export const workshopPageCast = [
  'sprout',
  'cloud',
  'comet',
  'calculator',
] as const;
export const homePageCast = ['sprout', 'calculator'] as const;
type Plan = {
  mode: 'tour' | 'loop' | 'hover' | 'perimeter';
  until: number;
  next: number;
  x: number;
  y: number;
  phase: number;
};
export type PageActor = {
  kind: CompanionKind;
  body: Body;
  size: number;
  visible: boolean;
  expression: CompanionExpression;
  plan?: Plan;
  reactionUntil: number;
  appearAt?: number;
  instance?: CompanionInstance;
  cloud?: CloudMotion;
  hitUntil?: number;
  contact?: CompanionContact;
};
type Grip = {
  body: Body;
  target: { x: number; y: number };
  local: { x: number; y: number };
  velocity: { x: number; y: number };
  movedAt: number;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Preserve the flying cohort's body collision group. Card support is a separate policy.
const cardFlightGroup = 913;

/** Shared page actors, interaction and rendering; authored scripts own only direction. */
export class PageCompanionWorld {
  readonly physics = new Physics.World(1, 1);
  readonly actors: PageActor[];
  readonly particles: CompanionParticle[] = [];
  readonly cast: readonly CompanionKind[];
  private cards = new PageCardGeometry();
  private walkers = new GroundCompanionMotion();
  private workshop = false;
  private transferFollowers: {
    kind: CompanionKind;
    until: number;
    point: PagePoint;
    particles: CompanionParticle[];
  }[] = [];
  private locateInside?: (kind: CompanionKind) => PagePoint | undefined;
  private landing: PageSurface = { x: 0, y: 180, width: 1, height: 1 };
  private comet = new CometFlight();
  private flourishes = new CompanionFlourishes();
  private grip?: Grip;
  private width = 1;
  private height = 1;
  private ropes = new Map<CompanionKind, CompanionRope>();
  private activeRopes = new Set<CompanionKind>();
  private script?: AuthoredPageEvent;
  private performanceActors: readonly PageActor[];
  readonly encounter?: PageEncounter;
  get eventStage() {
    return this.script?.stage;
  }
  get activeSkills() {
    return this.phase === 'intro'
      ? (this.script?.activeSkills ?? [])
      : (this.encounter?.activeSkills ?? []);
  }
  get replicas() {
    return this.phase === 'intro'
      ? (this.script?.replicas ?? [])
      : (this.encounter?.replicas ?? []);
  }
  get controllingSprout() {
    return this.phase === 'intro'
      ? (this.script?.controllingSprout ?? false)
      : (this.encounter?.controllingSprout ?? false);
  }
  paintEvent(
    ctx: CanvasRenderingContext2D,
    foreground?: CanvasRenderingContext2D,
  ) {
    if (this.phase === 'intro')
      this.script?.paint(ctx, this.time, this.reduced, foreground);
    else
      this.encounter?.paint(
        ctx,
        {
          time: this.time,
          width: this.width,
          height: this.height,
          reduced: this.reduced,
        },
        foreground,
      );
  }
  get tethers(): readonly CompanionRope[] {
    return this.phase === 'intro'
      ? [...this.ropes]
          .filter(([kind]) => this.activeRopes.has(kind))
          .map(([, rope]) => rope)
      : [];
  }
  time = 0;
  setContact(kind: CompanionKind, contact: CompanionContact) {
    this.cards.setContact(kind, contact);
    const actor = this.actors.find((a) => a.kind === kind);
    if (actor) actor.contact = contact;
  }
  phase: 'intro' | 'roam' | 'interrupted' = 'intro';
  constructor(
    readonly reduced = false,
    private random: () => number = Math.random,
    mode: 'shared' | 'workshop' | 'home' = 'shared',
    readonly event: PageEventId = 'bring-a-friend',
  ) {
    this.cast =
      mode === 'home'
        ? homePageCast
        : mode === 'workshop'
          ? workshopPageCast
          : pageEventDisplayCasts[event];
    if (mode === 'shared') this.script = createPageEvent(event);
    if (mode !== 'shared' || pageEncounterEvents.includes(event))
      this.encounter = new PageEncounter(mode !== 'shared');
    if (mode !== 'shared') this.phase = 'roam';
    this.physics.gravity = 680;
    this.physics.ceiling = 4;
    this.physics.floorInset = 6;
    this.actors = this.cast.map((kind) => ({
      kind,
      body: this.physics.add(
        Physics.Body.circle(-90, 50, companionSize(kind, 20), {
          bounce: 0.65,
          friction: 0.15,
          group:
            defaultFlyingCompanions.includes(kind) ||
            this.script?.cardPassThrough?.has(kind)
              ? cardFlightGroup
              : 0,
          externalBounds: true,
        }),
      ),
      size: companionSize(kind, 48),
      visible:
        mode !== 'home' &&
        kind !== 'plum' &&
        (kind !== 'calculator' ||
          (event === 'calculator-ambush' && mode === 'shared')),
      expression: 'looking',
      reactionUntil: 0,
      cloud: kind === 'cloud' ? cloudMotion(-90, 50) : undefined,
    }));
    const ensemble: readonly CompanionKind[] = pageEventCasts[event];
    this.performanceActors = this.actors.filter((a) =>
      ensemble.includes(a.kind),
    );
    for (const a of this.actors) if (!a.visible) this.physics.remove(a.body);
    this.physics.onImpact = (a, b, speed) => {
      for (const cloud of this.actors.filter(
        (i) => i.cloud && (i.body === a || i.body === b),
      ))
        if (speed > 24) this.wake(cloud);
      const actor = this.actors.find((i) => i.body === a || i.body === b);
      if (
        !actor ||
        speed < 40 ||
        this.time < actor.reactionUntil ||
        this.grip?.body === actor.body
      )
        return;
      actor.reactionUntil = this.time + 700;
      actor.expression = 'surprised';
      if (actor.kind === 'calculator' && speed > 100)
        calculatorReaction(actor.body).hit(this.time, this.random);
      if (actor.plan) {
        actor.plan.x = clamp(
          actor.body.x - actor.body.vx * 0.7,
          actor.size,
          this.width - actor.size,
        );
        actor.plan.y = clamp(
          actor.body.y - actor.body.vy * 0.7 - 70,
          actor.size,
          this.height - actor.size,
        );
        actor.plan.next = this.time + 1600;
      }
      if (actor.kind === 'comet') this.comet.interrupt(actor.body);
    };
  }
  resize(width: number, height: number, surfaces: PageSurface[]) {
    const changed = width !== this.width || height !== this.height;
    this.width = width;
    this.height = height;
    this.physics.resize(width, height);
    this.cards.resize(width, height, surfaces);
    this.landing = surfaces
      .filter((s) => !s.blocked)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? {
      x: width * 0.2,
      y: height * 0.4,
      width: width * 0.6,
      height: height * 0.4,
    };
    const baseSize = width < 700 ? 31 : clamp(width * 0.035, 43, 58);
    for (const actor of this.actors) {
      const size = companionSize(actor.kind, baseSize);
      actor.body.scale(size / actor.size);
      actor.size = size;
      if (changed && this.phase !== 'intro') {
        actor.body.x = clamp(actor.body.x, size, width - size);
        actor.body.y = clamp(actor.body.y, size, height - size);
        actor.body.sync();
        actor.plan = undefined;
      }
    }
    this.constrain();
  }
  get isHolding() {
    return !!this.grip;
  }
  resetHome() {
    this.release(true);
    for (const actor of this.actors) {
      if (actor.kind !== 'sprout') continue;
      actor.visible = false;
      this.physics.remove(actor.body);
    }
    this.particles.length = 0;
  }
  enterHome(from: PagePoint) {
    const actor = this.actors[0]!;
    const to = this.randomPosition(actor.size);
    actor.visible = true;
    actor.plan = undefined;
    actor.body.x = to.x;
    actor.body.y = to.y;
    actor.body.vx = actor.body.vy = 0;
    actor.body.sync();
    this.physics.add(actor.body);
    actor.appearAt = this.time + 500;
    actor.expression = 'happy';
    actor.reactionUntil = this.time + 1000;
    emitCompanionTransfer(
      this.particles,
      from,
      to,
      actor.size,
      'leaf',
      this.reduced,
    );
  }
  returnHome(to: PagePoint) {
    const actor = this.actors[0]!;
    this.release(true);
    actor.visible = false;
    this.physics.remove(actor.body);
    emitCompanionTransfer(
      this.particles,
      actor.body,
      to,
      actor.size,
      'leaf',
      this.reduced,
    );
  }
  private safe(point: PagePoint, size: number, kind?: CompanionKind) {
    // The gacha retains its own physics world. Only this authored foreground
    // performance can overlap it; game scenes remain barriers in every event.
    return this.cards.project(
      point,
      size,
      this.phase === 'intro' && !!kind && !!this.script?.passesGacha?.has(kind),
      kind,
    );
  }
  private navigate(
    identity: object,
    from: PagePoint,
    goal: PagePoint,
    size: number,
    kind?: CompanionKind,
  ) {
    return this.cards.navigate(
      identity,
      from,
      goal,
      size,
      this.time,
      this.phase === 'intro' && !!kind && !!this.script?.passesGacha?.has(kind),
      kind,
    );
  }
  private randomPosition(size: number, occupied: PagePoint[] = []): PagePoint {
    for (let attempt = 0; attempt < 80; attempt++) {
      const point = {
        x: size + this.random() * (this.width - size * 2),
        y: size + this.random() * (this.height - size * 2),
      };
      const safe = this.safe(point, size);
      if (
        Math.hypot(safe.x - point.x, safe.y - point.y) < 1 &&
        occupied.every(
          (p) => Math.hypot(point.x - p.x, point.y - p.y) > size * 1.5,
        )
      )
        return point;
    }
    return this.safe(
      { x: this.width * this.random(), y: this.height * this.random() },
      size,
    );
  }
  private wake(actor: PageActor) {
    if (!actor.cloud) return;
    wakeCloud(actor.cloud, this.time);
    actor.cloud.x = actor.body.x;
    actor.cloud.y = actor.body.y;
    actor.expression = 'surprised';
    actor.reactionUntil = this.time + 700;
    actor.plan = undefined;
  }
  private constrain() {
    for (const actor of this.actors) {
      if (
        !actor.visible ||
        (this.phase === 'intro' && this.script?.offscreen.has(actor.kind))
      )
        continue;
      const passesGacha =
        this.phase === 'intro' && !!this.script?.passesGacha?.has(actor.kind);
      // Page actors share their measured solid-art envelope for screen and frame
      // contact, reflecting only its normal and preserving along-edge motion.
      if (
        this.cards.rebound(
          actor.body,
          actor.size,
          passesGacha,
          actor.kind,
          true,
        )
      ) {
        if (actor.kind === 'comet') this.comet.interrupt(actor.body);
      }
    }
  }
  configureWorkshop(
    roster: WorkshopCompanionRoster,
    transfers?: { kind: CompanionKind; from: PagePoint; to?: PagePoint }[],
    locateInside?: (kind: CompanionKind) => PagePoint | undefined,
  ) {
    this.release(true);
    this.encounter?.resetCohort(this.actors);
    this.particles.length = 0;
    this.locateInside = locateInside;
    this.transferFollowers = [];
    this.workshop = true;
    this.comet = new CometFlight();
    const occupied: PagePoint[] = [];
    for (const actor of this.actors) {
      if (actor.kind === 'calculator') continue;
      const wasVisible = actor.visible;
      const instance = roster.get(actor.kind);
      actor.instance = instance;
      actor.visible = instance.placement === 'outside';
      if (!actor.visible && this.grip?.body === actor.body) this.release(true);
      if (actor.visible && !this.physics.bodies.includes(actor.body))
        this.physics.add(actor.body);
      if (!actor.visible) this.physics.remove(actor.body);
      if (actor.visible && !wasVisible) actor.expression = instance.expression;
      if (actor.visible) {
        const p = this.randomPosition(actor.size, occupied);
        occupied.push(p);
        actor.body.x = p.x;
        actor.body.y = p.y;
        const speed =
          actor.kind === 'comet' ? 160 : actor.kind === 'cloud' ? 12 : 70;
        const direction = this.random() * Math.PI * 2;
        actor.body.vx = Math.cos(direction) * speed;
        actor.body.vy = Math.sin(direction) * speed;
        actor.body.sync();
        actor.plan = undefined;
        actor.appearAt = undefined;
        actor.reactionUntil = 0;
        if (actor.cloud) {
          actor.cloud = cloudMotion(p.x, p.y);
          wakeCloud(actor.cloud, this.time);
        }
      }
    }
    for (const transfer of transfers ?? []) {
      const actor = this.actors.find((a) => a.kind === transfer.kind);
      if (!actor) continue;
      const to = transfer.to ?? { x: actor.body.x, y: actor.body.y };
      const incoming = emitCompanionTransfer(
        this.particles,
        transfer.from,
        to,
        actor.size,
        actor.kind === 'comet'
          ? 'star'
          : actor.kind === 'cloud'
            ? 'cloud'
            : 'leaf',
        this.reduced,
      );
      if (transfer.to)
        this.transferFollowers.push({
          kind: actor.kind,
          until: this.time + 900,
          point: to,
          particles: incoming,
        });
      if (actor.visible) {
        actor.body.x = to.x;
        actor.body.y = to.y;
        actor.body.vx = actor.body.vy = 0;
        actor.body.sync();
        actor.appearAt = this.time + 500;
        actor.reactionUntil = this.time + 1000;
      }
    }
    this.constrain();
  }
  private pose(
    actor: PageActor,
    x: number,
    y: number,
    dt: number,
    face: CompanionExpression,
  ) {
    const b = actor.body;
    b.vx = (x - b.x) / Math.max(dt, 0.008);
    b.vy = (y - b.y) / Math.max(dt, 0.008);
    b.x = x;
    b.y = y;
    b.angle = clamp(b.vx * 0.00008, -0.24, 0.24);
    b.sync();
    actor.expression = face;
  }
  private carry(
    leader: PageActor,
    passenger: PageActor,
    dt: number,
    floor: number,
    length?: number,
    freeSwing = false,
  ) {
    const from = { x: leader.body.x, y: leader.body.y + leader.size * 0.24 },
      attachment = passenger.size * 0.32;
    const rest = length ?? passenger.size * 0.94;
    let rope = this.ropes.get(passenger.kind);
    if (!rope) {
      this.pose(passenger, from.x, from.y + rest + attachment, dt, 'surprised');
      rope = new CompanionRope(
        from,
        { x: passenger.body.x, y: passenger.body.y - attachment },
        leader.kind === 'comet' ? companionCatalog.comet.color : '#b9ffe6',
      );
      this.ropes.set(passenger.kind, rope);
    }
    this.activeRopes.add(passenger.kind);
    rope.step(from, passenger.body, attachment, rest, dt, floor, { freeSwing });
  }
  private finishPerformance(phase: 'roam' | 'interrupted' = 'roam') {
    this.phase = phase;
    this.ropes.clear();
    this.activeRopes.clear();
    if (this.script?.allowsEncounter !== false) this.encounter?.arm(this.time);
    for (const actor of this.actors) {
      actor.body.group = defaultFlyingCompanions.includes(actor.kind)
        ? cardFlightGroup
        : 0;
      actor.plan = undefined;
      this.walkers.reset(actor.body);
      if (!actor.visible) this.physics.remove(actor.body);
      else {
        if (!this.physics.bodies.includes(actor.body))
          this.physics.add(actor.body);
        if (this.grip?.body !== actor.body) {
          actor.body.vx = actor.body.vy = 0;
          actor.body.wake();
        }
      }
      actor.reactionUntil = Math.max(
        this.time + 200,
        Math.min(actor.reactionUntil, this.time + 500),
      );
    }
  }
  private roam(dt: number) {
    for (const actor of this.actors) {
      const b = actor.body;
      if (!actor.visible) continue;
      if (this.encounter?.controls(actor)) continue;
      if (this.grip?.body === b) continue;
      if (this.time < actor.reactionUntil) {
        if (defaultFlyingCompanions.includes(actor.kind))
          b.vy -= this.physics.gravity * dt;
        continue;
      }
      if (actor.kind === 'calculator') {
        actor.expression = calculatorReaction(b).active(this.time)
          ? 'crying'
          : 'unimpressed';
        continue;
      }
      if (actor.kind === 'comet') {
        actor.expression = this.comet.update(
          b,
          actor.size,
          this.time,
          dt,
          {
            width: this.width,
            height: this.height,
            floor: this.height - 10,
            project: (point) => this.safe(point, actor.size, actor.kind),
            navigate: (from, goal) =>
              this.navigate(b, from, goal, actor.size, actor.kind),
            active: this.workshop,
          },
          this.particles,
          this.reduced,
          this.random,
        );
        b.vy -= this.physics.gravity * dt;
      } else if (actor.cloud) {
        const cloud = actor.cloud;
        const before = cloud.until;
        chooseCloudMotion(
          cloud,
          this.time,
          this.width,
          this.height,
          this.random,
        );
        if (cloud.until !== before && cloud.mode === 'float')
          Object.assign(cloud, this.randomPosition(actor.size));
        if (cloud.mode === 'land') {
          cloud.x = b.x;
          cloud.y = this.height - actor.size;
        }
        b.wake();
        if (cloud.mode === 'sleep') {
          b.vx *= Math.exp(-dt * 6);
          b.vy *= Math.exp(-dt * 6);
          actor.expression = 'sleepy';
        } else {
          redirectCloudFlight(
            b,
            cloud,
            this.time,
            (point) => this.safe(point, actor.size, actor.kind),
            this.random,
          );
          const target = this.navigate(b, b, cloud, actor.size, actor.kind);
          steerCloud(b, target, this.time, dt);
          actor.expression = 'content';
        }
        // Page clouds float even during their occasional low-altitude rest.
        b.vy -= this.physics.gravity * dt;
        b.omega += (-b.angle * 6 - b.omega * 3) * dt;
      } else if (actor.kind === 'sprout') {
        let plan = actor.plan;
        if (!plan || this.time > plan.until) {
          const choice = this.random();
          plan = actor.plan = {
            mode:
              choice < 0.28
                ? 'loop'
                : choice < 0.52
                  ? 'perimeter'
                  : choice < 0.93
                    ? 'tour'
                    : 'hover',
            until:
              this.time +
              (this.workshop
                ? 5500 + this.random() * 9000
                : 11000 + this.random() * 15000),
            next: 0,
            x: b.x,
            y: b.y,
            phase: this.time,
          };
        }
        if (plan.mode === 'perimeter') {
          const path = ((this.time - plan.phase) * 0.00016) % 4;
          const corners = [
            [actor.size, actor.size],
            [this.width - actor.size, actor.size],
            [this.width - actor.size, this.height - actor.size],
            [actor.size, this.height - actor.size],
          ];
          const a = corners[Math.floor(path)]!,
            c = corners[(Math.floor(path) + 1) % 4]!;
          plan.x = a[0]! + (c[0]! - a[0]!) * (path % 1);
          plan.y = a[1]! + (c[1]! - a[1]!) * (path % 1);
        } else if (this.time > plan.next) {
          plan.x = actor.size + this.random() * (this.width - actor.size * 2);
          plan.y = actor.size + this.random() * (this.height - actor.size * 2);
          plan.next =
            this.time +
            (plan.mode === 'hover'
              ? this.workshop
                ? 2500
                : 6500
              : this.workshop
                ? 1200
                : 2200);
        }
        const loop = plan.mode === 'loop',
          radius = Math.min(this.width * 0.12, 90),
          rawX = plan.x + (loop ? Math.sin(this.time * 0.002) * radius : 0),
          rawY =
            plan.y +
            (loop
              ? Math.cos(this.time * 0.002) * radius * 0.6
              : Math.sin(this.time * 0.002) * 5),
          { x, y } = this.navigate(
            b,
            b,
            { x: rawX, y: rawY },
            actor.size,
            actor.kind,
          ),
          speed = this.reduced
            ? 60
            : plan.mode === 'hover'
              ? 120
              : this.workshop
                ? 480
                : 430;
        b.wake();
        b.vx +=
          (clamp((x - b.x) * 3, -speed, speed) - b.vx) * Math.min(1, dt * 3);
        b.vy +=
          (clamp((y - b.y) * 3, -speed, speed) - b.vy) * Math.min(1, dt * 3) -
          this.physics.gravity * dt;
        actor.expression = plan.mode === 'hover' ? 'looking' : 'flying';
        b.omega += (-b.angle * 6 - b.omega * 3) * dt;
      } else if (actor.kind === 'tide' || actor.kind === 'pebble') {
        if (!actor.plan || this.time > actor.plan.until) {
          actor.plan = {
            mode: 'tour',
            until: this.time + 3500 + this.random() * 4000,
            next: 0,
            x: actor.size + this.random() * (this.width - actor.size * 2),
            y: b.y,
            phase: this.time,
          };
          if (Math.abs(b.vy) < 25 && !this.reduced) b.vy = -160;
        }
        const speed = clamp((actor.plan.x - b.x) * 1.5, -100, 100);
        b.vx += (speed - b.vx) * Math.min(1, dt * 3);
        b.omega +=
          (b.vx / Math.max(12, b.circle) - b.omega) * Math.min(1, dt * 4);
        b.wake();
        actor.expression =
          Math.abs(actor.plan.x - b.x) < 60 ? 'happy' : 'looking';
      } else {
        this.walkers.step(
          actor,
          this.time,
          dt,
          this.width,
          this.cards.supports(b),
          this.reduced,
          this.random,
        );
      }
    }
    if (this.grip) pinRigidBody(this.grip);
    for (const actor of this.actors)
      if (actor.visible) this.cards.before(actor.body);
    for (let substep = 0; substep < 2; substep++) {
      for (const a of this.actors)
        if (
          a.visible &&
          a.kind === 'calculator' &&
          !this.encounter?.controls(a) &&
          this.grip?.body !== a.body &&
          this.time >= a.reactionUntil
        )
          hoverCalculator(a.body, dt / 2, this.physics.gravity, this.time);
      this.physics.step(dt / 2);
    }
    for (const actor of this.actors)
      if (
        actor.visible &&
        this.grip?.body !== actor.body &&
        walksOnCardTops(
          actor.kind,
          this.phase === 'intro'
            ? this.script?.cardPassThrough
            : this.encounter?.cardPassThrough,
        )
      )
        this.cards.land(actor.body);
    if (this.grip) pinRigidBody(this.grip);
  }
  step(dt: number) {
    const elapsed = Math.max(0, Math.min(0.25, dt));
    dt = Math.min(0.04, elapsed);
    this.time += elapsed * 1000;
    this.activeRopes.clear();
    if (this.phase === 'intro' && this.script) {
      this.script.step({
        time: this.time,
        dt,
        elapsed,
        width: this.width,
        height: this.height,
        layoutVersion: this.cards.version,
        reduced: this.reduced,
        landing: this.landing,
        actors: this.performanceActors,
        held: this.grip?.body,
        particles: this.particles,
        random: this.random,
        randomPosition: (size) => this.randomPosition(size),
        pairSeat: (span, height) =>
          this.cards.pairSeat(span, height, this.random),
        project: (point, size, kind) => this.safe(point, size, kind),
        navigate: (identity, from, goal, size, kind) =>
          this.navigate(identity, from, goal, size, kind),
        pose: (a, x, y, face) => this.pose(a, x, y, dt, face),
        carry: (leader, passenger, length, freeSwing, floor) =>
          this.carry(
            leader,
            passenger,
            dt,
            floor ?? this.height - passenger.size,
            length,
            freeSwing,
          ),
        span: (leader, passenger, length) => {
          const from = {
            x: leader.body.x - leader.size * 0.3,
            y: leader.body.y,
          };
          let rope = this.ropes.get(passenger.kind);
          if (!rope) {
            rope = new CompanionRope(
              from,
              passenger.body,
              companionCatalog.comet.color,
            );
            this.ropes.set(passenger.kind, rope);
          }
          this.activeRopes.add(passenger.kind);
          rope.step(from, passenger.body, 0, length, dt, this.height, {
            pinnedPassenger: true,
          });
        },
      });
      if (this.grip) pinRigidBody(this.grip);
      if (this.script.finished) {
        this.finishPerformance(this.script.completionPhase);
      }
    } else {
      this.encounter?.step(this.encounterFrame(dt));
      if (
        this.grip &&
        !this.actors.some((a) => a.visible && a.body === this.grip!.body)
      )
        this.release(true);
      if (this.encounter)
        for (const a of this.actors) {
          const participates =
            a.visible &&
            (!this.encounter.controls(a) || this.encounter.keepsPhysics(a));
          if (participates && !this.physics.bodies.includes(a.body))
            this.physics.add(a.body);
          if (!participates && this.physics.bodies.includes(a.body))
            this.physics.remove(a.body);
        }
      this.roam(dt);
    }
    for (const kind of this.ropes.keys())
      if (!this.activeRopes.has(kind)) this.ropes.delete(kind);
    this.constrain();
    for (const cloud of this.actors.filter(
      (a) => a.visible && a.cloud?.mode === 'sleep',
    ))
      for (const other of this.actors) {
        if (!other.visible || other === cloud) continue;
        if (
          Math.hypot(other.body.x - cloud.body.x, other.body.y - cloud.body.y) <
            other.body.circle + cloud.body.circle &&
          (this.grip?.body === other.body ||
            Math.hypot(
              other.body.vx - cloud.body.vx,
              other.body.vy - cloud.body.vy,
            ) > 24)
        )
          this.wake(cloud);
      }
    this.transferFollowers = this.transferFollowers.filter(
      (f) => f.until > this.time,
    );
    for (const follower of this.transferFollowers) {
      const target = this.locateInside?.(follower.kind);
      if (!target) continue;
      for (const particle of follower.particles) {
        particle.x += target.x - follower.point.x;
        particle.y += target.y - follower.point.y;
      }
      follower.point = target;
    }
    for (const actor of this.actors) {
      if (!actor.visible) continue;
      if (actor.cloud?.mode === 'sleep') continue;
      const b = actor.body,
        sample = {
          x: b.x,
          y: b.y,
          w: actor.size,
          h: actor.size,
          expression: actor.expression,
          flying: actor.kind === 'cloud' && actor.cloud?.mode === 'float',
          vx: b.vx,
          vy: b.vy,
        };
      this.flourishes.update(
        this.particles,
        b,
        actor.kind,
        sample,
        this.time,
        this.reduced,
        this.random,
      );
      if (actor.kind === 'sprout' && !this.reduced)
        emitSproutTrail(
          this.particles,
          { ...sample, vx: b.vx, vy: b.vy },
          this.time,
          dt * 1000,
          Math.hypot(b.vx, b.vy) < 25,
          this.random,
        );
      if (
        actor.kind === 'comet' &&
        ((this.phase === 'intro' && !this.script?.ownsCometTrail) ||
          this.encounter?.controls(actor))
      )
        emitCometTrail(
          this.particles,
          { ...sample, vx: b.vx, vy: b.vy },
          this.time,
          dt * 1000,
          this.encounter?.combat.dashes.has(actor.kind) ??
            this.script?.cometDash ??
            false,
          this.reduced,
        );
    }
    if (this.particles.length > 180)
      this.particles.splice(0, this.particles.length - 180);
  }
  grab(kind: CompanionKind, point: { x: number; y: number }) {
    const actor = this.actors.find((i) => i.kind === kind);
    if (!actor?.visible) return;
    if (this.phase !== 'intro')
      this.encounter?.interrupt(this.encounterFrame(0));
    if (this.phase === 'intro') this.script?.interact?.(this.time, kind);
    if (actor.cloud) this.wake(actor);
    if (this.phase === 'intro' && this.script?.finished)
      this.finishPerformance(this.script.completionPhase);
    this.comet.interrupt(actor.body);
    actor.expression = 'surprised';
    actor.reactionUntil = this.time + 1400;
    const b = actor.body;
    const dx = point.x - b.x,
      dy = point.y - b.y;
    this.grip = {
      body: b,
      target: point,
      local: {
        x: dx * Math.cos(b.angle) + dy * Math.sin(b.angle),
        y: -dx * Math.sin(b.angle) + dy * Math.cos(b.angle),
      },
      velocity: { x: 0, y: 0 },
      movedAt: this.time,
    };
    emitCompanionAccent(
      this.particles,
      kind,
      { ...b, w: actor.size, h: actor.size },
      1,
      this.reduced,
      this.random,
    );
  }
  move(point: { x: number; y: number }, dt: number) {
    if (!this.grip) return;
    this.grip.velocity = {
      x: clamp((point.x - this.grip.target.x) / Math.max(0.016, dt), -900, 900),
      y: clamp((point.y - this.grip.target.y) / Math.max(0.016, dt), -900, 900),
    };
    const actor = this.actors.find((a) => a.body === this.grip!.body);
    this.grip.target = this.safe(point, actor?.size ?? 48, actor?.kind);
    this.grip.movedAt = this.time;
    pinRigidBody(this.grip);
  }
  release(cancelled = false) {
    if (!this.grip) return;
    if (cancelled || this.time - this.grip.movedAt > 90)
      this.grip.velocity = { x: 0, y: 0 };
    pinRigidBody(this.grip);
    this.grip = undefined;
  }
  dispose() {
    this.encounter?.dispose();
    this.script?.dispose?.();
    this.release(true);
    this.physics.onImpact = null;
    this.physics.clear();
    this.particles.length = 0;
  }
  private encounterFrame(dt: number): EncounterFrame {
    return {
      time: this.time,
      dt,
      width: this.width,
      height: this.height,
      reduced: this.reduced,
      actors: this.actors,
      held: this.grip?.body,
      particles: this.particles,
      random: this.random,
      randomPosition: (size) => this.randomPosition(size),
      project: (point, size, kind) => this.safe(point, size, kind),
      supports: (actor) => this.cards.supports(actor.body),
      navigate: (identity, from, goal, size, kind) =>
        this.navigate(identity, from, goal, size, kind),
    };
  }
  spawnCalculator() {
    return this.encounter?.spawn(this.encounterFrame(0)) ?? false;
  }
}
