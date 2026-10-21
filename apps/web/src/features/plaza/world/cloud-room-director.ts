import {
  companionCatalog,
  type CompanionKind,
} from '@snh/contracts/companions';
import type { SceneHost } from './scene-host';
import type { CoreItem, CoreEntity } from './core-types';
import {
  cloudRoomIds as ids,
  cloudRoomLayout,
  cloudRoomTiming as timing,
} from './cloud-room-layout';
import { CloudRoomCords, type CloudCord } from './cloud-room-cords';
import {
  emitCloudRoomLight,
  emitCloudRoomShatter,
  paintCloudRoomLight,
} from './cloud-room-effects';
import { emitCometBlink, emitCometTrail } from '../../companions/comet-effects';
import type { CompanionParticle } from '../../companions/companion-effects';
import { Physics, type Body } from '../../game/core/physics.js';

type CloudRoomHost = SceneHost & {
  readonly particles: CompanionParticle[];
  held(item: CoreItem): boolean;
  release(item: CoreItem): void;
  remove(item: CoreItem): void;
  cancel(): void;
};
type Phase =
  | 'arrive'
  | 'notice'
  | 'lift'
  | 'lighting'
  | 'celebrate'
  | 'done'
  | 'interrupted';
export type CloudRoomSnapshot = {
  phase: Phase;
  at: number;
  cords: CloudCord[];
  attached: boolean;
  litAt?: number;
  lights: string[];
  blink: number;
  from?: { x: number; y: number };
  starFrom?: { x: number; y: number };
  puddingFrom?: { x: number; y: number };
};
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (v: number) => {
  v = clamp(v);
  return v * v * (3 - 2 * v);
};
const hop = (time: number, period: number, height: number) => {
  const p = (Math.max(0, time) % period) / period;
  const air = clamp(p / 0.65);
  return 4 * height * air * (1 - air);
};
/** Travel is tied to the airborne part of each hop; planted feet never slide. */
function puddingEntrance(time: number, size: number) {
  const elapsed = clamp(time - 1200, 0, 6400),
    period = 6400 / 7;
  const index = Math.min(6, Math.floor(elapsed / period)),
    cycle = (elapsed - index * period) / period;
  const air = clamp(cycle / [0.62, 0.68, 0.64, 0.7, 0.63, 0.67, 0.62][index]!);
  const progress = (index + air) / 7,
    height = [26, 34, 28, 37, 31, 35, 27][index]! * size;
  return { x: -55 + 555 * progress, lift: 4 * height * air * (1 - air) };
}

/** Owns this collection-room performance; physical suspension and vessel artwork are independent. */
export class CloudRoomDirector {
  readonly cords: CloudRoomCords;
  private phase: Phase = 'arrive';
  private at = 0;
  private attached = false;
  private litAt?: number;
  private lights: string[] = [];
  private blink = -1;
  private from?: { x: number; y: number };
  private starFrom?: { x: number; y: number };
  private puddingFrom?: { x: number; y: number };
  private nextParticle = 0;
  private nextFace = 0;
  private frame: Body[] = [];
  private layout: ReturnType<typeof cloudRoomLayout>;
  constructor(private readonly host: CloudRoomHost) {
    this.layout = cloudRoomLayout(host.height);
    this.cords = new CloudRoomCords(host, (item) => this.releaseActor(item));
  }
  private prop(
    entity: Omit<CoreEntity, 'tone' | 'expression'>,
    x: number,
    y: number,
    fixed = false,
    floats = false,
  ) {
    return this.host.add(
      { ...entity, tone: 0, expression: 'idle' },
      x,
      y,
      fixed,
      floats,
    );
  }
  private actor(kind: CompanionKind, x: number, y: number, size: number) {
    const c = companionCatalog[kind];
    const item = this.prop(
      {
        id: `actor-${kind}`,
        actor: kind,
        w: size,
        h: size,
        color: c.color,
        hp: c.hp,
        material: 'cloth',
      },
      x,
      y,
    );
    this.script(item);
    return item;
  }
  private script(item: CoreItem) {
    item.scripted = true;
    this.host.world.remove(item.body);
  }
  private releaseActor(item: CoreItem) {
    if (!item.scripted) return;
    item.scripted = false;
    if (!this.host.held(item)) {
      item.body.static = false;
      item.body.invMass = item.mass;
      item.body.invInertia = item.inertia;
    }
    this.host.world.add(item.body);
    item.mode = item.actor === 'comet' ? 'fly' : 'hop';
    item.next = this.host.time + 1500;
    item.until = this.host.time + 600;
    item.homeX = item.body.x;
    item.homeY = item.body.y;
    this.host.changed();
  }
  populate() {
    this.rebuildFrame();
    const h = this.host,
      layout = this.layout;
    for (const cloud of layout.clouds)
      this.prop(
        {
          id: cloud.id,
          prop: 'cloud',
          w: cloud.w,
          h: cloud.h,
          color: '#e6f5ff',
          hp: 1440,
          material: 'cloud',
          variant: cloud.variant,
        },
        cloud.x,
        cloud.y,
        true,
        true,
      );
    for (const p of layout.pendants) {
      const item =
        p.kind === 'sprout'
          ? this.actor('sprout', p.offset + 158, p.y, p.w)
          : this.prop(
              {
                id: p.id,
                prop: p.kind,
                w: p.w,
                h: p.h,
                color: p.color,
                hp: p.kind === 'dream-hook' ? 640 : 480,
                material:
                  p.kind === 'dream-crane'
                    ? 'cloth'
                    : p.kind === 'dream-box'
                      ? 'wood'
                      : 'ceramic',
                variant: p.variant,
              },
              0,
              p.y,
            );
      const cloud = h.items.get(p.cloud)!;
      item.body.x = cloud.body.x + p.offset;
      const line: CloudCord = {
        id: p.id === ids.hook ? ids.cord : `cord-${p.id}`,
        cloud: p.cloud,
        target: item.id,
        offset: p.offset,
        length: Math.max(
          12,
          p.y -
            item.h * (item.actor ? 0.36 : 0.43) -
            cloud.body.y -
            cloud.h * 0.27,
        ),
        sway: 0,
        speed: 0,
        strain: 0,
        broken: false,
      };
      item.body.y =
        cloud.body.y +
        cloud.h * 0.27 +
        line.length +
        item.h * (item.actor ? 0.36 : 0.43);
      item.body.sync();
      this.cords.lines.push(line);
    }
    const pudding = this.actor(
      'pudding',
      -55,
      layout.floor - 30 * layout.s,
      73 * layout.s,
    );
    this.actor('comet', -70, h.height * 0.28, 63 * layout.s);
    const bottle = this.prop(
      {
        id: ids.bottle,
        prop: 'dream-elixir',
        w: 49 * layout.s,
        h: 67 * layout.s,
        color: '#d9ff9b',
        hp: 760,
        material: 'ceramic',
      },
      pudding.body.x,
      pudding.body.y - pudding.h * 0.36 - 67 * layout.s * 0.46,
    );
    this.script(bottle);
    this.poseBottleOnHead(pudding, bottle);
    for (const [n, x] of [
      42, 88, 151, 244, 290, 699, 756, 859, 906,
    ].entries()) {
      const w = (26 + (n % 3) * 7) * layout.s,
        high = (23 + (n % 4) * 4) * layout.s;
      this.prop(
        {
          id: `dream-ground-glass-${n}`,
          prop: 'dream-glass',
          w,
          h: high,
          color: ['#b9e7ed', '#d9d1f1', '#bce8d0'][n % 3]!,
          hp: 240,
          material: 'ceramic',
          variant: n,
        },
        x,
        layout.floor - high * 0.46,
      );
    }
    this.at = h.time;
  }
  capture(): CloudRoomSnapshot {
    return {
      phase: this.phase,
      at: this.at,
      attached: this.attached,
      litAt: this.litAt,
      cords: this.cords.lines.map((line) => ({ ...line })),
      lights: [...this.lights],
      blink: this.blink,
      from: this.from ? { ...this.from } : undefined,
      starFrom: this.starFrom ? { ...this.starFrom } : undefined,
      puddingFrom: this.puddingFrom ? { ...this.puddingFrom } : undefined,
    };
  }
  restore(snapshot: CloudRoomSnapshot | undefined, oldHeight: number) {
    this.rebuildFrame();
    if (!snapshot) return;
    const ratio = this.host.height / oldHeight;
    this.phase = snapshot.phase;
    this.at = snapshot.at;
    this.attached = snapshot.attached;
    this.litAt =
      snapshot.litAt ?? (snapshot.attached ? this.host.time - 4000 : undefined);
    this.lights = [...snapshot.lights];
    this.blink = snapshot.blink;
    this.from = snapshot.from
      ? { x: snapshot.from.x, y: snapshot.from.y * ratio }
      : undefined;
    this.starFrom = snapshot.starFrom
      ? { x: snapshot.starFrom.x, y: snapshot.starFrom.y * ratio }
      : undefined;
    this.puddingFrom = snapshot.puddingFrom
      ? { x: snapshot.puddingFrom.x, y: snapshot.puddingFrom.y * ratio }
      : undefined;
    this.cords.lines.splice(
      0,
      this.cords.lines.length,
      ...snapshot.cords.map((line) => ({
        ...line,
        length: line.length * ratio,
      })),
    );
    // Core snapshots remove scripted bodies; suspended sprout deliberately stays scripted.
  }
  resize(ratio: number) {
    this.layout = cloudRoomLayout(this.host.height);
    this.rebuildFrame();
    for (const line of this.cords.lines) line.length *= ratio;
    if (this.from) this.from.y *= ratio;
    if (this.starFrom) this.starFrom.y *= ratio;
    if (this.puddingFrom) this.puddingFrom.y *= ratio;
  }
  private pose(
    item: CoreItem | undefined,
    x: number,
    y: number,
    face: CoreItem['expression'],
  ) {
    if (!item || this.host.held(item) || item.hp <= 0) return;
    const b = item.body;
    if (item.actor === 'comet' && this.phase !== 'celebrate') {
      const dx = x - b.x,
        dy = y - b.y,
        distance = Math.hypot(dx, dy),
        max = 650 * this.host.dt;
      if (distance > max) {
        x = b.x + (dx / distance) * max;
        y = b.y + (dy / distance) * max;
      }
    }
    b.vx = clamp((x - b.x) / Math.max(0.008, this.host.dt), -600, 600);
    b.vy = clamp((y - b.y) / Math.max(0.008, this.host.dt), -600, 600);
    b.x = x;
    b.y = y;
    b.angle = clamp(b.vx * 0.00013, -0.13, 0.13);
    b.omega = 0;
    b.sync();
    if (this.host.time >= item.hitUntil) this.host.expression(item, face);
    if (item.actor === 'comet')
      emitCometTrail(
        this.host.particles,
        { ...b, w: item.w, h: item.h },
        this.host.time,
        this.host.dt * 1000,
        false,
      );
  }
  private rebuildFrame() {
    for (const body of this.frame) this.host.world.remove(body);
    this.frame = [8, 992].map((x) =>
      Physics.Body.rectangle(x, this.host.height / 2, 16, this.host.height, {
        static: true,
        bounce: 0.25,
        friction: 0.3,
      }),
    );
    for (const body of this.frame) this.host.world.add(body);
  }
  private poseBottleOnHead(pudding: CoreItem, bottle: CoreItem | undefined) {
    if (!bottle) return;
    // Shared pudding art reaches y=23 in its 110-high viewBox; this vessel ends at y=90/100.
    const lift = pudding.h * (0.5 - 23 / 110);
    this.pose(
      bottle,
      pudding.body.x + Math.sin(pudding.body.angle) * lift,
      pudding.body.y - Math.cos(pudding.body.angle) * lift - bottle.h * 0.4,
      'idle',
    );
  }
  get performing() {
    return !['done', 'interrupted'].includes(this.phase);
  }
  controls(item: CoreItem) {
    return !!item.scripted;
  }
  hanging(item: CoreItem) {
    return this.cords.attached(item);
  }
  private coreLine() {
    return this.cords.lines.find(
      (line) => line.id === ids.cord && !line.broken,
    );
  }
  private setPhase(phase: Phase) {
    this.phase = phase;
    this.at = this.host.time;
    this.host.changed();
  }
  interrupt() {
    if (['done', 'interrupted'].includes(this.phase)) return;
    this.setPhase('interrupted');
    this.host.cancel();
    for (const item of this.host.items.values())
      if (item.scripted && !this.cords.attached(item)) {
        this.releaseActor(item);
        if (item.actor) this.host.expression(item, 'surprised');
      }
  }
  interact(item: CoreItem) {
    if (item.actor === 'pudding' && ['arrive', 'notice'].includes(this.phase))
      this.interrupt();
    if (item.id === ids.bottle && !this.attached) this.interrupt();
    if (item.actor === 'comet' && ['notice', 'lift'].includes(this.phase))
      this.interrupt();
    // All other scene-specific interactions remain physical, without generic world cancellation.
    return true;
  }
  broken(item: CoreItem) {
    if (item.prop === 'dream-jar' || item.prop === 'dream-elixir')
      emitCloudRoomShatter(this.host.particles, item, this.host.random);
    if (item.prop === 'cloud') this.cords.removeCloud(item.id);
    if (
      item.id === ids.cloud ||
      item.id === ids.bottle ||
      item.actor === 'comet' ||
      (item.actor === 'pudding' && ['arrive', 'notice'].includes(this.phase))
    )
      this.interrupt();
    for (const line of this.cords.lines)
      if (line.target === item.id) this.cords.break(line, false);
  }
  private attach() {
    const h = this.host,
      line = this.coreLine(),
      bottle = h.items.get(ids.bottle),
      hook = h.items.get(ids.hook);
    if (!line || !bottle || !hook || !h.items.has(ids.cloud)) return false;
    h.release(bottle);
    h.release(hook);
    h.remove(hook);
    line.target = bottle.id;
    const anchor = this.cords.anchor(line)!;
    this.releaseActor(bottle);
    bottle.body.x = anchor.x;
    bottle.body.y = anchor.y + line.length + bottle.h * 0.43;
    bottle.body.vx = bottle.body.vy = bottle.body.angle = bottle.body.omega = 0;
    bottle.body.sync();
    this.attached = true;
    this.litAt = h.time;
    bottle.tone = 1;
    emitCloudRoomLight(h.particles, bottle, h.random, true);
    this.lights = [...h.items.values()]
      .filter((i) => i.prop === 'dream-jar')
      .sort(
        (a, b) =>
          Math.hypot(a.body.x - bottle.body.x, a.body.y - bottle.body.y) -
          Math.hypot(b.body.x - bottle.body.x, b.body.y - bottle.body.y),
      )
      .map((i) => i.id);
    const star = h.items.get('actor-comet');
    this.starFrom = star ? { x: star.body.x, y: star.body.y } : undefined;
    this.setPhase('lighting');
    for (const item of h.items.values())
      if (item.actor && !h.held(item)) {
        h.expression(item, 'surprised');
        item.until = h.time + 1100 + this.lights.length * timing.lightStep;
      }
    return true;
  }
  private manualAttach() {
    if (this.attached || ['arrive', 'notice', 'lift'].includes(this.phase))
      return;
    const h = this.host,
      bottle = h.items.get(ids.bottle),
      hook = h.items.get(ids.hook),
      line = this.coreLine();
    if (!bottle || !hook || !line || bottle.hp <= 0) return;
    const tip = this.cords.end(bottle);
    if (
      Math.hypot(tip.x - hook.body.x, tip.y - hook.body.y) <
      Math.max(18, bottle.w * 0.6)
    )
      this.attach();
  }
  /** Runs even after interruption: surviving objects can still complete the connection manually. */
  step() {
    const h = this.host,
      layout = this.layout,
      star = h.items.get('actor-comet'),
      pudding = h.items.get('actor-pudding'),
      bottle = h.items.get(ids.bottle),
      cloud = h.items.get(ids.cloud);
    if (
      !['interrupted', 'done', 'lighting', 'celebrate'].includes(this.phase) &&
      (!cloud ||
        Math.hypot(cloud.body.x - cloud.homeX, cloud.body.y - cloud.homeY) >
          72 ||
        !star ||
        !this.coreLine() ||
        !bottle)
    )
      this.interrupt();
    this.manualAttach();
    const t = h.time - this.at;
    const leaf = h.items.get('actor-sprout');
    if (
      leaf &&
      this.cords.attached(leaf) &&
      h.time >= this.nextFace &&
      !h.held(leaf)
    ) {
      this.nextFace = h.time + 1700 + h.random() * 1500;
      const faces = [
        'looking',
        'wink',
        'content',
        'sleepy',
        'happy',
        'shy',
      ] as const;
      h.expression(leaf, faces[Math.floor(h.random() * faces.length)]!);
    }
    if (this.phase === 'arrive') {
      const entry = smooth(t / 3400);
      this.pose(
        star,
        -70 + entry * (575 + Math.sin(t * 0.00055) * 200),
        h.height * (0.26 + Math.sin(t * 0.0008) * 0.1),
        'looking',
      );
      if (pudding) {
        const entrance = puddingEntrance(t, layout.s),
          landed = t - 7600;
        const lift =
          landed < 0
            ? entrance.lift
            : hop(landed, 1550, (landed > 3000 ? 90 : 70) * layout.s);
        this.pose(
          pudding,
          entrance.x,
          layout.floor - pudding.h * 0.38 - lift,
          landed < 0
            ? 'happy'
            : landed % 1550 < 1000
              ? 'straining'
              : 'disappointed',
        );
        this.poseBottleOnHead(pudding, bottle);
      }
      if (t >= timing.notice && star && !h.held(star)) {
        this.starFrom = { x: star.body.x, y: star.body.y };
        this.puddingFrom = pudding
          ? { x: pudding.body.x, y: pudding.body.y }
          : undefined;
        this.setPhase('notice');
      }
    } else if (this.phase === 'notice') {
      if (!bottle || !pudding) {
        this.interrupt();
        return;
      }
      const p = smooth(t / (timing.lift - timing.notice));
      this.pose(
        star,
        (this.starFrom?.x ?? 600) +
          (bottle.body.x - 66 * layout.s - (this.starFrom?.x ?? 600)) * p,
        (this.starFrom?.y ?? 200) +
          (bottle.body.y - 12 * layout.s - (this.starFrom?.y ?? 200)) * p,
        'surprised',
      );
      const land = smooth(t / 550),
        ground = layout.floor - pudding.h * 0.38;
      this.pose(
        pudding,
        500,
        (this.puddingFrom?.y ?? ground) +
          (ground - (this.puddingFrom?.y ?? ground)) * land,
        'looking',
      );
      this.poseBottleOnHead(pudding, bottle);
      if (p >= 1) {
        this.from = { x: bottle.body.x, y: bottle.body.y };
        this.setPhase('lift');
      }
    } else if (this.phase === 'lift') {
      const hook = h.items.get(ids.hook);
      if (!bottle || !hook) {
        this.interrupt();
        return;
      }
      const p = smooth(t / (timing.hang - timing.lift));
      const x =
        (this.from?.x ?? 500) +
        (hook.body.x - (this.from?.x ?? 500)) * p +
        Math.sin(p * Math.PI) * 24 * layout.s;
      const y =
        (this.from?.y ?? 500) +
        (this.cords.end(hook).y + bottle.h * 0.43 - (this.from?.y ?? 500)) * p;
      this.pose(bottle, x, y, 'idle');
      this.pose(
        star,
        x - (66 - 4 * p) * layout.s,
        y - (12 - 2 * p) * layout.s - Math.sin(p * Math.PI) * 18 * layout.s,
        p > 0.8 ? 'happy' : 'determined',
      );
      if (pudding) {
        this.pose(pudding, 500, layout.floor - pudding.h * 0.38, 'excited');
      }
      if (p >= 1) this.attach();
    } else if (this.phase === 'lighting') {
      for (let n = 0; n < this.lights.length; n++) {
        const jar = h.items.get(this.lights[n]!);
        if (jar && !jar.tone && t > 700 + n * timing.lightStep) {
          jar.tone = 1;
          emitCloudRoomLight(h.particles, jar, h.random, true);
          h.changed();
        }
      }
      if (star?.scripted)
        this.pose(
          star,
          this.starFrom?.x ?? 500 - 62 * layout.s,
          (this.starFrom?.y ?? layout.hookY + 20 * layout.s) +
            Math.sin(t * 0.002) * 2 * layout.s,
          'surprised',
        );
      if (pudding?.scripted)
        this.pose(pudding, 500, layout.floor - pudding.h * 0.38, 'surprised');
      // Hanging sprout participates without leaving its string.
      if (leaf && !h.held(leaf)) h.expression(leaf, 'surprised');
      if (t > 1100 + this.lights.length * timing.lightStep) {
        if (star && !h.held(star)) {
          this.script(star);
          this.starFrom = { x: star.body.x, y: star.body.y };
        }
        if (pudding && !h.held(pudding)) {
          this.puddingFrom = { x: pudding.body.x, y: pudding.body.y };
          this.script(pudding);
        }
        this.setPhase('celebrate');
      }
    } else if (this.phase === 'celebrate') {
      if (pudding?.scripted)
        this.pose(
          pudding,
          pudding.body.x,
          (this.puddingFrom?.y ?? layout.floor - pudding.h * 0.38) +
            (layout.floor -
              pudding.h * 0.38 -
              (this.puddingFrom?.y ?? layout.floor - pudding.h * 0.38)) *
              smooth(t / 300) -
            hop(t, 540, 32 * layout.s),
          Math.floor(t / 700) % 2 ? 'excited' : 'happy',
        );
      if (star?.scripted && !h.held(star)) {
        const beat = Math.min(4, Math.floor(t / 520));
        if (beat !== this.blink) {
          this.blink = beat;
          const from = { x: star.body.x, y: star.body.y };
          const to = {
            x: 500 + (beat % 2 ? 100 : -100) * layout.s,
            y: layout.hookY - 28 * layout.s + (beat % 2 ? 9 : -9) * layout.s,
          };
          emitCometBlink(h.particles, from, to, star.w);
          this.pose(star, to.x, to.y, beat % 2 ? 'wink' : 'twinkle');
        }
      }
      if (leaf && !h.held(leaf))
        h.expression(leaf, Math.floor(t / 850) % 2 ? 'wink' : 'happy');
      if (t > timing.celebrate) {
        this.setPhase('done');
        for (const item of h.items.values())
          if (item.scripted && !this.cords.attached(item))
            this.releaseActor(item);
        h.finish({ sprout: 'happy', comet: 'happy', pudding: 'happy' });
      }
    }
    if (h.time > this.nextParticle) {
      this.nextParticle = h.time + 240;
      for (const item of h.items.values())
        if (
          item.tone > 0 &&
          ['dream-jar', 'dream-elixir'].includes(item.prop ?? '')
        )
          emitCloudRoomLight(h.particles, item, h.random);
    }
  }
  physics() {
    this.cords.step();
  }
  get lightAge() {
    return this.litAt === undefined
      ? -1
      : Math.max(0, this.host.time - this.litAt);
  }
  paint(ctx: CanvasRenderingContext2D) {
    this.cords.paint(ctx);
    for (const item of this.host.items.values())
      if (item.prop === 'dream-jar' || item.prop === 'dream-elixir')
        paintCloudRoomLight(
          ctx,
          item,
          this.host.time,
          this.phase === 'lift' && item.id === ids.bottle,
        );
  }
  dispose() {
    for (const body of this.frame) this.host.world.remove(body);
    this.frame = [];
    this.cords.dispose();
  }
}
