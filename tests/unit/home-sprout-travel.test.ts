import { describe, expect, it, vi } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import {
  HomeSproutTravel,
  type HomeSproutPort,
} from '../../apps/web/src/features/plaza/world/home-sprout-travel';
const core = { x: 30, y: 110, width: 700, height: 560, blocked: true };
const game = { x: 800, y: 390, width: 350, height: 180, blocked: true };
function create() {
  const world = new PageCompanionWorld(() => 0.1, 'home');
  world.resize(1280, 900, [
    core,
    game,
    { x: 30, y: 700, width: 700, height: 150 },
  ]);
  let outside = false;
  const port: HomeSproutPort = {
    canTravelSprout: true,
    sproutTone: 2,
    get sproutOutside() {
      return outside;
    },
    leaveSprout: vi.fn(() => {
      outside = true;
      return { x: 200, y: 260 };
    }),
    recallSprout: vi.fn(() => {
      outside = false;
      return { x: 370, y: 310 };
    }),
  };
  return { world, port, travel: new HomeSproutTravel(() => 0.1) };
}
const overlapping = (x: number, y: number, radius: number, r: typeof core) =>
  x + radius > r.x &&
  x - radius < r.x + r.width &&
  y + radius > r.y &&
  y - radius < r.y + r.height;
describe('homepage sprout ownership and boundaries', () => {
  it('hands the pond calculator health to the outside actor once, then recalls it on leaving', () => {
    const { world, port, travel } = create();
    const life = { hp: 5678, maxHp: 6000, defense: 0.5 };
    port.leaveCalculator = vi.fn(() => ({ from: { x: 680, y: 440 }, life }));
    port.recallCalculator = vi.fn();
    travel.step(world, port);
    expect(world.spawnCalculator()).toBe(true);
    travel.step(world, port);
    travel.step(world, port);
    expect(port.leaveCalculator).toHaveBeenCalledOnce();
    expect(world.vitality.get('calculator')!.hp).toBe(life.hp);
    world.vitality.apply('calculator', { kind: 'seeker' }, world.time);
    expect(life.hp).toBeLessThan(5678);
    travel.dispose(world);
    expect(port.recallCalculator).toHaveBeenCalledOnce();
    expect(world.actors.every((a) => !a.visible)).toBe(true);
    world.dispose();
  });
  it('does not leave during the performance, waits afterwards and can return on a later random decision', () => {
    const { world, port, travel } = create();
    const waiting = { ...port, canTravelSprout: false };
    travel.step(world, waiting);
    world.step(0.25);
    expect(world.actors[0]!.visible).toBe(false);
    travel.step(world, port);
    for (let i = 0; i < 1300; i++) {
      world.step(0.016);
      travel.step(world, port);
    }
    expect(port.leaveSprout).toHaveBeenCalledOnce();
    expect(port.sproutOutside).toBe(true);
    expect(world.actors.filter((a) => a.visible)).toHaveLength(1);
    for (
      let i = 0;
      i < 1250 && !vi.mocked(port.recallSprout).mock.calls.length;
      i++
    ) {
      world.step(0.016);
      travel.step(world, port);
    }
    expect(port.recallSprout).toHaveBeenCalled();
    expect(port.sproutOutside).toBe(false);
    expect(world.actors[0]!.visible).toBe(false);
    world.dispose();
  });
  it('blocks both scene areas during roaming and direct dragging, with independent internal physics', () => {
    const { world } = create();
    world.enterHome({ x: 200, y: 260 });
    for (const obstacle of [core, game]) {
      world.grab('sprout', world.actors[0]!.body);
      world.move(
        {
          x: obstacle.x + obstacle.width / 2,
          y: obstacle.y + obstacle.height / 2,
        },
        0.016,
      );
      const actor = world.actors[0]!;
      expect(
        overlapping(actor.body.x, actor.body.y, actor.size / 2, obstacle),
      ).toBe(false);
      world.release(true);
    }
    for (let i = 0; i < 3000; i++) {
      world.step(0.016);
      const actor = world.actors[0]!;
      expect(
        [core, game].some((r) =>
          overlapping(actor.body.x, actor.body.y, actor.size / 2, r),
        ),
      ).toBe(false);
    }
    world.dispose();
  });
  it('can draw no departure, and recalls the sole outside actor when a scene or preference changes', () => {
    const { world, port } = create();
    const never = new HomeSproutTravel(() => 0.99);
    never.step(world, port);
    for (let i = 0; i < 300; i++) {
      world.step(0.25);
      never.step(world, port);
    }
    expect(port.leaveSprout).not.toHaveBeenCalled();
    const travel = new HomeSproutTravel(() => 0.1);
    travel.step(world, port);
    for (let i = 0; i < 45; i++) {
      world.step(0.25);
      travel.step(world, port);
    }
    expect(port.sproutOutside).toBe(true);
    travel.dispose(world);
    expect(port.sproutOutside).toBe(false);
    expect(world.actors.some((a) => a.visible)).toBe(false);
    world.dispose();
  });
});
