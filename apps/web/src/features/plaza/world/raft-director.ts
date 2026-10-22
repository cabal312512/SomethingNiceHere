import {
  companionCatalog,
  companionSize,
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { cloudMotion } from '../../companions/cloud-behavior';
import {
  emitCompanionBurst,
  type CompanionParticle,
} from '../../companions/companion-effects';
import type { CoreItem, CoreEntity } from './core-types';
import type { SceneHost } from './scene-host';
import { raftLayout, raftTiming as timing } from './raft-layout';
import { RaftWeather } from './raft-weather';
import { SeaLife, isSeaProp } from './sea-life';

type RaftHost = SceneHost & {
  readonly particles: CompanionParticle[];
  held(item: CoreItem): boolean;
  release(item: CoreItem): void;
  remove(item: CoreItem): void;
};
type Attachment = { id: string; x: number; y: number };
export type RaftSnapshot = {
  released: string[];
  attachments: Attachment[];
  rescueCalled: boolean;
  sailBroken: boolean;
  finishedAt?: number;
  cleared: boolean;
  sunFrom?: { x: number; y: number };
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v: number) => {
  v = clamp(v);
  return v * v * (3 - 2 * v);
};
function jump(t: number, period: number, height: number) {
  const p = (Math.max(0, t) % period) / period,
    air = clamp(p / 0.61);
  return height * 4 * air * (1 - air);
}
/** The environment has an unconditional clock. Entity choreography only addresses living, available residents. */
export class RaftDirector {
  private readonly rainClouds: CoreItem[] = [];
  readonly weather: RaftWeather;
  private sea: SeaLife;
  private layout: ReturnType<typeof raftLayout>;
  private released = new Set<string>();
  private attachments: Attachment[] = [];
  private rescueCalled = false;
  private sailBroken = false;
  private finishedAt?: number;
  private cleared = false;
  private sunFrom?: { x: number; y: number };
  private nextSplash = 0;
  constructor(private host: RaftHost) {
    this.layout = raftLayout(host.height);
    this.weather = new RaftWeather(host.height, host.particles);
    this.sea = new SeaLife(host);
  }
  private get raft() {
    return this.host.items.get('sea-raft');
  }
  private get cast() {
    return ['tide', 'ember', 'moss', 'sprout', 'cloud']
      .map((kind) => this.host.items.get(`actor-${kind}`))
      .filter((i): i is CoreItem => !!i && !i.away && i.hp > 0);
  }
  get performing() {
    return (
      this.finishedAt === undefined ||
      (this.host.time >= this.finishedAt + timing.dryDelay && !this.cleared)
    );
  }
  private scripted(item: CoreItem) {
    item.scripted = true;
    this.host.world.remove(item.body);
  }
  private release(item: CoreItem) {
    if (!item.scripted) return;
    item.scripted = false;
    if (!this.host.held(item)) {
      item.body.static = false;
      item.body.invMass = item.mass;
      item.body.invInertia = item.inertia;
    }
    this.host.world.add(item.body);
    item.body.wake();
    item.next = this.host.time + 1700;
    item.until = this.host.time + 1200;
    if (item.actor) item.flying = defaultFlyingCompanions.includes(item.actor);
    if (item.cloud) {
      item.cloud.x = item.body.x;
      item.cloud.y = item.body.y;
    }
  }
  private actor(kind: CompanionKind, x: number, y: number) {
    const p = this.layout,
      c = companionCatalog[kind],
      size = companionSize(kind, 62 * p.scale);
    const item = this.host.add(
      {
        id: `actor-${kind}`,
        actor: kind,
        w: size,
        h: size,
        hp: c.hp,
        material: 'cloth',
        color: c.color,
        expression: 'happy',
        tone: 0,
        flying: kind === 'sprout' || kind === 'cloud',
      },
      x,
      y,
    );
    if (kind === 'cloud') item.cloud = cloudMotion(x, y);
    this.scripted(item);
    return item;
  }
  private prop(
    entity: Omit<CoreEntity, 'expression' | 'tone'>,
    x: number,
    y: number,
  ) {
    return this.host.add({ ...entity, expression: 'idle', tone: 0 }, x, y);
  }
  private attach(item: CoreItem, x: number, y: number) {
    this.attachments.push({ id: item.id, x, y });
    this.scripted(item);
  }
  private deck(offset: number, lift = 0) {
    const raft = this.raft,
      p = this.layout,
      angle = raft?.body.angle ?? 0,
      x = raft?.body.x ?? 500,
      y = raft?.body.y ?? p.water - 7 * p.scale,
      dy = -p.hull * 0.3 - lift;
    return {
      x: x + Math.cos(angle) * offset - Math.sin(angle) * dy,
      y: y + Math.sin(angle) * offset + Math.cos(angle) * dy,
      angle,
    };
  }
  populate() {
    this.sea.populate();
    const h = this.host,
      p = this.layout,
      s = p.scale;
    this.prop(
      {
        id: 'sea-raft',
        prop: 'sea-raft',
        w: p.width,
        h: p.hull,
        color: '#e6c18f',
        material: 'wood',
        hp: 7200,
      },
      500,
      p.water - 7 * s,
    );
    const sail = this.prop(
      {
        id: 'sea-sail',
        prop: 'sea-sail',
        w: 180 * s,
        h: 240 * s,
        color: '#f4edcd',
        material: 'cloth',
        hp: 1700,
      },
      500,
      0,
    );
    this.attach(sail, 30 * s, -p.hull * 0.3 - sail.h * 0.46);
    for (const side of [-1, 1]) {
      const rail = this.prop(
        {
          id: `sea-rail-${side}`,
          prop: 'sea-rail',
          w: 78 * s,
          h: 75 * s,
          color: '#e6c18f',
          material: 'wood',
          hp: 1400,
        },
        0,
        0,
      );
      this.attach(rail, side * p.width * 0.425, -p.hull * 0.3 - rail.h * 0.39);
    }
    // A few separate, movable supplies, leaving the middle deck free for the cast.
    for (const [id, prop, dx, w, height, color] of [
      ['sea-basket', 'basket', -226, 50, 41, '#cbb18a'],
      ['sea-bucket', 'pond-bucket', 231, 39, 43, '#a5dcd9'],
      ['sea-cup', 'mug', 199, 25, 28, '#e9d4ad'],
    ] as const) {
      const item = this.prop(
        { id, prop, w: w * s, h: height * s, color, material: 'wood', hp: 860 },
        0,
        0,
      );
      this.attach(item, dx * s, -p.hull * 0.3 - item.h * 0.44);
    }
    for (const [kind, dx] of [
      ['tide', -145],
      ['ember', -28],
      ['moss', 115],
    ] as const) {
      const at = this.deck(dx * s, 62 * s * 0.38);
      this.actor(kind, at.x, at.y);
    }
    const at = this.deck(-195 * s, 150 * s);
    this.actor('sprout', at.x, at.y);
    const sun = h.add(
      {
        id: 'sun',
        prop: 'sun',
        w: 128 * s,
        h: 128 * s,
        color: '#ffe18d',
        material: 'cloud',
        hp: 1320,
        expression: 'happy',
        tone: 0,
      },
      p.sun.x,
      p.sun.y,
      false,
      true,
    );
    sun.next = 2000;
    this.moveAttachments();
  }
  blocksInteraction(item: CoreItem) {
    return (
      item.prop === 'sun' && this.host.time >= timing.flee && !this.cleared
    );
  }
  interact(item: CoreItem) {
    if (item.prop === 'cloud' || (item.prop === 'sea-sail' && item.detached)) {
      this.release(item);
      item.homeX = item.body.x;
      item.homeY = item.body.y;
    }
    if (item.actor) {
      this.released.add(item.id);
      this.release(item);
    }
    const index = this.attachments.findIndex((a) => a.id === item.id);
    if (index >= 0) {
      this.attachments.splice(index, 1);
      item.detached = true;
      this.release(item);
    }
    // Weather and the two performances are intentionally never cancelled by interaction.
    return false;
  }
  dropped(item: CoreItem) {
    this.sea.dropped(item);
    if (item.prop === 'cloud') {
      item.homeX = item.body.x;
      item.homeY = item.body.y;
    }
  }
  broken(item: CoreItem) {
    if (isSeaProp(item.prop ?? '')) {
      emitCompanionBurst(
        this.host.particles,
        item.body.x,
        item.body.y,
        item.color,
        12,
        0.6,
        this.host.random,
      );
    }
    this.attachments = this.attachments.filter((a) => a.id !== item.id);
    if (item.id === 'sea-raft') {
      for (const a of this.attachments) {
        const child = this.host.items.get(a.id);
        if (child) this.release(child);
      }
      this.attachments = [];
      for (const actor of this.cast) {
        this.released.add(actor.id);
        this.release(actor);
      }
    }
  }
  controls(item: CoreItem) {
    return (
      !!item.scripted ||
      (!!item.actor &&
        this.finishedAt === undefined &&
        this.host.time >= timing.rain &&
        !this.released.has(item.id))
    );
  }
  private crowd(actor: CoreItem, index: number) {
    const h = this.host,
      raft = this.raft;
    if (!raft || h.held(actor)) return;
    if (actor.scripted) this.release(actor);
    const b = actor.body,
      age = h.time - timing.rain,
      target =
        raft.body.x + Math.sin(h.time * 0.0021 + index * 2.4) * actor.w * 0.15,
      response = 1 - Math.exp(-h.dt * 3.5);
    b.vx +=
      (Math.max(-140, Math.min(140, (target - b.x) * 3)) - b.vx) * response;
    actor.flying = false;
    if (actor.actor === 'sprout' && age < 2200) {
      b.force(0, -h.world.gravity / actor.mass);
      const deck = this.deck(0, actor.h * 0.38);
      b.vy += ((deck.y - b.y) * 2 - b.vy) * response;
    }
    const deck = this.deck(b.x - raft.body.x, actor.h * 0.38),
      near = Math.abs(b.y - deck.y) < actor.h * 0.65;
    if (near && h.time > actor.next) {
      b.vy = Math.min(
        b.vy,
        -(h.time >= timing.celebrate ? 115 : 38) - (index % 3) * 8,
      );
      actor.next =
        h.time + (h.time >= timing.celebrate ? 700 : 450) + h.random() * 550;
    }
    b.omega +=
      (-b.angle * 9 + Math.sin(h.time * 0.004 + index) * 0.7 - b.omega * 3) *
      h.dt;
    const scared = h.time < timing.shelter + 1200;
    if (h.time > actor.hitUntil)
      h.expression(
        actor,
        scared
          ? (['scared', 'surprised', 'straining', 'scared'] as const)[
              (Math.floor(h.time / 650) + index) % 4
            ]!
          : (['happy', 'wink', 'excited', 'content'] as const)[
              (Math.floor(h.time / 750) + index) % 4
            ]!,
      );
    b.wake();
  }
  private pose(
    item: CoreItem | undefined,
    x: number,
    y: number,
    face: CoreItem['expression'],
    angle = 0,
  ) {
    if (
      !item ||
      item.hp <= 0 ||
      item.away ||
      this.host.held(item) ||
      this.released.has(item.id)
    )
      return;
    const b = item.body,
      dx = x - b.x,
      dy = y - b.y,
      blend = 1 - Math.exp(-this.host.dt * 12),
      limit = 680 * this.host.dt,
      distance = Math.hypot(dx, dy),
      step = Math.min(blend, distance > 0 ? limit / distance : 1);
    b.vx = (dx * step) / this.host.dt;
    b.vy = (dy * step) / this.host.dt;
    b.x += dx * step;
    b.y += dy * step;
    b.angle +=
      Math.atan2(Math.sin(angle - b.angle), Math.cos(angle - b.angle)) * blend;
    b.omega = 0;
    b.sync();
    if (this.host.time > item.hitUntil) this.host.expression(item, face);
  }
  private moveAttachments() {
    const raft = this.raft;
    if (!raft) return;
    const b = raft.body,
      c = Math.cos(b.angle),
      s = Math.sin(b.angle);
    for (const a of this.attachments) {
      const item = this.host.items.get(a.id);
      if (!item || this.host.held(item)) continue;
      item.body.x = b.x + a.x * c - a.y * s;
      item.body.y = b.y + a.x * s + a.y * c;
      item.body.angle = b.angle;
      item.body.vx = b.vx;
      item.body.vy = b.vy;
      item.body.sync();
    }
  }
  private summonRescue() {
    this.rescueCalled = true;
    const h = this.host,
      p = this.layout;
    this.actor('cloud', -100, p.water - 185 * p.scale);
    p.covers.forEach((c, n) => {
      const cloud = h.add(
        {
          id: `sea-cover-${n}`,
          prop: 'cloud',
          w: c.w,
          h: c.h,
          color: '#effbff',
          material: 'cloud',
          hp: 1440,
          expression: 'idle',
          tone: 0,
          variant: c.variant,
        },
        -c.w - n * 130,
        c.y,
        false,
        true,
      );
      this.scripted(cloud);
    });
  }
  step() {
    const h = this.host,
      p = this.layout,
      s = p.scale,
      t = h.time,
      sun = h.items.get('sun');
    if (t >= timing.thunder && t < timing.flee) {
      for (const actor of this.cast)
        if (!h.held(actor)) h.expression(actor, 'surprised');
      if (sun && !h.held(sun)) h.expression(sun, 'surprised');
    }
    if (t >= timing.flee && sun && !sun.away && this.finishedAt === undefined) {
      if (!this.sunFrom) {
        h.release(sun);
        this.scripted(sun);
        this.sunFrom = { x: sun.body.x, y: sun.body.y };
      }
      const progress = ease((t - timing.flee) / (timing.rain - timing.flee));
      // The sun's escape is authored and cannot be held in place.
      sun.body.x = this.sunFrom.x + (1140 - this.sunFrom.x) * progress;
      sun.body.y = this.sunFrom.y - Math.sin(progress * Math.PI) * 18 * s;
      sun.body.angle = 0;
      sun.body.vx = sun.body.vy = sun.body.omega = 0;
      sun.body.sync();
      h.expression(sun, 'surprised');
      if (progress >= 1) {
        sun.away = true;
        h.changed();
      }
    }
    this.weather.update(t, this.finishedAt);
    if (t >= timing.sail && !this.sailBroken) {
      this.sailBroken = true;
      const sail = h.items.get('sea-sail');
      if (sail) {
        h.release(sail);
        this.attachments = this.attachments.filter((a) => a.id !== sail.id);
        this.release(sail);
        sail.detached = true;
        sail.body.vx += 340 * s;
        sail.body.vy -= 620 * s;
        sail.body.omega += 2.1;
        emitCompanionBurst(
          h.particles,
          sail.body.x - sail.w * 0.25,
          sail.body.y + sail.h * 0.4,
          '#efd6a8',
          18,
          1.1,
          h.random,
        );
      }
    }
    if (t >= timing.arrival && !this.rescueCalled) this.summonRescue();
    if (this.rescueCalled) {
      const entrance = ease(
        (t - timing.arrival - 1200) / (timing.shelter - timing.arrival - 1200),
      );
      p.covers.forEach((c, n) => {
        const cloud = h.items.get(`sea-cover-${n}`);
        if (!cloud || !cloud.scripted || h.held(cloud)) return;
        cloud.body.x = (-c.w - n * 130) * (1 - entrance) + c.x * entrance;
        cloud.body.y = c.y + Math.sin(entrance * Math.PI) * (-12 + n * 3) * s;
        cloud.body.angle = 0;
        cloud.body.sync();
        if (entrance >= 1) {
          cloud.homeX = cloud.body.x;
          cloud.homeY = cloud.body.y;
          this.release(cloud);
        }
      });
    }
    // No missing item can prevent environmental progression or the first ending.
    if (this.finishedAt === undefined) {
      const aboard = this.raft;
      for (const actor of this.cast) {
        if (!aboard && actor.actor !== 'cloud') continue;
        if (this.released.has(actor.id)) continue;
        const index = ['tide', 'ember', 'moss', 'sprout', 'cloud'].indexOf(
          actor.actor!,
        );
        let dx = ([-145, -28, 115, -190, -185][index] ?? 0) * s,
          lift = actor.h * 0.38,
          face: CoreItem['expression'] = (
            ['happy', 'wink', 'excited', 'content'] as const
          )[Math.floor(t / 850 + index) % 4]!;
        if (actor.actor === 'cloud' && t < timing.shelter + 1800) {
          const a = ease((t - timing.arrival) / 2400),
            target = this.deck(-200 * s, 170 * s),
            land = ease((t - timing.shelter) / 1800);
          this.pose(
            actor,
            -100 + (target.x + 100) * a,
            target.y +
              (this.deck(-185 * s, actor.h * 0.38).y - target.y) * land,
            t < timing.shelter ? 'determined' : 'happy',
          );
          continue;
        }
        if (t >= timing.rain) {
          this.crowd(actor, index);
          continue;
        }
        if (t < timing.thunder && actor.actor !== 'sprout') {
          dx += Math.sin(t * (0.0011 + index * 0.00017) + index) * 22 * s;
          lift += jump(
            t + index * 270,
            1100 + index * 210,
            (22 + index * 5) * s,
          );
        } else if (t < timing.rain && actor.actor !== 'sprout')
          face = 'surprised';
        if (actor.actor === 'sprout' && t < timing.rain) {
          dx = (-190 + Math.sin(t * 0.0011) * 85) * s;
          lift = 145 * s + Math.sin(t * 0.002) * 24 * s;
          if (t >= timing.thunder) face = 'surprised';
        }
        const target = this.deck(dx, lift);
        actor.flying =
          actor.actor === 'sprout' ? t < timing.rain : actor.actor === 'cloud';
        this.pose(actor, target.x, target.y, face, target.angle);
      }
      if (t >= timing.finish) {
        this.finishedAt = t;
        for (const actor of this.cast) this.release(actor);
        for (const actor of this.cast) {
          actor.flying = defaultFlyingCompanions.includes(actor.actor!);
          if (actor.cloud) {
            actor.cloud.x = actor.body.x;
            actor.cloud.y = actor.body.y;
          }
        }
        h.finish({
          tide: 'happy',
          ember: 'happy',
          moss: 'happy',
          sprout: 'happy',
          cloud: 'happy',
        });
      }
    }
    if (this.finishedAt !== undefined) {
      const clear = t - this.finishedAt - timing.dryDelay;
      if (clear >= 0 && !this.cleared) {
        p.covers.forEach((_c, n) => {
          const cloud = h.items.get(`sea-cover-${n}`);
          if (!cloud) return;
          // Use physical hovering, not a reset to the original rescue formation.
          cloud.homeX = [500, 130, 870, 300, 710][n]!;
          cloud.homeY = Math.max(
            cloud.h * 0.45 + 15,
            h.height * [0.1, 0.23, 0.27, 0.09, 0.11][n]!,
          );
        });
        if (sun && sun.away && clear >= 2100) {
          const progress = ease((clear - 2100) / 2400);
          sun.away = false;
          this.scripted(sun);
          sun.body.x = 1140 + (p.sun.x - 1140) * progress;
          sun.body.y = p.sun.y;
          sun.body.angle = 0;
          sun.body.sync();
          h.expression(sun, progress < 0.9 ? 'surprised' : 'happy');
          h.changed();
        } else if (sun?.scripted && clear < 4500 && clear >= 2100) {
          const progress = ease((clear - 2100) / 2400);
          sun.body.x = 1140 + (p.sun.x - 1140) * progress;
          sun.body.y = p.sun.y;
          sun.body.sync();
        }
        for (const actor of this.cast)
          if (!h.held(actor)) {
            h.expression(
              actor,
              clear < 4100
                ? 'surprised'
                : Math.floor(clear / 700) % 2
                  ? 'happy'
                  : 'wink',
            );
            actor.until = t + 700;
          }
        if (clear >= timing.clear) {
          this.cleared = true;
          if (sun && !sun.away) {
            sun.homeX = p.sun.x;
            sun.homeY = p.sun.y;
            this.release(sun);
          }
          h.changed();
        }
      }
    }
    this.moveAttachments();
    if (
      this.finishedAt === undefined &&
      t >= timing.arrival &&
      t < timing.shelter + 700
    )
      for (const actor of this.cast) {
        h.expression(actor, 'surprised');
        actor.until = t + 350;
      }
  }
  physics() {
    const h = this.host,
      raft = this.raft,
      water = this.weather.water;
    this.sea.physics(water);
    for (const item of h.items.values()) {
      if (item.away || item.scripted || item.floats || item.flying) continue;
      if (this.sea.ownsWater(item)) continue;
      if (h.held(item)) {
        water.resetContact(item.body);
        continue;
      }
      water.step(
        item.body,
        Math.min(item.w, item.h) * (item === raft ? 0.3 : 0.38),
        h.dt,
        h.time,
        h.world.gravity,
      );
    }
    if (
      raft &&
      !h.held(raft) &&
      water.touchesSurface(raft.body, raft.h * 0.43, h.time)
    ) {
      const b = raft.body,
        storm = this.weather.storm;
      const target =
        storm *
        (Math.sin(h.time * 0.0037) * 0.14 + Math.sin(h.time * 0.0071) * 0.055);
      b.omega +=
        (Math.atan2(Math.sin(target - b.angle), Math.cos(target - b.angle)) *
          16 -
          b.omega * 5.5) *
        h.dt;
      if (storm > 0.15 && h.time > this.nextSplash) {
        this.nextSplash = h.time + 160;
        const side = Math.sin(h.time * 0.004) > 0 ? 1 : -1;
        water.ripple(
          clamp(b.x + side * raft.w * 0.43, 5, 995),
          h.time,
          1 + storm * 0.9,
        );
      }
    }
    if (!raft || h.held(raft)) this.nextSplash = h.time + 180;
    const sail = h.items.get('sea-sail');
    if (sail?.detached && !h.held(sail) && h.time < timing.sail + 2200) {
      // A short gust accelerates an ordinary body; gravity, collisions and buoyancy take over.
      const gust = Math.max(0, 1 - (h.time - timing.sail) / 2200);
      sail.body.force(
        (70 * gust) / sail.mass,
        (-h.world.gravity * gust * 0.6) / sail.mass,
      );
    }
  }
  paint(ctx: CanvasRenderingContext2D) {
    this.rainClouds.length = 0;
    for (const item of this.host.items.values())
      if (item.prop === 'cloud') this.rainClouds.push(item);
    this.weather.paint(
      ctx,
      this.host.time,
      this.host.height,
      this.rainClouds,
      this.raft,
    );
  }
  capture(): RaftSnapshot {
    return {
      released: [...this.released],
      attachments: this.attachments.map((a) => ({ ...a })),
      rescueCalled: this.rescueCalled,
      sailBroken: this.sailBroken,
      finishedAt: this.finishedAt,
      cleared: this.cleared,
      sunFrom: this.sunFrom ? { ...this.sunFrom } : undefined,
    };
  }
  restore(saved: RaftSnapshot | undefined, oldHeight: number) {
    if (!saved) return;
    this.released = new Set(saved.released);
    this.attachments = saved.attachments.map((a) => ({ ...a }));
    this.rescueCalled = saved.rescueCalled;
    this.sailBroken = saved.sailBroken;
    this.finishedAt = saved.finishedAt;
    this.cleared = saved.cleared;
    const ratio = this.host.height / oldHeight;
    this.sunFrom = saved.sunFrom
      ? { x: saved.sunFrom.x, y: saved.sunFrom.y * ratio }
      : undefined;
  }
  resize() {
    this.layout = raftLayout(this.host.height);
    this.weather.resize(this.host.height);
  }
  dispose() {
    this.weather.dispose();
    this.rainClouds.length = 0;
    this.attachments = [];
    this.released.clear();
  }
}
