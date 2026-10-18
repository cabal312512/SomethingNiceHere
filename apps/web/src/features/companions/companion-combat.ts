import {
  emitCompanionBurst,
  type CompanionParticle,
} from './companion-effects';

export type CombatKind = 'sprout' | 'comet' | 'ember';
export type CombatAction =
  'laser' | 'water' | 'seeker' | 'flame' | 'starstorm' | 'nova';
export type CombatPoint = { x: number; y: number };
export type Combatant = CombatPoint & {
  kind: CombatKind;
  size: number;
  vx: number;
  vy: number;
  team: number;
};
type BaseAttack = CombatPoint & {
  owner: CombatKind;
  team: number;
  target: CombatKind;
  start: number;
  angle: number;
  size: number;
  hit: Map<CombatKind, number>;
};
type RayFields = BaseAttack & {
  duration: number;
  range: number;
};
export type CombatRay =
  (RayFields & { kind: 'laser' }) | (RayFields & { kind: 'flame' });
type MissileFields = BaseAttack & {
  vx: number;
  vy: number;
  previous: CombatPoint;
  trail: CombatPoint[];
  launched: boolean;
  storm?: boolean;
  end: number;
  travelled: number;
  range: number;
};
export type CombatMissile =
  (MissileFields & { kind: 'water' }) | (MissileFields & { kind: 'seeker' });
export type CombatAttack = CombatRay | CombatMissile;
export type CombatBlast = CombatPoint & {
  kind: 'water' | 'seeker' | 'laser' | 'flame';
  start: number;
  radius: number;
};
type AuraBase = CombatPoint & {
  owner: CombatKind;
  target: CombatKind;
  team: number;
  size: number;
  start: number;
  end: number;
};
export type StarstormAura = AuraBase & {
  kind: 'starstorm';
  nextVolley: number;
};
export type NovaAura = AuraBase & {
  kind: 'nova';
  angle: number;
  previousAngle: number;
  detonated: boolean;
  hit: Map<CombatKind, number>;
};
export type CombatAura = StarstormAura | NovaAura;
export type CombatWave = CombatPoint & {
  owner: CombatKind;
  team: number;
  start: number;
  duration: number;
  radius: number;
  previousRadius: number;
  hit: Set<CombatKind>;
};
export const novaTiming = {
  charge: 500,
  spin: 3200,
  wave: 1550,
  rays: 14,
} as const;
export const combatLimits = {
  attacks: 96,
  blasts: 12,
  trailPoints: 28,
} as const;
export const combatCooldowns: Record<CombatAction, number> = {
  laser: 3100,
  water: 1120,
  seeker: 6200,
  flame: 1650,
  starstorm: 20000,
  nova: 26000,
};
export const laserTiming = { charge: 460, sustain: 1420, fade: 260 } as const;
const ownerOf: Record<CombatAction, CombatKind> = {
  laser: 'comet',
  water: 'sprout',
  seeker: 'sprout',
  flame: 'ember',
  starstorm: 'sprout',
  nova: 'comet',
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export function segmentDistance(
  p: CombatPoint,
  a: CombatPoint,
  b: CombatPoint,
) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = clamp(
    ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
/** A ray reaches the viewport edge regardless of cards or distance to the target. */
export function combatRayLength(
  from: CombatPoint,
  angle: number,
  width: number,
  height: number,
) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const tx =
    Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? width : 0) - from.x) / dx;
  const ty =
    Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? height : 0) - from.y) / dy;
  return Math.max(0, Math.min(tx, ty)) + 8;
}

/** Opt-in abilities only: no ambient scheduler, health changes, or page mutations. */
export class CompanionCombat {
  readonly attacks: CombatAttack[] = [];
  readonly blasts: CombatBlast[] = [];
  readonly auras: CombatAura[] = [];
  readonly waves: CombatWave[] = [];
  private cooldowns = new Map<CombatAction, number>();
  private hurt = new Map<CombatKind, number>();
  private flash = new Map<CombatKind, number>();
  private active = true;
  private nextStormBloom = 0;
  isCasting(kind: CombatKind, now: number) {
    return this.auras.some((aura) => aura.owner === kind && now < aura.end);
  }

  request(
    action: CombatAction,
    from: Combatant,
    target: Combatant,
    now: number,
    random = Math.random,
    reduced = false,
  ) {
    if (
      !this.active ||
      ownerOf[action] !== from.kind ||
      from.team === target.team ||
      ((action === 'water' || action === 'seeker') &&
        this.isCasting(from.kind, now)) ||
      (action === 'laser' && this.isCasting(from.kind, now)) ||
      now < (this.cooldowns.get(action) ?? 0)
    )
      return false;
    this.cooldowns.set(action, now + combatCooldowns[action]);
    if (action === 'starstorm' || action === 'nova') {
      const aura = {
        x: from.x,
        y: from.y,
        owner: from.kind,
        target: target.kind,
        team: from.team,
        size: from.size,
        start: now,
        end:
          now +
          (action === 'starstorm'
            ? 6500
            : novaTiming.charge + novaTiming.spin + novaTiming.wave),
      };
      if (action === 'starstorm')
        this.auras.push({ ...aura, kind: 'starstorm', nextVolley: now + 320 });
      else {
        this.auras.push({
          ...aura,
          kind: 'nova',
          angle: 0,
          previousAngle: 0,
          detonated: false,
          hit: new Map(),
        });
        this.attacks.splice(
          0,
          this.attacks.length,
          ...this.attacks.filter((shot) => shot.owner !== from.kind),
        );
      }
      return true;
    }
    const angle = Math.atan2(target.y - from.y, target.x - from.x);
    const base: BaseAttack = {
      x: from.x,
      y: from.y,
      owner: from.kind,
      target: target.kind,
      team: from.team,
      start: now,
      angle,
      size: from.size,
      hit: new Map(),
    };
    if (action === 'laser' || action === 'flame') {
      this.attacks.push({
        ...base,
        kind: action,
        duration:
          action === 'laser'
            ? laserTiming.charge + laserTiming.sustain + laserTiming.fade
            : 1000,
        range: action === 'laser' ? Infinity : from.size * 5.4,
      });
    } else {
      const volleys = action === 'water' ? 4 : 1;
      const drops = action === 'water' ? (reduced ? 3 : 5) : 1;
      for (let volley = 0; volley < volleys; volley++)
        for (let n = 0; n < drops; n++) {
          const a =
            angle +
            (action === 'water'
              ? (n - (drops - 1) / 2) * 0.12 + (random() - 0.5) * 0.035
              : 0);
          const speed = from.size * (action === 'water' ? 17 : 7);
          this.attacks.push({
            ...base,
            hit: new Map(),
            size:
              action === 'water'
                ? from.size * (n % 2 ? 0.95 : 1.12)
                : from.size,
            kind: action,
            start: now + volley * 110,
            angle: a,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            previous: { x: from.x, y: from.y },
            trail: [],
            travelled: 0,
            launched: false,
            range: from.size * 11,
            end: now + (action === 'water' ? 1100 : 2100) + volley * 110,
          });
        }
    }
    if (this.attacks.length > combatLimits.attacks)
      this.attacks.splice(0, this.attacks.length - combatLimits.attacks);
    return true;
  }
  feedback(kind: CombatKind, now: number) {
    return now < (this.hurt.get(kind) ?? 0)
      ? ('hurt' as const)
      : ('excited' as const);
  }
  flashUntil(kind: CombatKind) {
    return this.flash.get(kind) ?? 0;
  }
  stop() {
    this.active = false;
    this.attacks.length = this.blasts.length = 0;
    this.auras.length = 0;
    this.waves.length = 0;
    this.hurt.clear();
    this.flash.clear();
    this.cooldowns.clear();
  }
  private strike(target: Combatant, now: number) {
    this.hurt.set(target.kind, now + 420);
    this.flash.set(target.kind, now + 150);
  }
  private burst(
    kind: CombatBlast['kind'],
    point: CombatPoint,
    radius: number,
    now: number,
    particles: CompanionParticle[],
    random: () => number,
    reduced: boolean,
  ) {
    this.blasts.push({ ...point, kind, radius, start: now });
    const count = reduced ? 3 : kind === 'seeker' ? 28 : 7;
    emitCompanionBurst(
      particles,
      point.x,
      point.y,
      kind === 'water' || kind === 'seeker'
        ? '#8cffe1'
        : kind === 'laser'
          ? '#d6c9ff'
          : '#ffcf8b',
      count,
      kind === 'seeker' ? 2.4 : 0.65,
      random,
    );
    if (this.blasts.length > combatLimits.blasts) this.blasts.shift();
  }
  private spinNova(
    aura: NovaAura,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random: () => number,
    reduced: boolean,
    viewport?: { width: number; height: number },
  ) {
    const age = now - aura.start;
    const progress = clamp((age - novaTiming.charge) / novaTiming.spin, 0, 1);
    aura.previousAngle = aura.angle;
    aura.angle = Math.PI * 2 * (progress * 0.5 + progress ** 3 * 4);
    if (progress >= 1 && !aura.detonated) {
      aura.detonated = true;
      const width =
        viewport?.width ?? Math.max(1, ...actors.map((a) => a.x + a.size));
      const height =
        viewport?.height ?? Math.max(1, ...actors.map((a) => a.y + a.size));
      const radius =
        Math.hypot(
          Math.max(aura.x, width - aura.x),
          Math.max(aura.y, height - aura.y),
        ) + 40;
      this.waves.push({
        x: aura.x,
        y: aura.y,
        owner: aura.owner,
        team: aura.team,
        start: now,
        duration: novaTiming.wave,
        radius,
        previousRadius: 0,
        hit: new Set(),
      });
      emitCompanionBurst(
        particles,
        aura.x,
        aura.y,
        '#d7ceff',
        reduced ? 8 : 42,
        2.5,
        random,
      );
    }
    if (age < novaTiming.charge || aura.detonated) return;
    const spacing = (Math.PI * 2) / novaTiming.rays;
    for (const target of actors) {
      if (target.team === aura.team || now < (aura.hit.get(target.kind) ?? 0))
        continue;
      const dx = target.x - aura.x,
        dy = target.y - aura.y;
      const tolerance = Math.atan2(target.size * 0.42 + 4, Math.hypot(dx, dy));
      const relative =
        (((Math.atan2(dy, dx) - aura.previousAngle) % spacing) + spacing) %
        spacing;
      if (
        relative <= aura.angle - aura.previousAngle + tolerance ||
        relative >= spacing - tolerance
      ) {
        aura.hit.set(target.kind, now + 300);
        this.strike(target, now);
        this.burst(
          'laser',
          target,
          target.size * 0.65,
          now,
          particles,
          random,
          reduced,
        );
      }
    }
  }
  step(
    dt: number,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random = Math.random,
    reduced = false,
    viewport?: { width: number; height: number },
  ) {
    dt = clamp(dt, 0, 0.04);
    this.blasts.splice(
      0,
      this.blasts.length,
      ...this.blasts.filter((b) => now - b.start < 900),
    );
    if (!this.active) return;
    this.auras.splice(
      0,
      this.auras.length,
      ...this.auras.filter((aura) => now < aura.end),
    );
    for (const aura of this.auras) {
      const owner = actors.find((a) => a.kind === aura.owner);
      const target = actors.find(
        (a) => a.kind === aura.target && a.team !== aura.team,
      );
      if (!owner || !target) continue;
      aura.x = owner.x;
      aura.y = owner.y;
      aura.size = owner.size;
      if (aura.kind === 'nova') {
        this.spinNova(aura, now, actors, particles, random, reduced, viewport);
        continue;
      }
      if (now < aura.nextVolley) continue;
      // Fixed density, bounded lifetime, and no timer backlog after a slow frame.
      aura.nextVolley = now + (reduced ? 220 : 150);
      const count = reduced ? 3 : 5;
      const aim = Math.atan2(target.y - owner.y, target.x - owner.x);
      for (let n = 0; n < count; n++) {
        const angle =
          aim + (n - (count - 1) / 2) * 0.38 + Math.sin(now * 0.009) * 0.18;
        this.attacks.push({
          kind: 'seeker',
          owner: owner.kind,
          target: target.kind,
          team: owner.team,
          x: owner.x,
          y: owner.y,
          previous: { x: owner.x, y: owner.y },
          angle,
          vx: Math.cos(angle) * owner.size * 18,
          vy: Math.sin(angle) * owner.size * 18,
          size: owner.size,
          start: now,
          end: now + 1150 + random() * 450,
          hit: new Map(),
          trail: [],
          launched: false,
          storm: true,
          range: Infinity,
          travelled: 0,
        });
      }
    }
    this.waves.splice(
      0,
      this.waves.length,
      ...this.waves.filter((wave) => now - wave.start < wave.duration),
    );
    for (const wave of this.waves) {
      const p = clamp((now - wave.start) / wave.duration, 0, 1),
        radius = wave.radius * (1 - (1 - p) ** 3);
      for (const target of actors) {
        if (target.team === wave.team || wave.hit.has(target.kind)) continue;
        const distance = Math.hypot(target.x - wave.x, target.y - wave.y);
        if (
          distance <= radius + target.size * 0.5 &&
          distance >= wave.previousRadius - target.size * 0.5
        ) {
          wave.hit.add(target.kind);
          this.strike(target, now);
          this.burst(
            'laser',
            target,
            target.size,
            now,
            particles,
            random,
            reduced,
          );
        }
      }
      wave.previousRadius = radius;
    }
    const living: CombatAttack[] = [];
    for (const shot of this.attacks) {
      if (now < shot.start) {
        living.push(shot);
        continue;
      }
      const owner = actors.find((a) => a.kind === shot.owner);
      if (!owner) continue;
      const age = now - shot.start;
      const enemies = actors.filter((a) => a.team !== shot.team);
      if (shot.kind === 'laser' || shot.kind === 'flame') {
        if (age >= shot.duration) continue;
        shot.x = owner.x;
        shot.y = owner.y;
        const locked = enemies.find((a) => a.kind === shot.target);
        if (locked)
          shot.angle = Math.atan2(locked.y - shot.y, locked.x - shot.x);
        if (
          age >= (shot.kind === 'laser' ? laserTiming.charge : 80) &&
          age <
            (shot.kind === 'laser'
              ? laserTiming.charge + laserTiming.sustain
              : 820)
        )
          for (const target of enemies) {
            if (now < (shot.hit.get(target.kind) ?? 0)) continue;
            const dx = target.x - shot.x,
              dy = target.y - shot.y;
            const along = dx * Math.cos(shot.angle) + dy * Math.sin(shot.angle);
            const across = Math.abs(
              dx * Math.sin(shot.angle) - dy * Math.cos(shot.angle),
            );
            const radius = target.size * 0.4;
            const reached =
              shot.kind === 'laser'
                ? along >= 0 && across < radius + 9
                : along >= -radius &&
                  Math.hypot(dx, dy) < shot.range + radius &&
                  across < Math.max(0, along) * 0.84 + radius;
            if (reached) {
              shot.hit.set(target.kind, now + 320);
              this.strike(target, now);
              this.burst(
                shot.kind,
                target,
                target.size * 0.8,
                now,
                particles,
                random,
                reduced,
              );
            }
          }
        living.push(shot);
        continue;
      }
      if (!shot.launched) {
        shot.launched = true;
        shot.x = owner.x;
        shot.y = owner.y;
      }
      shot.previous = { x: shot.x, y: shot.y };
      if (shot.kind === 'seeker') {
        const target = enemies.find((a) => a.kind === shot.target);
        if (!target) continue;
        // Guaranteed terminal guidance, even when the target dashes or teleports.
        const remaining = Math.max(dt, (shot.end - now) / 1000);
        const blend = clamp(dt / remaining, 0, 1);
        const lead = Math.min(0.12, remaining * 0.12);
        if (shot.storm && age < 170) {
          shot.x += shot.vx * dt;
          shot.y += shot.vy * dt;
        } else {
          shot.x += (target.x + target.vx * lead - shot.x) * blend;
          shot.y += (target.y + target.vy * lead - shot.y) * blend;
        }
        if (
          now >= shot.end ||
          Math.hypot(shot.x - target.x, shot.y - target.y) < target.size * 0.38
        ) {
          this.strike(target, now);
          if (!shot.storm || now >= this.nextStormBloom) {
            this.burst(
              'seeker',
              target,
              target.size * (shot.storm ? 2.8 : 2.3),
              now,
              particles,
              random,
              reduced,
            );
            if (shot.storm) this.nextStormBloom = now + 220;
          }
          continue;
        }
      } else {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.travelled += Math.hypot(shot.vx, shot.vy) * dt;
        if (now > shot.end || shot.travelled > shot.range) continue;
        const target = enemies.find(
          (a) => segmentDistance(a, shot.previous, shot) < a.size * 0.4 + 5,
        );
        if (target) {
          const radius = shot.size * 0.9;
          for (const enemy of enemies)
            if (
              Math.hypot(enemy.x - target.x, enemy.y - target.y) <
              radius + enemy.size * 0.4
            )
              this.strike(enemy, now);
          this.burst('water', target, radius, now, particles, random, reduced);
          continue;
        }
      }
      shot.angle = Math.atan2(
        shot.y - shot.previous.y,
        shot.x - shot.previous.x,
      );
      shot.trail.push({ x: shot.x, y: shot.y });
      if (shot.trail.length > (shot.storm ? 10 : combatLimits.trailPoints))
        shot.trail.shift();
      living.push(shot);
    }
    this.attacks.splice(0, this.attacks.length, ...living);
    if (this.attacks.length > combatLimits.attacks)
      this.attacks.splice(0, this.attacks.length - combatLimits.attacks);
  }
}
