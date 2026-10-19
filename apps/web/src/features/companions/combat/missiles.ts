import { combatId } from './model';
import type { Combatant, CombatMissile } from './model';

/** The ordinary homing star, shared by free combat and authored launches. */
export function createSeeker(
  from: Combatant,
  target: Combatant,
  now: number,
  launchAngle?: number,
): CombatMissile {
  const angle = launchAngle ?? Math.atan2(target.y - from.y, target.x - from.x),
    speed = from.size * 7;
  return {
    kind: 'seeker',
    x: from.x,
    y: from.y,
    owner: combatId(from),
    target: combatId(target),
    team: from.team,
    start: now,
    end: now + 2100,
    angle,
    size: from.size,
    hit: new Map(),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    previous: { x: from.x, y: from.y },
    trail: [],
    launched: false,
    outboundUntil: launchAngle === undefined ? undefined : now + 350,
    range: from.size * 11,
    travelled: 0,
  };
}
