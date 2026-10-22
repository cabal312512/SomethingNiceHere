import { clamp, type Combatant, type CombatPoint } from './model';
import { advanceProjectedMotion } from '../../../lib/projected-motion';
import { boxContact } from '../companion-contact';
import type { CombatKind } from './model';

type MovementSpace = {
  width: number;
  height: number;
  onBoundaryImpact?: (actor: Combatant, normalSpeed: number) => void;
  project(point: CombatPoint, size: number, kind?: CombatKind): CombatPoint;
};
const restitution = 0.78;

/** Keep full turns while tumbling; recover along the nearest angle without unwinding them. */
export function easeCombatAngle(
  current: number,
  target: number,
  dt: number,
  tumbling = false,
) {
  const delta = target - current;
  return (
    current +
    (tumbling ? delta : Math.atan2(Math.sin(delta), Math.cos(delta))) *
      (1 - Math.exp(-dt * 9))
  );
}

/** React at contact, with only subpixel tolerance for a damped arrival at the edge. */
export function viewportContact(
  self: Combatant,
  aim: CombatPoint,
  space: MovementSpace,
) {
  const c = self.contact ?? boxContact,
    left = c.left * self.size,
    right = space.width - c.right * self.size,
    top = c.top * self.size,
    bottom = space.height - c.bottom * self.size;
  const x =
      self.x <= left + 0.75 && aim.x < left
        ? 1
        : self.x >= right - 0.75 && aim.x > right
          ? -1
          : 0,
    y =
      self.y <= top + 0.75 && aim.y < top
        ? 1
        : self.y >= bottom - 0.75 && aim.y > bottom
          ? -1
          : 0;
  return x || y ? { x, y } : undefined;
}

/** Reflect both voluntary velocity and knockback, preserving a visible inward rebound. */
export function reboundCombatEdges(
  self: Combatant,
  impulse: CombatPoint,
  space: Pick<MovementSpace, 'width' | 'height' | 'onBoundaryImpact'>,
) {
  const c = self.contact ?? boxContact;
  let bounced = false;
  for (const [axis, min, max] of [
    [
      'x',
      Math.min(c.left * self.size, space.width / 2),
      space.width - Math.min(c.right * self.size, space.width / 2),
    ],
    [
      'y',
      Math.min(c.top * self.size, space.height / 2),
      space.height - Math.min(c.bottom * self.size, space.height / 2),
    ],
  ] as const) {
    const velocity = axis === 'x' ? 'vx' : 'vy',
      speed = self[velocity] + impulse[axis];
    if ((self[axis] <= min && speed < 0) || (self[axis] >= max && speed > 0)) {
      space.onBoundaryImpact?.(self, Math.abs(speed));
      self[velocity] *= -restitution;
      impulse[axis] *= -restitution;
      bounced = true;
    }
    self[axis] = clamp(self[axis], min, max);
  }
  return bounced;
}

export function advanceCombatMotion(
  self: Combatant,
  impulse: CombatPoint,
  dt: number,
  space: MovementSpace,
  bounce = restitution,
) {
  return advanceProjectedMotion(
    self,
    impulse,
    dt,
    self.size,
    (p, size) => {
      const c = self.contact ?? boxContact;
      return space.project(
        {
          x: clamp(
            p.x,
            Math.min(c.left * size, space.width / 2),
            space.width - Math.min(c.right * size, space.width / 2),
          ),
          y: clamp(
            p.y,
            Math.min(c.top * size, space.height / 2),
            space.height - Math.min(c.bottom * size, space.height / 2),
          ),
        },
        size,
        self.kind,
      );
    },
    bounce,
    (speed) => space.onBoundaryImpact?.(self, speed),
  );
}
