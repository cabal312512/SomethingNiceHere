import type { Body } from './physics.js';
import {
  paintWaterImpact,
  waterImpactLife,
  type WaterImpact,
} from './water-splash-paint';
type WaterRegion = {
  left: number;
  right: number;
  surface: number;
  bottom: number;
};
type Ripple = {
  x: number;
  start: number;
  power: number;
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
/** Buoyancy acts on existing bodies; water never creates a second simulation. */
export class ShallowWater {
  readonly ripples: Ripple[] = [];
  /** Scene weather scales the shared surface; existing regions retain their original waves. */
  waveStrength = 1;
  readonly impacts: WaterImpact[] = [];
  private contacts = new WeakMap<
    Body,
    {
      wet: boolean;
      last: number;
    }
  >();
  constructor(
    public region: WaterRegion,
    private splash?: (x: number, power: number, y: number) => void,
  ) {}
  surfaceAt(x: number, now: number) {
    const n =
      ((x - this.region.left) / (this.region.right - this.region.left)) * 40;
    return (
      this.region.surface +
      (Math.sin(n * 0.42 + now * 0.0025) * 6 +
        Math.sin(n * 0.76 - now * 0.0011) * 2.4) *
        this.waveStrength
    );
  }
  touchesSurface(
    body: Body,
    radius: number,
    now: number,
    y = this.surfaceAt(body.x, now),
  ) {
    const r = this.region;
    return (
      body.x >= r.left &&
      body.x <= r.right &&
      body.y + radius >= y - 2 &&
      body.y - radius <= y + 12
    );
  }
  resetContact(body: Body) {
    this.contacts.delete(body);
  }
  step(body: Body, radius: number, dt: number, now: number, gravity: number) {
    const r = this.region;
    if (
      body.static ||
      !body.invMass ||
      body.x < r.left + 4 ||
      body.x > r.right - 4
    ) {
      this.contacts.delete(body);
      return false;
    }
    const surface = this.surfaceAt(body.x, now);
    const depth = body.y + radius - surface;
    const state = this.contacts.get(body) ?? { wet: false, last: -10000 };
    const wet = depth > 0;
    if (wet) {
      const fraction = clamp(depth / (radius * 2), 0, 1);
      const entrySpeed = body.vy;
      body.wake();
      body.force(0, (-gravity * fraction * 3.5) / body.invMass);
      body.vx *= Math.exp(-dt * fraction * 2.1);
      body.vy *= Math.exp(-dt * fraction * 5.8);
      body.omega *= Math.exp(-dt * fraction * 2);
      if (
        (!state.wet || Math.abs(entrySpeed) > 160) &&
        now - state.last > 450
      ) {
        const impact = !state.wet && entrySpeed > 210;
        const power = impact
          ? clamp(((entrySpeed - 110) / 220) * Math.sqrt(radius / 24), 0.8, 2.8)
          : clamp(Math.abs(entrySpeed) / 190, 0.35, 1.2);
        this.ripple(body.x, now, power, surface);
        if (impact) {
          this.impacts.push({
            x: body.x,
            y: surface,
            radius,
            power,
            start: now,
          });
          if (this.impacts.length > 8) this.impacts.shift();
        }
        state.last = now;
      }
    }
    state.wet = wet;
    this.contacts.set(body, state);
    return wet;
  }
  ripple(x: number, now: number, power = 0.7, surface?: number) {
    if (x < this.region.left || x > this.region.right) return;
    this.ripples.push({ x, start: now, power });
    if (this.ripples.length > 24) this.ripples.shift();
    this.splash?.(x, power, surface ?? this.surfaceAt(x, now));
  }
  paint(
    ctx: CanvasRenderingContext2D,
    now: number,
    projectSurface?: (x: number) => number,
  ) {
    const r = this.region;
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      r.left,
      r.surface - 12 * Math.max(1, this.waveStrength),
      r.right - r.left,
      r.bottom - r.surface + 12 * Math.max(1, this.waveStrength),
    );
    ctx.clip();
    ctx.strokeStyle = '#d9ffff';
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let n = 0; n <= 40; n++) {
      const x = r.left + ((r.right - r.left) * n) / 40;
      const y = projectSurface ? projectSurface(x) : this.surfaceAt(x, now);
      if (n) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.lineTo(r.right, r.surface + 8);
    ctx.lineTo(r.left, r.surface + 8);
    ctx.closePath();
    const crest = ctx.createLinearGradient(0, r.surface - 5, 0, r.surface + 10);
    crest.addColorStop(0, '#d1ffff85');
    crest.addColorStop(1, '#c9ffff00');
    ctx.fillStyle = crest;
    ctx.globalAlpha = 0.8;
    ctx.fill();
    ctx.strokeStyle = '#efffff';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.85;
    for (let n = 0; n < 3; n++) {
      const x =
        r.left +
        ((now * 0.025 + (n * (r.right - r.left)) / 3) %
          (r.right - r.left - 28));
      const y = projectSurface ? projectSurface(x) : this.surfaceAt(x, now);
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 2);
      ctx.quadraticCurveTo(x, y - 3, x + 12, y);
      ctx.stroke();
    }
    let alive = 0;
    for (const ripple of this.ripples) {
      const p = (now - ripple.start) / 1450;
      if (p >= 1) continue;
      this.ripples[alive++] = ripple;
      ctx.globalAlpha = Math.min(1, (1 - p) * 0.65 * ripple.power);
      for (let n = 0; n < 2; n++) {
        ctx.beginPath();
        ctx.ellipse(
          ripple.x,
          r.surface + 2 + n * 3,
          5 + p * (28 + n * 10) * ripple.power,
          1.5 + p * 3,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
    }
    this.ripples.length = alive;
    ctx.restore();
    let impacts = 0;
    for (const impact of this.impacts) {
      if (now - impact.start >= waterImpactLife) continue;
      this.impacts[impacts++] = impact;
      paintWaterImpact(ctx, impact, now);
    }
    this.impacts.length = impacts;
  }
  paintContact(
    ctx: CanvasRenderingContext2D,
    body: Body,
    radius: number,
    now: number,
  ) {
    const y = this.surfaceAt(body.x, now);
    if (!this.touchesSurface(body, radius, now, y)) return;
    const pulse = Math.sin(now * 0.004 + body.x) * 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e6ffff';
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(
      body.x,
      y + 2,
      radius * 0.93 + pulse,
      3.5,
      0,
      0.15,
      Math.PI - 0.15,
    );
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(body.x, y + 4, radius * 1.2, 4.5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#eaffff';
    ctx.globalAlpha = 0.7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(body.x + side * (radius + 3), y + 1.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  clear() {
    this.ripples.length = 0;
    this.impacts.length = 0;
    this.contacts = new WeakMap();
  }
}
