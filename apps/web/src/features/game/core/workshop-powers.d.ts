import type { World } from './physics.js';
import type { Effects } from './effects.js';
export type PowerHost = {
  W: number;
  H: number;
  time: number;
  world: Pick<World, 'bodies'>;
  fx: Pick<Effects, 'bloom' | 'wind'>;
  explode(x: number, y: number, power: number): void;
  stormEmission?: number;
};
export function bloom(
  game: PowerHost,
  point: { x: number; y: number },
  effectLimit?: number,
): void;
export function storm(
  game: PowerHost,
  point: { x: number; y: number },
  dt: number,
): void;
