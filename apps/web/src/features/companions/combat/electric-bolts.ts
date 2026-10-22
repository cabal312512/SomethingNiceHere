import type { CompanionKind } from '@snh/contracts/companions';
import type { CombatPoint } from './model';
import { paintElectricShock } from './electric-shock-paint';
import { EntityBuffs } from '../../entities/buffs';
import { buffAttributes } from '@snh/contracts/entity-attributes';
import { paintElectricImpact } from './electric-impact-paint';
export type ElectricBolt = CombatPoint & {
  electrify?: boolean;
  shockProbability?: number;
  team?: number;
  owner?: string;
  reflections?: number;
  vx: number;
  vy: number;
  start: number;
  end: number;
  size: number;
};
export type ElectricContact = CombatPoint & {
  actor?: CompanionKind;
  entity?: string;
};
export type ElectricDeflection = CombatPoint & {
  deflection: true;
  angle: number;
  team: number;
  owner: string;
};
export type ElectricShock = CombatPoint & {
  entity?: string;
  size: number;
  start: number;
  angle?: number;
};
export type ElectricFlash = ElectricShock & {
  angle: number;
  source?: CombatPoint;
};
const tau = Math.PI * 2;
export const electricShockChance = buffAttributes.electrified.chance;
export const electricBurstTiming = {
  shots: 3,
  interval: 520,
  charge: 650,
} as const;
/** Finite travelling pulses, with swept collision supplied by the owning physical world. */
export class ElectricBolts {
  readonly bolts: ElectricBolt[] = [];
  readonly impacts: ElectricShock[] = [];
  readonly buffs: EntityBuffs;
  private readonly ownsBuffs: boolean;
  private hitRandom: () => number = Math.random;
  constructor(buffs?: EntityBuffs) {
    this.ownsBuffs = !buffs;
    this.buffs = buffs ?? new EntityBuffs();
  }
  get shocks(): ElectricShock[] {
    return this.buffs.electric as ElectricShock[];
  }
  readonly flashes: ElectricFlash[] = [];
  burst(
    from: CombatPoint,
    targets: readonly CombatPoint[],
    size: number,
    now: number,
    source?: CombatPoint,
  ) {
    if (!targets.length) return;
    for (let n = 0; n < electricBurstTiming.shots; n++)
      this.launch(
        from,
        targets[n % targets.length]!,
        size,
        now + electricBurstTiming.charge + n * electricBurstTiming.interval,
        source,
      );
  }
  launch(
    from: CombatPoint,
    to: CombatPoint,
    size: number,
    now: number,
    source?: CombatPoint,
    effects?: {
      shockProbability: number;
      random: () => number;
      travelDistance?: number;
    },
  ) {
    this.hitRandom = effects?.random ?? Math.random;
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    this.flashes.push({
      x: from.x,
      y: from.y,
      angle: a,
      size,
      start: now,
      source: source ? { ...source } : undefined,
    });
    if (this.flashes.length > 12) this.flashes.shift();
    this.bolts.push({
      shockProbability: effects?.shockProbability ?? 1,
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * 940,
      vy: Math.sin(a) * 940,
      size,
      start: now,
      end: now + Math.max(1100, ((effects?.travelDistance ?? 0) / 940) * 1000),
    });
    if (this.bolts.length > 128) this.bolts.shift();
  }
  step(
    dt: number,
    now: number,
    contact: (
      from: CombatPoint,
      to: CombatPoint,
      bolt: ElectricBolt,
    ) => ElectricContact | ElectricDeflection | undefined,
    hit: (contact: ElectricContact) => boolean | void,
  ) {
    let alive = 0;
    for (const bolt of this.bolts) {
      if (now > bolt.end) continue;
      if (now < bolt.start) {
        this.bolts[alive++] = bolt;
        continue;
      }
      const next = { x: bolt.x + bolt.vx * dt, y: bolt.y + bolt.vy * dt };
      const target = contact(bolt, next, bolt);
      if (target && 'deflection' in target) {
        const speed = Math.hypot(bolt.vx, bolt.vy);
        bolt.x = target.x;
        bolt.y = target.y;
        bolt.vx = Math.cos(target.angle) * speed;
        bolt.vy = Math.sin(target.angle) * speed;
        bolt.team = target.team;
        bolt.owner = target.owner;
        bolt.reflections = (bolt.reflections ?? 0) + 1;
        this.bolts[alive++] = bolt;
        continue;
      }
      if (target) {
        const accepted = hit(target);
        if (accepted !== false) {
          const impact = {
            ...target,
            size: bolt.size,
            start: now,
            angle: Math.atan2(bolt.vy, bolt.vx),
          };
          this.impacts.push(impact);
          if (this.impacts.length > 12) this.impacts.shift();
          this.buffs.tryElectric(
            target.entity ?? target.actor ?? 'contact',
            now,
            impact,
            this.hitRandom,
            bolt.electrify === false ? 0 : (bolt.shockProbability ?? 1),
          );
        }
        continue;
      }
      bolt.x = next.x;
      bolt.y = next.y;
      this.bolts[alive++] = bolt;
    }
    this.bolts.length = alive;
    if (this.ownsBuffs) this.buffs.step(now);
    let impactCount = 0;
    for (const impact of this.impacts)
      if (now - impact.start < 1050) this.impacts[impactCount++] = impact;
    this.impacts.length = Math.min(impactCount, 12);
    let flashCount = 0;
    for (const flash of this.flashes)
      if (now - flash.start < 340) this.flashes[flashCount++] = flash;
    this.flashes.length = flashCount;
  }
  clear() {
    this.bolts.length = 0;
    if (this.ownsBuffs) this.buffs.clear();
    this.impacts.length = 0;
    this.flashes.length = 0;
  }
  paint(ctx: CanvasRenderingContext2D, now: number) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const bolt of this.bolts) {
      if (now < bolt.start) continue;
      const a = Math.atan2(bolt.vy, bolt.vx),
        length = bolt.size * 1.02;
      ctx.save();
      ctx.translate(bolt.x, bolt.y);
      ctx.rotate(a);
      const glow = ctx.createLinearGradient(-length, 0, 5, 0);
      glow.addColorStop(0, '#8aceff00');
      glow.addColorStop(0.55, '#79c5ff');
      glow.addColorStop(1, '#f0fdff');
      for (const [width, alpha] of [
        [23, 0.09],
        [11, 0.38],
        [5, 0.95],
        [1.8, 1],
      ]) {
        ctx.globalAlpha = alpha!;
        ctx.lineWidth = (width! * bolt.size) / 60;
        ctx.strokeStyle = width === 1.8 ? '#dcfaff' : glow;
        ctx.beginPath();
        ctx.moveTo(-length, 0);
        ctx.lineTo(3, 0);
        ctx.stroke();
      }
      {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#87c9ff';
        ctx.lineWidth = 0.9;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          for (let n = 0; n < 6; n++) {
            const x = -length + (n * length) / 5,
              y = side * (4 + (n % 2 ? 2 : 6)) * Math.sin((n * Math.PI) / 5);
            if (n) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    for (const flash of this.flashes) {
      const age = now - flash.start;
      if (flash.source && age >= -electricBurstTiming.charge && age < 100) {
        const p = Math.min(1, 1 + age / electricBurstTiming.charge);
        ctx.save();
        ctx.globalAlpha = p * 0.55;
        ctx.strokeStyle = '#85cfff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(flash.source.x, flash.source.y);
        ctx.lineTo(flash.x, flash.y);
        ctx.stroke();
        for (let n = 0; n < 3; n++) {
          const t = (p * 2 + n / 3) % 1,
            x = flash.source.x + (flash.x - flash.source.x) * t,
            y = flash.source.y + (flash.y - flash.source.y) * t;
          ctx.fillStyle = '#d9faff';
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, tau);
          ctx.fill();
        }
        ctx.restore();
      }
      if (age < 0) {
        if (age < -electricBurstTiming.charge) continue;
        const p = 1 + age / electricBurstTiming.charge,
          r = flash.size * (0.34 - p * 0.23);
        ctx.save();
        ctx.translate(flash.x, flash.y);
        ctx.rotate(flash.angle);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, flash.size * 0.6);
        glow.addColorStop(0, '#8ddaff88');
        glow.addColorStop(0.4, '#498fff25');
        glow.addColorStop(1, '#3f7dff00');
        ctx.globalAlpha = p;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, flash.size * 0.6, 0, tau);
        ctx.fill();
        ctx.strokeStyle = '#a3dcff';
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = 0.3 + p * 0.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.48, r, 0, 0.2 + p, tau * 0.88 + p);
        ctx.stroke();
        for (let n = 0; n < 5; n++) {
          const a = (n * tau) / 5 + now * 0.001,
            rad = flash.size * (0.58 - p * 0.5);
          ctx.fillStyle = n % 2 ? '#8ecaff' : '#ecfcff';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, 0.8 + p * 0.8, 0, tau);
          ctx.fill();
        }
        ctx.globalAlpha = p * p;
        ctx.fillStyle = '#d8f8ff';
        ctx.beginPath();
        ctx.arc(0, 0, 1 + p * 2.7, 0, tau);
        ctx.fill();
        ctx.restore();
        continue;
      }
      const fade = 1 - age / 340,
        r = flash.size * (0.12 + age / 1700);
      ctx.save();
      ctx.translate(flash.x, flash.y);
      ctx.rotate(flash.angle);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
      glow.addColorStop(0, '#dcfaffbb');
      glow.addColorStop(0.3, '#5eaeff88');
      glow.addColorStop(1, '#2b59ec00');
      ctx.globalAlpha = fade;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.5, 0, tau);
      ctx.fill();
      ctx.strokeStyle = '#b2eaff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.5, r, 0, 0, tau);
      ctx.stroke();
      ctx.strokeStyle = '#f0fcff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
      ctx.restore();
    }
    for (const impact of this.impacts) paintElectricImpact(ctx, impact, now);
    if (this.ownsBuffs)
      for (const shock of this.shocks) paintElectricShock(ctx, shock, now);
    ctx.restore();
  }
}
