import {
  combatId,
  combatRayLength,
  type Combatant,
  type CombatTarget,
  type CombatId,
  type CombatPoint,
  type LaserSegment,
} from './model';
import type { EntityProtection } from '../../entities/protection';
export const prismOutline = [
  [-0.72, -1],
  [0.72, -1],
  [1, -0.72],
  [1, 0.72],
  [0.72, 1],
  [-0.72, 1],
  [-1, 0.72],
  [-1, -0.72],
] as const;
const prismPlanes = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.72],
  [-1, 1, 1.72],
  [1, -1, 1.72],
  [-1, -1, 1.72],
] as const;

export type PrismShield = CombatPoint & {
  owner: CombatId;
  team: number;
  size: number;
  start: number;
  end: number;
  impactAt: number;
};
/** A defense policy with the same bevelled face geometry used by its renderer. */
export class PrismShields {
  constructor(private readonly protection?: EntityProtection) {}
  readonly active: PrismShield[] = [];
  grant(actor: Combatant, now: number) {
    if (this.protects(combatId(actor), now)) return false;
    this.protection?.grantInvulnerability(
      combatId(actor),
      'prism-shield',
      now + 3400,
    );
    this.active.push({
      ...actor,
      owner: combatId(actor),
      start: now,
      end: now + 3400,
      impactAt: -Infinity,
    });
    return true;
  }
  protects(id: CombatId, now: number) {
    return this.active.some((s) => s.owner === id && now < s.end);
  }
  absorb(actor: CombatTarget, now: number) {
    const shield = this.active.find(
      (s) => s.owner === combatId(actor) && now < s.end,
    );
    if (!shield) return false;
    shield.impactAt = now;
    return true;
  }
  step(actors: readonly Combatant[], now: number) {
    for (let n = this.active.length - 1; n >= 0; n--) {
      const s = this.active[n]!,
        a = actors.find((a) => combatId(a) === s.owner);
      if (!a || now >= s.end) this.active.splice(n, 1);
      else Object.assign(s, { x: a.x, y: a.y, size: a.size, team: a.team });
    }
  }
  /** Bounded specular bounces. Each reflected leg adopts its reflector's current faction. */
  trace(
    from: CombatPoint,
    angle: number,
    owner: CombatId,
    team: number,
    now: number,
    width: number,
    height: number,
    maximum = Infinity,
  ) {
    const segments: LaserSegment[] = [];
    let point = { ...from },
      skipped = owner;
    for (let bounce = 0; bounce < 3; bounce++) {
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      let length = Math.min(
          maximum,
          combatRayLength(point, angle, width, height),
        ),
        hit: PrismShield | undefined,
        normal = { x: 0, y: 0 };
      for (const s of this.active) {
        if (s.owner === skipped || s.team === team || now >= s.end) continue;
        const r = s.size * 0.74;
        let entry = -Infinity,
          exit = Infinity,
          nx = 0,
          ny = 0,
          misses = false;
        for (const [px, py, limit] of prismPlanes) {
          const origin = (point.x - s.x) * px + (point.y - s.y) * py,
            direction = dx * px + dy * py,
            boundary = limit * r;
          if (Math.abs(direction) < 1e-8) {
            if (origin > boundary) misses = true;
            continue;
          }
          const t = (boundary - origin) / direction;
          if (direction < 0) {
            if (t > entry) {
              entry = t;
              const magnitude = Math.hypot(px, py);
              nx = px / magnitude;
              ny = py / magnitude;
            }
          } else exit = Math.min(exit, t);
        }
        if (!misses && entry >= 0 && entry <= exit && entry < length) {
          length = entry;
          hit = s;
          normal = { x: nx, y: ny };
        }
      }
      segments.push({
        ...point,
        angle,
        length,
        owner,
        team,
        reflected: bounce > 0,
      });
      if (!hit || bounce === 2) break;
      hit.impactAt = now;
      const dot = dx * normal.x + dy * normal.y;
      angle = Math.atan2(dy - 2 * dot * normal.y, dx - 2 * dot * normal.x);
      point = {
        x: point.x + dx * length + Math.cos(angle) * 0.5,
        y: point.y + dy * length + Math.sin(angle) * 0.5,
      };
      owner = skipped = hit.owner;
      team = hit.team;
      maximum = Math.max(0, maximum - length);
    }
    return segments;
  }
  clear() {
    for (const shield of this.active)
      this.protection?.revokeInvulnerability(shield.owner, 'prism-shield');
    this.active.length = 0;
  }
  limitEnd(until: number) {
    for (const shield of this.active) {
      shield.end = Math.min(shield.end, until);
      this.protection?.grantInvulnerability(
        shield.owner,
        'prism-shield',
        shield.end,
      );
    }
  }
}
