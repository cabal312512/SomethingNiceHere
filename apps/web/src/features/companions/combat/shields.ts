import { combatId, type CombatId } from './model';
import { type Combatant, type CombatPoint } from './model';

export type VerdantShield = CombatPoint & {
  target: CombatId;
  size: number;
  start: number;
  end: number;
  impactAt: number;
  impactAngle: number;
};
export type ShieldCast = {
  owner: CombatId;
  target: CombatId;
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
      ...this.active.filter((s) => s.target !== combatId(target)),
    );
    this.active.push({
      ...target,
      target: combatId(target),
      start: now,
      end: now + shieldTiming.duration,
      impactAt: -Infinity,
      impactAngle: 0,
    });
    this.casts.push({
      owner: combatId(owner),
      target: combatId(target),
      from: { ...owner },
      to: { ...target },
      start: now,
      end: now + shieldTiming.cast,
    });
  }
  protects(kind: CombatId, now: number) {
    return this.active.some(
      (shield) => shield.target === kind && now < shield.end,
    );
  }
  absorb(target: Combatant, now: number, source?: CombatPoint) {
    const shield = this.active.find(
      (s) => s.target === combatId(target) && now < s.end,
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
  casting(kind: CombatId, now: number) {
    return this.casts.find((cast) => cast.owner === kind && now < cast.end);
  }
  step(actors: readonly Combatant[], now: number) {
    this.active.splice(
      0,
      this.active.length,
      ...this.active.filter(
        (s) => now < s.end && actors.some((a) => combatId(a) === s.target),
      ),
    );
    this.casts.splice(
      0,
      this.casts.length,
      ...this.casts.filter((cast) => now < cast.end),
    );
    for (const shield of this.active) {
      const target = actors.find((a) => combatId(a) === shield.target)!;
      Object.assign(shield, { x: target.x, y: target.y, size: target.size });
    }
    for (const cast of this.casts) {
      const owner = actors.find((a) => combatId(a) === cast.owner),
        target = actors.find((a) => combatId(a) === cast.target);
      if (owner) cast.from = { x: owner.x, y: owner.y };
      if (target) cast.to = { x: target.x, y: target.y };
    }
  }
  clear() {
    this.active.length = this.casts.length = 0;
  }
}
