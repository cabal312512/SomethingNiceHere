import type { CombatPoint } from './model';
import { traceProjectedTravel } from '../../../lib/projected-motion';

/** Sweep scripted travel through an adapter's geometry, rather than teleporting across a wall. */
export function sweepCombatTravel(
  from: CombatPoint,
  to: CombatPoint,
  size: number,
  project: (point: CombatPoint, size: number) => CombatPoint,
) {
  return traceProjectedTravel(from, to, size, project).point;
}
