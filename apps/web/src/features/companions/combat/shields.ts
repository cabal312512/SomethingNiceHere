import { combatId, type CombatId } from './model';
import { type Combatant, type CombatPoint, type CombatTarget } from './model';
import type { EntityProtection } from '../../entities/protection';

export type VerdantShield = CombatPoint & {
  target: CombatId;
  size: number;
  start: number;
  end: number;
  impactAt: number;
  impactAngle: number;
  healedUntil: number;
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
/** Health per second, integrated only over the shield's actual active interval. */
export const shieldHealing = { perSecond: 120 } as const;

/** Defense is a hit policy, so every attack and impulse passes through it. */
export class VerdantShields {
  constructor(private readonly protection?: EntityProtection) {}
  readonly active: VerdantShield[] = [];
  readonly casts: ShieldCast[] = [];
  grant(owner: Combatant, target: Combatant, now: number) {
    this.protection?.grantInvulnerability(
      combatId(target),
      'verdant-shield',
      now + shieldTiming.duration,
    );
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
      healedUntil: now,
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
  absorb(target: CombatTarget, now: number, source?: CombatPoint) {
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
  step(
    actors: readonly Combatant[],
    now: number,
    heal?: (id: CombatId, amount: number) => void,
    expire?: (id: CombatId, time: number) => void,
  ) {
    for (const shield of this.active) {
      const until = Math.min(now, shield.end);
      if (until > shield.healedUntil) {
        if (actors.some((a) => combatId(a) === shield.target))
          heal?.(
            shield.target,
            ((until - shield.healedUntil) / 1000) * shieldHealing.perSecond,
          );
        shield.healedUntil = until;
      }
      if (
        now >= shield.end &&
        actors.some((a) => combatId(a) === shield.target)
      )
        expire?.(shield.target, shield.end);
    }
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
    for (const shield of this.active)
      this.protection?.revokeInvulnerability(shield.target, 'verdant-shield');
    this.active.length = this.casts.length = 0;
  }
  limitEnd(until: number) {
    for (const shield of this.active) {
      shield.end = Math.min(shield.end, until);
      this.protection?.grantInvulnerability(
        shield.target,
        'verdant-shield',
        shield.end,
      );
    }
  }
}
