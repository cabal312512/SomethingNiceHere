import type { PagePoint } from './obstacles';
import type { PageActor } from './world';

/** Eye movement uses SVG units, independently of the character's physical size. */
export function lookAt(actor: PageActor, point?: PagePoint) {
  const dx = (point?.x ?? actor.body.x) - actor.body.x;
  const dy = (point?.y ?? actor.body.y) - actor.body.y;
  const distance = Math.max(100, Math.hypot(dx, dy));
  actor.gaze = { x: (dx / distance) * 3.2, y: (dy / distance) * 2.4 };
}
