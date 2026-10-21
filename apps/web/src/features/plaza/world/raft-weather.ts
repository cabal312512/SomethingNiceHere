import type { CoreItem } from './core-types';
import type { CompanionParticle } from '../../companions/companion-particle';
import { ShallowWater } from '../../game/core/shallow-water';
import { raftLayout, raftTiming } from './raft-layout';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  v = clamp(v);
  return v * v * (3 - 2 * v);
};
export const rainSlope = 0.34;
// Fixed irregular seeds avoid visible rows of synchronized rain and allocate nothing per frame.
const fraction = (v: number) => v - Math.floor(v);
const rainSeeds = Array.from({ length: 190 }, (_, n) => ({
  x: fraction(Math.sin(n * 127.1 + 311.7) * 43758.5453),
  phase: fraction(Math.sin(n * 269.5 + 183.3) * 29171.213),
  speed: 0.58 + fraction(Math.sin(n * 419.2 + 19.1) * 17341.127) * 0.3,
}));
type Hull = {
  x: number;
  y: number;
  half: number;
  shoulder: number;
  slope: number;
  limit: number;
};
function hullAt(water: ShallowWater, raft?: CoreItem): Hull | undefined {
  if (!raft) return;
  return {
    x: raft.body.x,
    y: raft.body.y + raft.h * 0.3,
    half: raft.w * 0.49 * Math.max(0.4, Math.cos(raft.body.angle)),
    shoulder: Math.max(25, raft.w * 0.09),
    slope: Math.tan(Math.max(-0.6, Math.min(0.6, raft.body.angle))),
    limit: water.region.surface + 40,
  };
}
function displacedSurface(base: number, x: number, hull?: Hull) {
  if (!hull) return base;
  const blend = smooth((hull.half - Math.abs(x - hull.x)) / hull.shoulder),
    bottom = Math.min(hull.limit, hull.y + (x - hull.x) * hull.slope);
  return base + (Math.max(base, bottom) - base) * blend;
}
/** Hull displacement blends into open waves over a rounded shoulder, with no vertical clipping edge. */
export function raftWaterline(
  water: ShallowWater,
  x: number,
  now: number,
  raft?: CoreItem,
) {
  return displacedSurface(water.surfaceAt(x, now), x, hullAt(water, raft));
}
type RainCloud = {
  x: number;
  c: number;
  s: number;
  rx: number;
  ry: number;
  oy: number;
  dx: number;
  dy: number;
  a: number;
};
function prepareRainClouds(clouds: readonly CoreItem[], out: RainCloud[] = []) {
  let count = 0;
  for (const cloud of clouds) {
    if (cloud.away || cloud.hp <= 0) continue;
    const b = cloud.body,
      c = Math.cos(b.angle),
      s = Math.sin(b.angle),
      rx = cloud.w * 0.44,
      ry = cloud.h * 0.25,
      dx = (rainSlope * c + s) / rx,
      dy = (-rainSlope * s + c) / ry;
    const shape = out[count] ?? (out[count] = {} as RainCloud);
    shape.x = b.x;
    shape.c = c;
    shape.s = s;
    shape.rx = rx;
    shape.ry = ry;
    shape.oy = -b.y - cloud.h * 0.055;
    shape.dx = dx;
    shape.dy = dy;
    shape.a = dx * dx + dy * dy;
    count++;
  }
  out.length = count;
  return out;
}
function preparedRainEnd(
  x: number,
  bottom: number,
  clouds: readonly RainCloud[],
) {
  let end = bottom;
  for (const cloud of clouds) {
    const ox = x - cloud.x,
      px = (ox * cloud.c + cloud.oy * cloud.s) / cloud.rx,
      py = (-ox * cloud.s + cloud.oy * cloud.c) / cloud.ry,
      q = px * cloud.dx + py * cloud.dy,
      discriminant = q * q - cloud.a * (px * px + py * py - 1);
    if (discriminant < 0) continue;
    const hit = (-q - Math.sqrt(discriminant)) / cloud.a;
    if (hit >= 0) end = Math.min(end, hit);
  }
  return end;
}
/** A slanted rain ray stops at the first visible cloud, using its current rotated silhouette. */
export function rainEnd(
  x: number,
  bottom: number,
  clouds: readonly CoreItem[],
) {
  return preparedRainEnd(x, bottom, prepareRainClouds(clouds));
}

/** Weather painting and the existing buoyancy simulation share one moving water surface. */
export class RaftWeather {
  readonly water: ShallowWater;
  rain = 0;
  storm = 0;
  darkness = 0;
  flash = 0;
  private readonly rainClouds: RainCloud[] = [];
  private readonly surfaceSamples = new Map<number, number>();
  constructor(
    height: number,
    private particles: CompanionParticle[],
  ) {
    const p = raftLayout(height);
    this.water = new ShallowWater(
      { left: 0, right: 1000, surface: p.water, bottom: p.sand },
      (x, power, y) => {
        for (let n = 0; n < 24; n++) {
          const a = -Math.PI * (0.1 + n / 30),
            speed = 85 + power * 85 + (n % 5) * 23;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            gravity: 290,
            life: 850,
            max: 850,
            size: n % 5 === 0 ? 3.3 : 1.1 + (n % 4) * 0.55,
            color: n % 3 ? '#c9faff' : '#f0ffff',
            star: false,
            water: true,
          });
        }
        if (this.particles.length > 300)
          this.particles.splice(0, this.particles.length - 300);
      },
    );
  }
  update(now: number, finishedAt?: number) {
    const dry = (finishedAt ?? raftTiming.finish) + raftTiming.dryDelay;
    this.rain =
      smooth((now - raftTiming.rain) / 900) * (1 - smooth((now - dry) / 1200));
    this.storm =
      smooth((now - raftTiming.rain) / 1800) *
      (1 - smooth((now - raftTiming.shelter) / 1700));
    this.darkness = this.rain;
    const t = now - raftTiming.thunder;
    this.flash = Math.max(
      0,
      1 - Math.abs(t - 65) / 65,
      0.68 * (1 - Math.abs(t - 310) / 90),
    );
    this.water.waveStrength =
      (0.75 +
        this.storm * 4.8 +
        smooth((now - raftTiming.shelter) / 1700) * 0.65) *
        (1 - smooth((now - dry) / 1800)) +
      0.16 * smooth((now - dry) / 1800);
  }
  resize(height: number) {
    const p = raftLayout(height);
    this.water.region = {
      left: 0,
      right: 1000,
      surface: p.water,
      bottom: p.sand,
    };
  }
  paint(
    ctx: CanvasRenderingContext2D,
    now: number,
    height: number,
    clouds: CoreItem[],
    raft?: CoreItem,
  ) {
    const surface = this.water.region.surface,
      hull = hullAt(this.water, raft);
    // One paint owns these samples; time, hull and water state are fixed until it returns.
    this.surfaceSamples.clear();
    const sampleSurface = (x: number) => {
      let y = this.surfaceSamples.get(x);
      if (y === undefined) {
        y = displacedSurface(this.water.surfaceAt(x, now), x, hull);
        this.surfaceSamples.set(x, y);
      }
      return y;
    };
    // Only light ribbons remain decorative; sea life is painted by interactive world entities.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, surface + 20, 1000, height - surface - 35);
    ctx.clip();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#cefff5';
    ctx.globalAlpha = 0.14;
    for (let n = 0; n < 7; n++) {
      const y = surface + 30 + n * 25;
      ctx.beginPath();
      for (let x = 0; x <= 1000; x += 25) {
        const py = y + Math.sin(x * 0.022 + now * 0.0008 + n) * 7;
        if (x) ctx.lineTo(x, py);
        else ctx.moveTo(x, py);
      }
      ctx.stroke();
    }
    ctx.restore();
    // The hull displaces the crest. Water cannot protrude through the deck even during high waves.
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= 1000; x += 12.5) {
      const y = sampleSurface(x);
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.lineTo(1000, surface + 38);
    ctx.lineTo(0, surface + 38);
    ctx.closePath();
    const crest = ctx.createLinearGradient(0, surface - 35, 0, surface + 40);
    crest.addColorStop(0, '#c6fff589');
    crest.addColorStop(1, '#80dce31a');
    ctx.fillStyle = crest;
    ctx.fill();
    this.water.paint(ctx, now, sampleSurface);
    ctx.restore();
    if (this.rain > 0) {
      prepareRainClouds(clouds, this.rainClouds);
      ctx.save();
      ctx.lineCap = 'round';
      const travel = height + 100,
        width = 1000 + height * rainSlope;
      for (let n = 0; n < 190; n++) {
        const seed = rainSeeds[n]!,
          start = seed.x * width - height * rainSlope,
          y = ((now * seed.speed + seed.phase * travel) % travel) - 80,
          stop = preparedRainEnd(start, height, this.rainClouds),
          length = 17 + (n % 4) * 5,
          bottom = Math.min(y + length, stop);
        if (bottom <= Math.max(0, y)) continue;
        ctx.strokeStyle = n % 4 ? '#cde5f6' : '#f2fbff';
        ctx.globalAlpha = this.rain * (0.32 + (n % 3) * 0.12);
        ctx.lineWidth = n % 5 ? 1 : 1.6;
        ctx.beginPath();
        ctx.moveTo(start + rainSlope * y, y);
        ctx.lineTo(start + rainSlope * bottom, bottom);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = this.flash;
      ctx.strokeStyle = '#f6f4ff';
      ctx.lineJoin = 'round';
      for (const width of [13, 3]) {
        ctx.lineWidth = width;
        ctx.globalAlpha = this.flash * (width === 13 ? 0.25 : 1);
        ctx.beginPath();
        ctx.moveTo(330, -8);
        ctx.lineTo(297, height * 0.1);
        ctx.lineTo(325, height * 0.095);
        ctx.lineTo(278, height * 0.22);
        ctx.lineTo(305, height * 0.2);
        ctx.lineTo(265, height * 0.31);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  dispose() {
    this.rainClouds.length = 0;
    this.surfaceSamples.clear();
    this.water.clear();
  }
}
