import { hoverCalculator } from '../calculator-behavior';
import { Physics, type Body } from '../../game/core/physics.js';
import { pinRigidBody } from '../../game/core/rigid-grip.js';
import type { CompanionKind } from '@snh/contracts/companions';
import {
  defaultFlyingCompanions,
  companionCatalog,
  companionSize,
} from '@snh/contracts/companions';
import { CompanionRope } from '../companion-rope';
import { pageEventCasts, type PageEventId } from './event-selection';
import { CompanionBattle } from './battle-event';
import { CloudPatrol } from './cloud-patrol.ts';
import {
  BrothersTug,
  EndlessChase,
  type AuthoredPageEvent,
} from './authored-events';
import type { CompanionExpression } from '../CompanionArt';
import { CometFlight } from '../comet-behavior';
import { emitCometTrail } from '../comet-effects';
import { emitCompanionTransfer } from '../companion-transfer';
import { outsideScenes, type PagePoint } from './obstacles';
import type {
  WorkshopCompanionRoster,
  CompanionInstance,
} from '../../game/workshop-companion-roster';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
  type CloudMotion,
} from '../cloud-behavior';
import {
  CompanionFlourishes,
  emitCompanionAccent,
  emitSproutTrail,
  type CompanionParticle,
} from '../companion-effects';

export type PageSurface = {
  x: number;
  y: number;
  width: number;
  height: number;
  blocked?: boolean;
  scene?: 'gacha' | 'workshop';
};
export const workshopPageCast = ['sprout', 'cloud', 'comet'] as const;
export const homePageCast = ['sprout'] as const;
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
};
type Grip = {
  body: Body;
  target: { x: number; y: number };
  local: { x: number; y: number };
  velocity: { x: number; y: number };
  movedAt: number;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Shared nonzero collision group: flyers pass through card ledges, while
// walking companions still land on them. Viewport bounds remain solid.
const cardFlightGroup = 913;
const ease = (v: number) => {
  const p = clamp(v, 0, 1);
  return p * p * (3 - 2 * p);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * ease(t);

/** Shared page actors, interaction and rendering; authored scripts own only direction. */
export class PageCompanionWorld {
  readonly physics = new Physics.World(1, 1);
  readonly actors: PageActor[];
  readonly particles: CompanionParticle[] = [];
  readonly cast: readonly CompanionKind[];
  private blocked: PageSurface[] = [];
  private tugBarriers: PageSurface[] = [];
  private workshop = false;
  private transferFollowers: {
    kind: CompanionKind;
    until: number;
    point: PagePoint;
    particles: CompanionParticle[];
  }[] = [];
  private locateInside?: (kind: CompanionKind) => PagePoint | undefined;
  private surfaces: Body[] = [];
  private landing: PageSurface = { x: 0, y: 180, width: 1, height: 1 };
  private comet = new CometFlight();
  private flourishes = new CompanionFlourishes();
  private grip?: Grip;
  private width = 1;
  private height = 1;
  private nextPair = 0;
  private pairX = 0;
  private ropes = new Map<CompanionKind, CompanionRope>();
  private activeRopes = new Set<CompanionKind>();
  private released = new Map<CompanionKind, PagePoint>();
  private script?: AuthoredPageEvent;
  get eventStage() {
    return this.script?.stage;
  }
  get activeSkills() {
    return this.script?.activeSkills ?? [];
  }
  get controllingSprout() {
    return this.script?.controllingSprout ?? false;
  }
  paintEvent(ctx: CanvasRenderingContext2D) {
    this.script?.paint(ctx, this.time, this.reduced);
  }
  get tethers(): readonly CompanionRope[] {
    return this.phase === 'intro'
      ? [...this.ropes]
          .filter(([kind]) => this.activeRopes.has(kind))
          .map(([, rope]) => rope)
      : [];
  }
  time = 0;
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
          : pageEventCasts[event];
    if (mode === 'shared') {
      if (event === 'endless-chase') this.script = new EndlessChase();
      if (event === 'brothers-tug') this.script = new BrothersTug();
      if (event === 'companion-battle') this.script = new CompanionBattle();
      if (event === 'cloud-patrol') this.script = new CloudPatrol();
    }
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
            (mode !== 'home' && defaultFlyingCompanions.includes(kind)) ||
            (mode === 'shared' &&
              ((event === 'brothers-tug' && kind === 'pebble') ||
                (event === 'companion-battle' && kind === 'ember')))
              ? cardFlightGroup
              : 0,
        }),
      ),
      size: companionSize(kind, 48),
      visible: mode !== 'home' && kind !== 'plum',
      expression: 'looking',
      reactionUntil: 0,
      cloud: kind === 'cloud' ? cloudMotion(-90, 50) : undefined,
    }));
    if (mode === 'home') this.physics.remove(this.actors[0]!.body);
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
    this.blocked = surfaces.filter((s) => s.blocked);
    this.tugBarriers = this.blocked.filter((s) => s.scene !== 'gacha');
    for (const body of this.surfaces) this.physics.remove(body);
    this.landing = surfaces
      .filter((s) => !s.blocked)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? {
      x: width * 0.2,
      y: height * 0.4,
      width: width * 0.6,
      height: height * 0.4,
    };
    this.surfaces = surfaces
      .filter(
        (s) => !s.blocked && s.width > 100 && s.y > 75 && s.y < height - 35,
      )
      .map((s) =>
        this.physics.add(
          Physics.Body.rectangle(s.x + s.width / 2, s.y + 3, s.width, 6, {
            static: true,
            bounce: 0.55,
            group: cardFlightGroup,
          }),
        ),
      );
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
    const passesGacha =
      this.event === 'brothers-tug' &&
      (kind === 'comet' || kind === 'sprout' || kind === 'pebble');
    return outsideScenes(
      point,
      size * 0.58,
      passesGacha ? this.tugBarriers : this.blocked,
      this.width,
      this.height,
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
    if (!this.blocked.length) return;
    for (const actor of this.actors) {
      if (!actor.visible || this.script?.offscreen.has(actor.kind)) continue;
      const b = actor.body,
        p = this.safe(b, actor.size, actor.kind);
      if (p.x !== b.x || p.y !== b.y) {
        b.x = p.x;
        b.y = p.y;
        b.vx *= -0.35;
        b.vy *= -0.35;
        b.sync();
        actor.plan = undefined;
        if (actor.kind === 'comet') this.comet.interrupt(b);
      }
    }
  }
  configureWorkshop(
    roster: WorkshopCompanionRoster,
    transfers?: { kind: CompanionKind; from: PagePoint; to?: PagePoint }[],
    locateInside?: (kind: CompanionKind) => PagePoint | undefined,
  ) {
    this.release(true);
    this.particles.length = 0;
    this.locateInside = locateInside;
    this.transferFollowers = [];
    this.workshop = true;
    this.comet = new CometFlight();
    const occupied: PagePoint[] = [];
    for (const actor of this.actors) {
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
  private intro(dt: number) {
    const [leaf, star, ember, plum] = this.actors as [
      PageActor,
      PageActor,
      PageActor,
      PageActor,
    ];
    const t = this.time,
      small = this.width < 700,
      cx = clamp(
        this.landing.x + this.landing.width * 0.5,
        85,
        this.width - 85,
      ),
      ground = Math.max(105, this.landing.y) - ember.body.circle - 1,
      hover = Math.max(small ? 38 : 65, ground - (small ? 62 : 105)),
      gap = small ? 24 : 43;
    const leafX = mix(-70, cx - 5, t / 3600),
      leafY = mix(42, hover, t / 3600);
    this.pose(
      leaf,
      leafX + Math.sin(t * 0.002) * 4,
      leafY,
      dt,
      t >= 6650 && t < 8500 ? 'surprised' : t > 13200 ? 'happy' : 'looking',
    );
    if (t < 4200) {
      this.carry(leaf, ember, dt, ground);
      ember.expression = t > 1600 ? 'happy' : 'surprised';
    } else {
      if (!this.released.has('ember'))
        this.released.set('ember', { x: ember.body.x, y: ember.body.y });
      const release = this.released.get('ember')!;
      const drop = ease((t - 4200) / 900),
        hop =
          t >= 5100 && t < 6500
            ? Math.abs(Math.sin(((t - 5100) / 700) * Math.PI)) *
              (small ? 16 : 29)
            : 0;
      const together =
        t > 10400 && t < 13000
          ? Math.abs(Math.sin(((t - 10400) / 650) * Math.PI)) *
            (small ? 15 : 27)
          : 0;
      this.pose(
        ember,
        mix(release.x, cx - gap, drop),
        mix(release.y, ground, drop) - hop - together,
        dt,
        t >= 6650 && t < 8500 ? 'surprised' : 'happy',
      );
    }
    star.visible = t < 7100 || t >= 8100;
    plum.visible = t >= 8100;
    if (t < 6650) {
      const a = t * 0.004 + Math.sin(t * 0.002) * 0.7,
        r = small ? 40 : 76;
      this.pose(
        star,
        leaf.body.x + Math.cos(a) * r,
        clamp(leaf.body.y + Math.sin(a * 1.35) * r * 0.5, 22, this.height - 35),
        dt,
        Math.floor(t / 700) % 2 ? 'excited' : 'twinkle',
      );
    } else if (t < 8100) {
      const p = clamp((t - 6650) / 450, 0, 1);
      this.pose(
        star,
        mix(cx + 40, this.width + 160, p * p),
        hover - 6,
        dt,
        'excited',
      );
    } else if (t < 8750) {
      const p = clamp((t - 8100) / 650, 0, 1);
      this.pose(
        star,
        mix(this.width + 160, cx + gap, p),
        hover - 5,
        dt,
        'excited',
      );
      this.carry(star, plum, dt, ground);
      plum.expression = 'surprised';
    } else if (t < 10400) {
      this.pose(
        star,
        cx + gap + Math.sin(t * 0.008) * 16,
        hover - 18,
        dt,
        'twinkle',
      );
      if (t < 9850) {
        const length = mix(
          plum.size * 0.94,
          Math.max(
            10,
            ground - plum.size * 0.32 - star.body.y - star.size * 0.24,
          ),
          (t - 8750) / 1100,
        );
        this.carry(star, plum, dt, ground, length);
        plum.expression = 'happy';
      } else {
        if (!this.released.has('plum'))
          this.released.set('plum', { x: plum.body.x, y: plum.body.y });
        const release = this.released.get('plum')!;
        this.pose(
          plum,
          mix(release.x, cx + gap, (t - 9850) / 550),
          mix(release.y, ground, (t - 9850) / 550),
          dt,
          'happy',
        );
      }
    } else {
      const jump =
        t < 13000
          ? Math.abs(Math.sin(((t - 10400) / 650) * Math.PI)) *
            (small ? 15 : 27)
          : 0;
      this.pose(plum, cx + gap, ground - jump, dt, 'happy');
      if (t < 13400) {
        const points = [
          { x: cx + gap, y: hover - 18 },
          { x: this.width - 35, y: 35 },
          { x: this.width - 35, y: this.height - 38 },
          { x: 35, y: this.height - 38 },
          { x: 35, y: 35 },
          { x: cx - leaf.size * 1.15, y: hover },
        ];
        const progress = clamp((t - 10400) / 3000, 0, 0.999) * 5,
          index = Math.floor(progress),
          a = points[index]!,
          b = points[index + 1]!;
        this.pose(
          star,
          a.x + (b.x - a.x) * (progress - index),
          a.y + (b.y - a.y) * (progress - index),
          dt,
          'excited',
        );
      } else
        this.pose(
          star,
          cx - leaf.size * 1.15,
          hover + Math.sin(t * 0.004) * 3,
          dt,
          t < 14400 ? 'wink' : 'happy',
        );
    }
    if (t >= 16000 || (this.reduced && t >= 1800)) {
      if (this.reduced) {
        this.pose(leaf, cx - 12, hover, dt, 'happy');
        this.pose(star, cx - 60, hover, dt, 'happy');
        this.pose(ember, cx - gap, ground, dt, 'happy');
        this.pose(plum, cx + gap, ground, dt, 'happy');
        plum.visible = true;
      }
      this.phase = 'roam';
      for (const actor of this.actors) {
        actor.body.vx = actor.body.vy = 0;
        actor.reactionUntil = this.time + 1200;
      }
    }
  }
  private roam(dt: number) {
    for (const actor of this.actors) {
      const b = actor.body;
      if (!actor.visible) continue;
      if (this.grip?.body === b) continue;
      if (this.time < actor.reactionUntil) {
        if (defaultFlyingCompanions.includes(actor.kind))
          b.vy -= this.physics.gravity * dt;
        continue;
      }
      if (actor.kind === 'calculator') {
        hoverCalculator(b, dt, this.physics.gravity);
        actor.expression = 'unimpressed';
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
          const target = this.safe(cloud, actor.size, actor.kind);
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
          { x, y } = this.safe({ x: rawX, y: rawY }, actor.size, actor.kind),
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
      }
    }
    if (this.time > this.nextPair) {
      this.pairX = 35 + this.random() * (this.width - 70);
      this.nextPair = this.time + 2500 + this.random() * 3000;
      for (const actor of this.actors.filter(
        (a) => a.kind === 'ember' || a.kind === 'plum',
      ))
        if (
          this.grip?.body !== actor.body &&
          Math.abs(actor.body.vy) < 25 &&
          !this.reduced
        )
          actor.body.vy = -(this.random() < 0.3 ? 360 : 170);
    }
    const ember = this.actors.find((a) => a.kind === 'ember'),
      plum = this.actors.find((a) => a.kind === 'plum');
    for (const actor of [ember, plum]) {
      if (!actor || !ember) continue;
      if (this.grip?.body === actor.body) continue;
      const target =
        actor === ember
          ? this.pairX
          : ember.body.x + (ember.body.x < this.width / 2 ? 42 : -42);
      actor.body.vx +=
        (clamp((target - actor.body.x) * 2, -160, 160) - actor.body.vx) *
        Math.min(1, dt * 3);
      actor.body.omega += (-actor.body.angle * 7 - actor.body.omega * 3) * dt;
      actor.body.wake();
      if (this.time > actor.reactionUntil)
        actor.expression =
          Math.abs(target - actor.body.x) < 55 ? 'happy' : 'looking';
    }
    if (this.grip) pinRigidBody(this.grip);
    this.physics.step(dt / 2);
    this.physics.step(dt / 2);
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
        reduced: this.reduced,
        landing: this.landing,
        actors: this.actors,
        held: this.grip?.body,
        particles: this.particles,
        random: this.random,
        project: (point, size) => this.safe(point, size),
        pose: (a, x, y, face) => this.pose(a, x, y, dt, face),
        carry: (leader, passenger, length, freeSwing) =>
          this.carry(
            leader,
            passenger,
            dt,
            this.height - passenger.size,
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
        this.phase = 'roam';
        for (const a of this.actors) {
          if (this.event === 'companion-battle' && a.kind === 'ember')
            a.body.group = 0;
          if (!a.visible) this.physics.remove(a.body);
          else a.body.vx = a.body.vy = 0;
        }
      }
    } else if (this.phase === 'intro') this.intro(dt);
    else this.roam(dt);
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
        this.phase === 'intro' &&
        !this.script?.ownsCometTrail
      )
        emitCometTrail(
          this.particles,
          { ...sample, vx: b.vx, vy: b.vy },
          this.time,
          dt * 1000,
          this.script
            ? this.script.cometDash
            : (this.time >= 6650 && this.time < 8750) ||
                (this.time >= 10400 && this.time < 13400),
          this.reduced,
        );
    }
    if (this.particles.length > 180)
      this.particles.splice(0, this.particles.length - 180);
  }
  grab(kind: CompanionKind, point: { x: number; y: number }) {
    const actor = this.actors.find((i) => i.kind === kind);
    if (!actor?.visible) return;
    this.script?.interact?.(this.time);
    if (actor.cloud) this.wake(actor);
    if (this.phase === 'intro' && !this.script) {
      this.phase = 'interrupted';
      for (const item of this.actors) {
        item.visible = true;
        item.body.x = clamp(item.body.x, item.size, this.width - item.size);
        item.body.y = clamp(item.body.y, item.size, this.height - item.size);
        item.body.vx = item.body.vy = 0;
        item.body.sync();
      }
    }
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
    this.release(true);
    this.physics.onImpact = null;
    this.physics.clear();
    this.particles.length = 0;
  }
}
