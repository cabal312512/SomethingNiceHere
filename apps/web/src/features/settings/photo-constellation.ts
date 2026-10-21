import {
  paintSeekerProjectile,
  paintSeekerImpact,
  paintSproutMagicCircle,
} from '../companions/companion-combat-paint';
import type { CombatPoint } from '../companions/combat/model';

type Star = CombatPoint & {
  vx: number;
  vy: number;
  born: number;
  phase: number;
  size: number;
  trail: CombatPoint[];
  sampled: number;
};
export const photoMagicTiming = {
  casterArrival: 1000,
  launchSpan: 2400,
  gatherStart: 2200,
  gatherDuration: 3800,
} as const;
type Frame = {
  time: number;
  dt: number;
  start: number;
  caster: CombatPoint & { size: number };
  width: number;
  height: number;
};
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const smooth = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
/** A bounded, non-damaging use of the shared seeker art. No combat targets or cooldowns. */
export class PhotoConstellation {
  readonly stars: Star[] = [];
  private explosionAt?: number;
  private frame?: Frame;
  step(f: Frame) {
    this.frame = f;
    if (this.explosionAt !== undefined) return;
    const age = f.time - f.start,
      count = f.width < 540 ? 36 : 48;
    const emitted = Math.min(
      count,
      Math.max(
        0,
        Math.floor(
          ((age - photoMagicTiming.casterArrival) /
            photoMagicTiming.launchSpan) *
            count,
        ) + 1,
      ),
    );
    while (this.stars.length < emitted) {
      const n = this.stars.length,
        phase = n * 2.399963;
      this.stars.push({
        x: f.caster.x,
        y: f.caster.y,
        vx: Math.cos(phase) * 130,
        vy: Math.sin(phase) * 130,
        born: f.time,
        phase,
        size: (f.width < 540 ? 29 : 38) + (n % 4) * 2,
        trail: [],
        sampled: -Infinity,
      });
    }
    // One radius keeps the wreath circular on both portrait and wide screens.
    const radius = Math.min(f.width * 0.34, f.height * 0.33);
    const gather = smooth(
      (age - photoMagicTiming.gatherStart) / photoMagicTiming.gatherDuration,
    );
    for (const [n, star] of this.stars.entries()) {
      const phase = star.phase,
        turn = phase + age * 0.00024 * (1 + (n % 5) * 0.045);
      const pulse =
        1 +
        Math.sin(turn * 8 - age * 0.0028) * 0.14 +
        Math.sin(turn * 13 + age * 0.002) * 0.035;
      const waveRadius = radius * pulse;
      const orbit = {
        x: f.width * 0.5 + Math.cos(turn) * waveRadius,
        y: f.height * 0.5 + Math.sin(turn) * waveRadius,
      };
      const wander = {
        x: f.width * (0.5 + Math.sin(age * 0.0011 + phase) * 0.4),
        y: f.height * (0.5 + Math.cos(age * 0.0013 + phase * 1.7) * 0.36),
      };
      const target = {
        x: wander.x + (orbit.x - wander.x) * gather,
        y: wander.y + (orbit.y - wander.y) * gather,
      };
      const cap = f.width < 540 ? 360 : 650,
        blend = 1 - Math.exp(-f.dt * 6);
      star.vx += (clamp((target.x - star.x) * 5, -cap, cap) - star.vx) * blend;
      star.vy += (clamp((target.y - star.y) * 5, -cap, cap) - star.vy) * blend;
      star.x += star.vx * f.dt;
      star.y += star.vy * f.dt;
      if (f.time - star.sampled >= 32) {
        star.sampled = f.time;
        star.trail.push({ x: star.x, y: star.y });
        if (star.trail.length > 12) star.trail.shift();
      }
    }
  }
  explode(now: number) {
    this.explosionAt ??= now;
    for (const star of this.stars) star.trail.length = 0;
  }
  paint(ctx: CanvasRenderingContext2D) {
    const f = this.frame;
    if (!f) return;
    if (this.explosionAt !== undefined) {
      const p = clamp((f.time - this.explosionAt) / 850);
      if (p >= 1) return;
      for (const s of this.stars)
        paintSeekerImpact(ctx, { x: s.x, y: s.y, radius: s.size * 1.65 }, p);
      return;
    }
    const magicStart = f.start + photoMagicTiming.casterArrival;
    const magicEnd = magicStart + photoMagicTiming.launchSpan;
    if (f.time >= magicStart && f.time < magicEnd)
      paintSproutMagicCircle(
        ctx,
        {
          kind: 'starstorm',
          owner: 'sprout',
          target: 'photo',
          team: 0,
          x: f.caster.x,
          y: f.caster.y,
          size: f.caster.size,
          start: magicStart,
          end: magicEnd,
          nextVolley: Infinity,
        },
        f.time,
      );
    for (const s of this.stars) {
      ctx.save();
      const opacity =
        smooth((f.time - s.born) / 180) *
        (0.78 + Math.sin(f.time * 0.006 + s.phase) * 0.22);
      paintSeekerProjectile(
        ctx,
        {
          ...s,
          storm: false,
          size: s.size * (1 + Math.sin(f.time * 0.004 + s.phase) * 0.12),
        },
        f.time + s.phase * 120,
        opacity,
      );
      ctx.restore();
    }
  }
  clear() {
    this.stars.length = 0;
    this.explosionAt = undefined;
    this.frame = undefined;
  }
}
