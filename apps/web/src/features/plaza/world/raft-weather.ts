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
/** Hull displacement blends into open waves over a rounded shoulder, with no vertical clipping edge. */
export function raftWaterline(
  water: ShallowWater,
  x: number,
  now: number,
  raft?: CoreItem,
) {
  const base = water.surfaceAt(x, now);
  if (!raft) return base;
  const b = raft.body,
    half = raft.w * 0.49 * Math.max(0.4, Math.cos(b.angle)),
    inset = half - Math.abs(x - b.x),
    blend = smooth(inset / Math.max(25, raft.w * 0.09));
  const hull = Math.min(
    water.region.surface + 40,
    b.y +
      raft.h * 0.3 +
      (x - b.x) * Math.tan(Math.max(-0.6, Math.min(0.6, b.angle))),
  );
  return base + (Math.max(base, hull) - base) * blend;
}
/** A slanted rain ray stops at the first visible cloud, using its current rotated silhouette. */
export function rainEnd(
  x: number,
  bottom: number,
  clouds: readonly CoreItem[],
) {
  let end = bottom;
  for (const cloud of clouds) {
    if (cloud.away || cloud.hp <= 0) continue;
    const b = cloud.body,
      c = Math.cos(b.angle),
      s = Math.sin(b.angle),
      rx = cloud.w * 0.44,
      ry = cloud.h * 0.25,
      ox = x - b.x,
      oy = -b.y - cloud.h * 0.055,
      px = (ox * c + oy * s) / rx,
      py = (-ox * s + oy * c) / ry,
      dx = (rainSlope * c + s) / rx,
      dy = (-rainSlope * s + c) / ry,
      a = dx * dx + dy * dy,
      q = px * dx + py * dy,
      discriminant = q * q - a * (px * px + py * py - 1);
    if (discriminant < 0) continue;
    const hit = (-q - Math.sqrt(discriminant)) / a;
    if (hit >= 0) end = Math.min(end, hit);
  }
  return end;
}

/** Weather painting and the existing buoyancy simulation share one moving water surface. */
export class RaftWeather {
  readonly water: ShallowWater;
  rain = 0;
  storm = 0;
  darkness = 0;
  flash = 0;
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
  update(now: number, sunMissing: boolean, finishedAt?: number) {
    const dry = (finishedAt ?? raftTiming.finish) + raftTiming.dryDelay;
    this.rain =
      smooth((now - raftTiming.rain) / 900) * (1 - smooth((now - dry) / 1200));
    this.storm =
      smooth((now - raftTiming.rain) / 1800) *
      (1 - smooth((now - raftTiming.shelter) / 1700));
    this.darkness = (sunMissing ? 1 : 0) * (1 - smooth((now - dry) / 1600));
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
    const surface = this.water.region.surface;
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
      const y = raftWaterline(this.water, x, now, raft);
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
    this.water.paint(ctx, now, (x) => raftWaterline(this.water, x, now, raft));
    ctx.restore();
    if (this.rain > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      const travel = height + 100,
        width = 1000 + height * rainSlope;
      for (let n = 0; n < 190; n++) {
        const seed = rainSeeds[n]!,
          start = seed.x * width - height * rainSlope,
          y = ((now * seed.speed + seed.phase * travel) % travel) - 80,
          stop = rainEnd(start, height, clouds),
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
    this.water.clear();
  }
}
