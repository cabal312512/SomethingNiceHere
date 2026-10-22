import type { CombatPoint, CombatTarget } from './model';

/** Shared flame reach/contact policy; a cone for breath, a narrow line for the focused channel. */
export function touchesFlame(
  source: CombatPoint & { angle: number; range: number },
  target: CombatTarget,
  spread = 0.84,
  halfWidth = 0,
) {
  const dx = target.x - source.x,
    dy = target.y - source.y,
    along = dx * Math.cos(source.angle) + dy * Math.sin(source.angle),
    across = Math.abs(
      dx * Math.sin(source.angle) - dy * Math.cos(source.angle),
    ),
    radius = target.size * 0.4;
  return (
    along >= -radius &&
    Math.hypot(dx, dy) < source.range + radius &&
    across < Math.max(0, along) * spread + halfWidth + radius
  );
}
