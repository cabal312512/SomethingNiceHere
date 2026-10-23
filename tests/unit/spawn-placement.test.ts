import { describe, expect, it } from 'vitest';
import { findSpawnPosition } from '../../apps/web/src/features/game/core/spawn-placement.js';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';

function setup() {
  const world = new Physics.World(900, 600);
  return { W: 900, H: 600, world };
}
const item = { material: 'clay', size: 100, x: 450, y: 180 };

describe('user-added toy placement', () => {
  it('separates consecutive soft toys and keeps the requested size', () => {
    const game = setup(),
      positions = [];
    for (let n = 0; n < 8; n++) {
      const p = findSpawnPosition(game, item)!;
      expect(p).not.toBeNull();
      for (const other of positions)
        expect(
          Math.max(Math.abs(p.x - other.x), Math.abs(p.y - other.y)),
        ).toBeGreaterThan(126);
      positions.push(p);
      game.world.add(Physics.Body.rectangle(p.x, p.y, 110, 110));
    }
    expect(item.size).toBe(100);
  });
  it('treats a stretched soft membrane interior as occupied space', () => {
    const game = setup();
    const soft = new Physics.SoftBody([
      { x: 150, y: 80 },
      { x: 750, y: 80 },
      { x: 750, y: 470 },
      { x: 150, y: 470 },
    ]);
    game.world.addSoft(soft);
    const p = findSpawnPosition(game, { ...item, size: 25, y: 250 });
    expect(p).not.toBeNull();
    expect(p!.x < 120 || p!.x > 780 || p!.y > 500).toBe(true);
  });
  it('leaves a crowded batch waiting instead of intersecting existing objects', () => {
    const game = setup();
    game.world.add(Physics.Body.rectangle(450, 300, 900, 600));
    expect(findSpawnPosition(game, item)).toBeNull();
    game.world.clear();
    expect(findSpawnPosition(game, item)).toEqual({ x: 450, y: 180 });
  });
});
