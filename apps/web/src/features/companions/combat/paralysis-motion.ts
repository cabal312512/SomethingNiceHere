import { advanceCombatMotion } from './movement';
import type { Combatant } from './model';
import type { BattleSpace } from './fighter';
import type { BuffState } from '../../entities/buffs';

/** Ballistic motion survives lost control; no steering, flight lift or landing rebound. */
export function advanceParalyzedMotion(
  actor: Combatant,
  dt: number,
  space: BattleSpace,
) {
  actor.vx *= Math.exp(-dt * 1.15);
  actor.vy += 680 * dt;
  advanceCombatMotion(actor, { x: 0, y: 0 }, dt, space, 0);
}

/** Two fast somersaults easing into a helpless tilted pose, shared by active and ended encounters. */
export function paralysisAngle(buff: BuffState, now: number, id: string) {
  const p = Math.min(1, Math.max(0, (now - buff.start) / 1350));
  const direction =
    [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 2 ? 1 : -1;
  return direction * (Math.PI * 4 + 0.35) * (1 - (1 - p) ** 2);
}
