import type { Body } from '../game/core/physics';
export function isRollingCompanion(kind: string | undefined): boolean;
export function driveCompanionRoll(
  body: Body,
  dt: number,
  targetVelocity?: number,
): void;
