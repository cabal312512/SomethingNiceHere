import {
  companionCatalog,
  type CompanionKind,
} from '@snh/contracts/companions';
import type { CoreEntity, CoreItem } from './core-types';
import type { SceneHost } from './scene-host';
import { HomeTourHighlight, homeTour, tourLine } from './home-tour';
import { emitCometTrail } from '../../companions/comet-effects';
import {
  emitObjectImpact,
  type CompanionParticle,
} from '../../companions/companion-effects';
import { laserTiming } from '../../companions/companion-combat';
import { paintCompanionLaser } from '../../companions/companion-combat-paint';
import { updateCordStrain } from './elastic-cord';
type SkyHost = Pick<
  SceneHost,
  | 'height'
  | 'time'
  | 'dt'
  | 'locale'
  | 'activity'
  | 'world'
  | 'items'
  | 'cues'
  | 'add'
  | 'unlock'
  | 'expression'
  | 'say'
  | 'finish'
  | 'changed'
  | 'random'
> & {
  readonly particles: CompanionParticle[];
  held(item: CoreItem): boolean;
  destroy(item: CoreItem): void;
  remove(item: CoreItem): void;
  cancel(): void;
};
type Tether = {
  strain?: number;
  balloon: string;
  load: string;
  offset: number;
  length: number;
};
export type SkySnapshot = { elapsed: number; leafPaused: boolean };
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const smooth = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
export const skyTiming = {
  entry: 3500,
  line: 2800,
  starEntry: 450,
  starExit: 600,
  afterTour: 400,
  laser: laserTiming.charge + laserTiming.sustain + laserTiming.fade,
} as const;
export function skyLayout(height: number) {
  const h = Math.min(280, height * 0.4);
  return { x: 650, y: height * 0.59, w: 440, h };
}
/** The sky owns its short performance and physical suspension, never a second physics world. */
export class SkyDirector {
  private highlight = new HomeTourHighlight();
  private caught = false;
  private beam?: {
    x: number;
    y: number;
    angle: number;
    size: number;
    start: number;
    duration: number;
  };
  private tethers: Tether[] = [];
  private elapsed = 0;
  private lastTime = 0;
  private leafPaused = false;
  private returning?: { x: number; y: number; start: number };
  constructor(private host: SkyHost) {}
  private prop(
    entity: Omit<CoreEntity, 'tone' | 'expression'>,
    x: number,
    y: number,
  ) {
    return this.host.add({ ...entity, expression: 'idle', tone: 0 }, x, y);
  }
  private actor(kind: CompanionKind, x: number, y: number) {
    const c = companionCatalog[kind];
    const item = this.host.add(
      {
        id: `actor-${kind}`,
        actor: kind,
        w: 77,
        h: 77,
        color: c.color,
        material: 'cloth',
        hp: c.hp,
        expression: 'happy',
        tone: 0,
      },
      x,
      y,
    );
    item.scripted = true;
    this.host.world.remove(item.body);
    return item;
  }
  populate() {
    const h = this.host,
      layout = skyLayout(h.height);
    const screen = this.prop(
      {
        id: 'sky-screen',
        prop: 'sky-screen',
        w: layout.w,
        h: layout.h,
        hp: 1160,
        material: 'ceramic',
        color: '#c9ecf7',
      },
      layout.x,
      layout.y,
    );
    screen.body.group = 421;
    const colors = ['#ff85b3', '#ad8fff', '#ffd369', '#5edfc7', '#75bfff'];
    const lengths = [91, 129, 108, 137, 95],
      sizes = [66, 85, 73, 62, 79];
    for (let i = 0; i < 5; i++) {
      const offset = (i - 2) * 0.205,
        size = sizes[i]!;
      const item = this.prop(
        {
          id: `sky-balloon-${i}`,
          prop: 'sky-balloon',
          w: size,
          h: size * 1.2,
          hp: 304,
          material: 'cloth',
          color: colors[i]!,
        },
        layout.x + offset * layout.w,
        layout.y - layout.h * 0.46 - lengths[i]! - size * 0.44,
      );
      item.body.group = 421;
    }
    for (const [i, x, y, color] of [
      [0, 135, 0.31, '#ffb17d'],
      [1, 915, 0.63, '#b193fc'],
    ] as const) {
      const balloon = this.prop(
        {
          id: `solo-balloon-${i}`,
          prop: 'sky-balloon',
          w: 54,
          h: 65,
          hp: 304,
          material: 'cloth',
          color,
        },
        x,
        h.height * y,
      );
      const charm = this.prop(
        {
          id: `sky-charm-${i}`,
          prop: 'sky-charm',
          w: i ? 50 : 42,
          h: i ? 44 : 52,
          variant: i,
          hp: 520,
          material: 'cloth',
          color: i ? '#f7d797' : '#b8e8df',
        },
        x + 4,
        h.height * y + 65 * 0.44 + 67 + (i ? 44 : 52) * 0.46,
      );
      balloon.body.group = charm.body.group = 422 + i;
    }
    for (const [i, x, y, w, tall, variant] of [
      [0, 0.12, 0.11, 155, 82, 0],
      [1, 0.31, 0.085, 125, 65, 1],
      [2, 0.95, 0.27, 82, 60, 2],
      [3, 0.19, 0.85, 238, 85, 3],
      [4, 0.57, 0.92, 215, 87, 0],
      [5, 0.89, 0.87, 183, 77, 1],
    ] as const) {
      const cloud = h.add(
        {
          id: `sky-cloud-${i}`,
          prop: 'cloud',
          w,
          h: tall,
          hp: 800,
          material: 'cloud',
          color: '#e9f8ff',
          expression: 'idle',
          tone: 0,
          variant,
        },
        x * 1000,
        y * h.height,
        false,
        true,
      );
      cloud.body.group = 421;
    }
    this.actor('sprout', -65, h.height * 0.49);
    this.restore();
  }
  restore(snapshot?: SkySnapshot) {
    this.elapsed = snapshot?.elapsed ?? this.host.time;
    this.lastTime = this.host.time;
    this.leafPaused = snapshot?.leafPaused ?? false;
    this.tethers = [
      ...Array.from({ length: 5 }, (_, i) => ({
        balloon: `sky-balloon-${i}`,
        load: 'sky-screen',
        offset: (i - 2) * 0.205,
        length: [91, 129, 108, 137, 95][i]!,
      })),
      ...[0, 1].map((i) => ({
        balloon: `solo-balloon-${i}`,
        load: `sky-charm-${i}`,
        offset: 0,
        length: 67,
      })),
    ];
    this.caught = this.host.cues.has(129);
  }
  capture(): SkySnapshot {
    return { elapsed: this.elapsed, leafPaused: this.leafPaused };
  }
  private endpoints(tether: Tether) {
    const { items } = this.host,
      balloon = items.get(tether.balloon),
      load = items.get(tether.load);
    if (!balloon || !load || balloon.detached) return;
    const a = load.body.angle,
      dx = load.w * tether.offset,
      dy = -load.h * 0.46;
    return {
      balloon,
      load,
      from: {
        x: load.body.x + dx * Math.cos(a) - dy * Math.sin(a),
        y: load.body.y + dx * Math.sin(a) + dy * Math.cos(a),
      },
      to: {
        x: balloon.body.x - Math.sin(balloon.body.angle) * balloon.h * 0.44,
        y: balloon.body.y + Math.cos(balloon.body.angle) * balloon.h * 0.44,
      },
    };
  }
  physics() {
    const h = this.host;
    for (const tether of this.tethers) {
      const ends = this.endpoints(tether);
      if (!ends) continue;
      const { load, balloon, from, to } = ends,
        b = balloon.body,
        p = load.body;
      const dx = to.x - from.x,
        dy = to.y - from.y,
        length = Math.hypot(dx, dy) || 1;
      tether.strain = updateCordStrain(
        tether.strain ?? 0,
        length,
        tether.length,
        170,
        h.dt,
      );
      if (tether.strain > 0.12) {
        balloon.detached = true;
        h.changed();
        continue;
      }
      const shares = tether.load === 'sky-screen' ? 5 : 1;
      const stiffness = (p.mass * 50) / shares;
      const damping = Math.sqrt(stiffness * b.mass) * 1.4;
      const radialSpeed = ((b.vx - p.vx) * dx + (b.vy - p.vy) * dy) / length;
      const tension = clamp(
        (length - (tether.length - h.world.gravity / 50)) * stiffness +
          radialSpeed * damping,
        0,
        p.mass * h.world.gravity * 2,
      );
      p.force((dx / length) * tension, (dy / length) * tension, from);
      b.force((-dx / length) * tension, (-dy / length) * tension);
      b.force(0, -h.world.gravity * (b.mass + p.mass / shares));
      b.vx *= Math.exp(-h.dt * 0.8);
      b.vy *= Math.exp(-h.dt * 0.65);
      b.omega += (-b.angle * 3 - b.omega * 2) * h.dt;
      p.vx *= Math.exp(-h.dt * 0.25);
      p.vy *= Math.exp(-h.dt * 0.25);
      p.omega *= Math.exp(-h.dt * 0.7);
    }
    for (const item of h.items.values())
      if (
        item.prop === 'sky-balloon' &&
        (item.detached ||
          !this.tethers.some(
            (t) => t.balloon === item.id && h.items.has(t.load),
          ))
      ) {
        item.body.force(0, -h.world.gravity * item.body.mass * 1.08);
        item.body.vx *= Math.exp(-h.dt);
        item.body.vy *= Math.exp(-h.dt * 0.8);
      }
  }
  private pose(
    item: CoreItem,
    x: number,
    y: number,
    expression: CoreItem['expression'],
  ) {
    if (this.host.held(item)) return;
    const b = item.body;
    if (item.actor === 'sprout' && this.returning) {
      const blend = smooth((this.host.time - this.returning.start) / 600);
      x = this.returning.x + (x - this.returning.x) * blend;
      y = this.returning.y + (y - this.returning.y) * blend;
      if (blend >= 1) this.returning = undefined;
    }
    b.vx = (x - b.x) / Math.max(0.008, this.host.dt);
    b.vy = (y - b.y) / Math.max(0.008, this.host.dt);
    b.x = x;
    b.y = y;
    b.angle = clamp(b.vx * 0.00015, -0.22, 0.22);
    b.sync();
    this.host.expression(item, expression);
  }
  private releaseActors() {
    for (const item of this.host.items.values())
      if (item.scripted && item.actor) {
        item.scripted = false;
        this.host.world.add(item.body);
        item.body.vx = item.body.vy = 0;
        item.mode = 'hover';
        item.next = this.host.time + 1800;
        item.until = this.host.time + 1800;
        item.homeX = item.body.x;
        item.homeY = item.body.y;
      }
  }
  interrupt() {
    // Generic world interactions cannot cancel this introduction.
    if (this.host.items.has('sky-screen')) return;
    this.cancelIntroduction();
  }
  private cancelIntroduction() {
    if (this.host.activity !== 'playing') return;
    this.highlight.clear();
    this.beam = undefined;
    const leaf = this.host.items.get('actor-sprout');
    for (const item of this.host.items.values()) {
      item.bubble = undefined;
      item.bubbleUntil = 0;
    }
    this.host.cancel();
    this.releaseActors();
    if (leaf) {
      this.host.expression(leaf, 'surprised');
      this.host.say(
        leaf,
        ['啊', 'Ah!', 'あっ', '앗'][
          ['zh', 'en', 'ja', 'ko'].indexOf(this.host.locale)
        ]!,
      );
    }
    this.host.changed();
  }
  interact(item: CoreItem) {
    const h = this.host;
    if (item.actor === 'comet' && item.scripted) {
      this.caught = true;
      h.cues.add(129);
      this.highlight.clear();
      this.beam = undefined;
      for (const actor of h.items.values()) {
        actor.bubble = undefined;
        actor.bubbleUntil = 0;
      }
      this.releaseActors();
      h.expression(item, 'disappointed');
      h.say(
        item,
        ['被逮到了..', 'Caught me..', '捕まっちゃった..', '잡혔네..'][
          ['zh', 'en', 'ja', 'ko'].indexOf(h.locale)
        ]!,
      );
      h.finish({ comet: 'disappointed', sprout: 'surprised' });
      return true;
    }
    if (h.activity === 'playing' && item.actor === 'sprout') {
      this.pauseLeaf(item);
      return true;
    }
    return false;
  }
  damaged(item: CoreItem) {
    if (this.host.activity === 'playing' && item.actor === 'sprout')
      this.pauseLeaf(item);
  }
  broken(item: CoreItem) {
    if (item.id === 'sky-screen' && !this.host.cues.has(128))
      this.cancelIntroduction();
  }
  private pauseLeaf(item: CoreItem) {
    this.leafPaused = true;
    this.highlight.clear();
    this.returning = undefined;
    item.bubble = undefined;
    item.bubbleUntil = 0;
    this.host.changed();
  }
  private advance(leaf: CoreItem) {
    const h = this.host,
      delta = h.time - this.lastTime;
    this.lastTime = h.time;
    if (this.leafPaused) {
      if (
        h.held(leaf) ||
        h.time < Math.max(leaf.until, leaf.hitUntil, leaf.bubbleUntil)
      )
        return false;
      this.leafPaused = false;
      this.returning = { x: leaf.body.x, y: leaf.body.y, start: h.time };
      // Repeat the interrupted sentence rather than skipping it or resuming silently.
      if (this.elapsed < skyTiming.entry) h.cues.delete(99);
      else
        h.cues.delete(
          100 + Math.floor((this.elapsed - skyTiming.entry) / skyTiming.line),
        );
    }
    this.elapsed += Math.max(0, delta);
    return true;
  }
  directs(item: CoreItem) {
    return !!item.scripted;
  }
  direct() {
    const h = this.host,
      leaf = h.items.get('actor-sprout');
    if (!leaf || h.activity !== 'playing') return;
    if (!h.items.has('sky-screen') && !h.cues.has(128)) {
      this.interrupt();
      return;
    }
    if (!this.advance(leaf)) return;
    const t = this.elapsed,
      layout = skyLayout(h.height),
      panel = h.items.get('sky-screen');
    const tourEnd = skyTiming.entry + homeTour.length * skyTiming.line;
    const arrival = tourEnd + skyTiming.afterTour;
    const attack = arrival + skyTiming.starEntry;
    const exit = attack + skyTiming.laser + 80;
    if (t < tourEnd) {
      const enter = smooth(t / 1800);
      this.pose(
        leaf,
        -65 + enter * 388,
        layout.y - 12 + Math.sin(t * 0.002) * 9,
        t < skyTiming.entry ? 'flying' : 'happy',
      );
      if (t >= 650 && !h.cues.has(99)) {
        const line = [
          '我来介绍一下吧',
          'Let me show you around.',
          'ちょっと紹介するね。',
          '내가 소개해 줄게.',
        ][['zh', 'en', 'ja', 'ko'].indexOf(h.locale)]!;
        if (h.say(leaf, line)) h.cues.add(99);
      }
      if (t >= skyTiming.entry) {
        const index = Math.floor((t - skyTiming.entry) / skyTiming.line);
        this.highlight.set(index);
        if (!h.cues.has(100 + index) && h.say(leaf, tourLine(index, h.locale)))
          h.cues.add(100 + index);
      }
    } else {
      this.highlight.clear();
      this.pose(
        leaf,
        323,
        layout.y - 16 + Math.sin(t * 0.002) * 8,
        t >= attack + laserTiming.charge ? 'surprised' : 'looking',
      );
      if (t >= arrival && !h.cues.has(120)) {
        h.cues.add(120);
        this.actor('comet', -65, layout.y - layout.h * 0.8);
        h.changed();
      }
      const star = h.items.get('actor-comet');
      if (star && !this.caught) {
        const inProgress = smooth((t - arrival) / skyTiming.starEntry);
        const outProgress = smooth((t - exit) / skyTiming.starExit);
        this.pose(
          star,
          t < exit ? -65 + inProgress * 345 : 280 - outProgress * 410,
          layout.y - layout.h * 0.8 + Math.sin(t * 0.003) * 5,
          t >= exit ? 'happy' : 'excited',
        );
        emitCometTrail(
          h.particles,
          { ...star.body, w: star.w, h: star.h },
          h.time,
          h.dt * 1000,
          t < attack || t > exit,
        );
        if (t >= attack && t < attack + skyTiming.laser) {
          const target = panel?.body ?? { x: layout.x, y: layout.y };
          this.beam = {
            x: star.body.x,
            y: star.body.y,
            angle: Math.atan2(target.y - star.body.y, target.x - star.body.x),
            size: star.w,
            start: attack,
            duration: skyTiming.laser,
          };
          if (panel && t > attack + laserTiming.charge)
            panel.hitUntil = h.time + 80;
          if (
            panel &&
            t >= attack + laserTiming.charge + 600 &&
            !h.cues.has(128)
          ) {
            h.cues.add(128);
            emitObjectImpact(
              h.particles,
              { ...panel.body, w: panel.w, h: panel.h },
              2.2,
              h.random,
            );
            h.destroy(panel);
          }
        } else this.beam = undefined;
        if (outProgress >= 1) {
          h.remove(star);
          this.releaseActors();
          h.finish({ sprout: 'surprised' });
        }
      }
    }
  }
  paint(ctx: CanvasRenderingContext2D) {
    const h = this.host;
    ctx.save();
    ctx.lineCap = 'round';
    for (const tether of this.tethers) {
      const ends = this.endpoints(tether);
      if (!ends) continue;
      const { from, to } = ends,
        bow = Math.sin(h.time * 0.0015 + from.x) * 3;
      ctx.strokeStyle = '#f2fcffbb';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(
        (from.x + to.x) / 2 + bow,
        (from.y + to.y) / 2,
        to.x,
        to.y,
      );
      ctx.stroke();
      ctx.strokeStyle = '#b2d5de66';
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
    ctx.restore();
    if (this.beam)
      paintCompanionLaser(ctx, this.beam, this.elapsed, 1000, h.height);
  }
  dispose() {
    this.highlight.clear();
  }
}
