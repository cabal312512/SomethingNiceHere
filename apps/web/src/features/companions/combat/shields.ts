import { type CombatKind, type Combatant, type CombatPoint } from './model';

export type VerdantShield = CombatPoint & {
  target: CombatKind;
  size: number;
  start: number;
  end: number;
  impactAt: number;
  impactAngle: number;
};
export type ShieldCast = {
  owner: CombatKind;
  target: CombatKind;
  from: CombatPoint;
  to: CombatPoint;
  start: number;
  end: number;
};
export const shieldTiming = { cast: 480, duration: 2600 } as const;

/** Defense is a hit policy, so every attack and impulse passes through it. */
export class VerdantShields {
  readonly active: VerdantShield[] = [];
  readonly casts: ShieldCast[] = [];
  grant(owner: Combatant, target: Combatant, now: number) {
    this.active.splice(
      0,
      this.active.length,
      ...this.active.filter((s) => s.target !== target.kind),
    );
    this.active.push({
      ...target,
      target: target.kind,
      start: now,
      end: now + shieldTiming.duration,
      impactAt: -Infinity,
      impactAngle: 0,
    });
    this.casts.push({
      owner: owner.kind,
      target: target.kind,
      from: { ...owner },
      to: { ...target },
      start: now,
      end: now + shieldTiming.cast,
    });
  }
  protects(kind: CombatKind, now: number) {
    return this.active.some(
      (shield) => shield.target === kind && now < shield.end,
    );
  }
  absorb(target: Combatant, now: number, source?: CombatPoint) {
    const shield = this.active.find(
      (s) => s.target === target.kind && now < s.end,
    );
    if (!shield) return false;
    // One restrained surface ripple per short beat, even under dense star volleys.
    if (now - shield.impactAt > 100) {
      shield.impactAt = now;
      shield.impactAngle = source
        ? Math.atan2(source.y - target.y, source.x - target.x)
        : -Math.PI / 2;
    }
    return true;
  }
  casting(kind: CombatKind, now: number) {
    return this.casts.find((cast) => cast.owner === kind && now < cast.end);
  }
  step(actors: readonly Combatant[], now: number) {
    this.active.splice(
      0,
      this.active.length,
      ...this.active.filter(
        (s) => now < s.end && actors.some((a) => a.kind === s.target),
      ),
    );
    this.casts.splice(
      0,
      this.casts.length,
      ...this.casts.filter((cast) => now < cast.end),
    );
    for (const shield of this.active) {
      const target = actors.find((a) => a.kind === shield.target)!;
      Object.assign(shield, { x: target.x, y: target.y, size: target.size });
    }
    for (const cast of this.casts) {
      const owner = actors.find((a) => a.kind === cast.owner),
        target = actors.find((a) => a.kind === cast.target);
      if (owner) cast.from = { x: owner.x, y: owner.y };
      if (target) cast.to = { x: target.x, y: target.y };
    }
  }
  clear() {
    this.active.length = this.casts.length = 0;
  }
}
