import { Physics } from '../../game/core/physics.js';
import type { CoreEntity } from './core-types';

/** Art and colliders agree on the deck; the sail's empty bounding box is never a solid wall. */
export function createRaftBody(
  entity: CoreEntity,
  x: number,
  y: number,
  settings: {
    static: boolean;
    bounce: number;
    friction: number;
    density: number;
  },
) {
  const { w, h } = entity;
  const rect = (cx: number, cy: number, rw: number, rh: number) => [
    { x: cx - rw / 2, y: cy - rh / 2 },
    { x: cx + rw / 2, y: cy - rh / 2 },
    { x: cx + rw / 2, y: cy + rh / 2 },
    { x: cx - rw / 2, y: cy + rh / 2 },
  ];
  if (entity.prop === 'sea-raft')
    return Physics.Body.compound(
      x,
      y,
      [rect(0, h * 0.04, w * 0.94, h * 0.68)],
      { ...settings, density: settings.density * 0.6 },
    );
  if (entity.prop === 'sea-sail')
    return Physics.Body.compound(
      x,
      y,
      [rect(-w * 0.25, 0, w * 0.045, h * 0.94)],
      settings,
    );
  if (entity.prop === 'sea-rail')
    return Physics.Body.compound(
      x,
      y,
      [
        rect(-w * 0.34, h * 0.02, w * 0.1, h * 0.9),
        rect(w * 0.34, h * 0.02, w * 0.1, h * 0.9),
        rect(0, -h * 0.24, w * 0.86, h * 0.11),
      ],
      settings,
    );
  return undefined;
}
