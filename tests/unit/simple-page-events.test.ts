import { describe, expect, it } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import type { PageEventId } from '../../apps/web/src/features/companions/page-companions/event-selection';
import { starChaseTiming } from '../../apps/web/src/features/companions/page-companions/catch-a-star';

const advance = (world: PageCompanionWorld, ms: number) => {
  for (let t = 0; t < ms; t += 16) world.step(0.016);
};
const make = (event: PageEventId, random = () => 0.1, width = 1200) => {
  const world = new PageCompanionWorld(random, 'shared', event);
  world.resize(width, 800, [
    { x: 20, y: 300, width: width - 40, height: 350 },
    { x: width * 0.35, y: 420, width: width * 0.3, height: 250, blocked: true },
  ]);
  world.step(0.016);
  return world;
};
describe('simple shared page events', () => {
  it('waits for a real card before showing the pudding on a slowly loading page', () => {
    const world = new PageCompanionWorld(() => 0.1, 'shared', 'pudding-hello');
    world.resize(1200, 800, []);
    advance(world, 1000);
    expect(world.actors[0]!.visible).toBe(false);
    expect(world.phase).toBe('intro');
    world.resize(1200, 800, [{ x: 40, y: 250, width: 800, height: 400 }]);
    world.step(0.016);
    expect(world.actors[0]!.visible).toBe(true);
    expect(
      world.actors[0]!.body.y + world.actors[0]!.body.circle + 1,
    ).toBeCloseTo(250);
    expect(world.phase).toBe('roam');
    world.dispose();
  });
  it.each([0.1, 0.8])(
    'starts one normal visitor immediately and permits encounters only for the sprout (%s)',
    (roll) => {
      const world = make('solo-visitor', () => roll);
      const visitors = world.actors.filter((a) => a.visible);
      expect(visitors).toHaveLength(1);
      expect(visitors[0]!.kind).toBe(roll < 0.5 ? 'sprout' : 'cloud');
      expect(world.phase).toBe('roam');
      expect(world.encounter!.enabled).toBe(roll < 0.5);
      expect(world.spawnCalculator()).toBe(roll < 0.5);
      world.dispose();
    },
  );
  it('places the pudding on a real card top, says its line, and releases it into normal activity', () => {
    const world = make('pudding-hello');
    const pudding = world.actors[0]!;
    expect(pudding.kind).toBe('pudding');
    expect(pudding.body.y + pudding.body.circle + 1).toBeCloseTo(300);
    expect(pudding.speech?.line).toBe('here');
    expect(world.phase).toBe('roam');
    expect(world.encounter).toBeUndefined();
    advance(world, 3000);
    expect(pudding.speech!.until).toBeLessThan(world.time);
    world.dispose();
  });
  it.each([390, 1200])(
    'evades exactly 100 approaches, then accepts a grab and dies while its wave finishes at %s',
    (width) => {
      const world = make('catch-a-star', () => 0.1, width);
      const star = world.actors[0]!;
      expect(star.speech?.line).toBe('catch-me');
      expect(world.encounter).toBeUndefined();
      for (let n = 0; n < starChaseTiming.escapes; n++) {
        const from = { x: star.body.x, y: star.body.y };
        if (n % 2) world.pointerNear(from);
        else expect(world.grab('comet', from)).toBe(false);
        expect(world.isHolding).toBe(false);
        expect(
          Math.hypot(star.body.x - from.x, star.body.y - from.y),
        ).toBeGreaterThan(star.size);
        const position = { x: star.body.x, y: star.body.y };
        world.pointerNear(position); // The same frame must not consume another escape.
        expect(star.body.x).toBe(position.x);
        expect(star.body.y).toBe(position.y);
        advance(world, 208);
      }
      expect(world.eventStage).toBe('tired');
      expect(['straining', 'yawning']).toContain(star.expression);
      const stopped = { x: star.body.x, y: star.body.y };
      world.pointerNear(stopped);
      advance(world, 1000);
      expect(star.body.x).toBe(stopped.x);
      expect(star.body.y).toBe(stopped.y);
      expect(world.grab('comet', star.body)).toBe(true);
      world.step(0.016);
      expect(star.speech?.line).toBe('persistence');
      expect(star.expression).toBe('hurt');
      advance(world, starChaseTiming.thanks);
      expect(world.eventStage).toBe('exploding');
      expect(star.visible).toBe(false);
      expect(world.vitality.get('comet')!.hp).toBe(0);
      expect(world.isHolding).toBe(false);
      advance(world, 1700);
      expect(world.eventStage).toBe('gone');
      expect(world.phase).toBe('roam');
      advance(world, 5000);
      expect(star.visible).toBe(false);
      world.dispose();
      expect(world.particles).toHaveLength(0);
      expect(world.physics.bodies).toHaveLength(0);
    },
  );
  it('uses a fast dash on a clear route and ignores remote pointer movement', () => {
    const world = make('catch-a-star', () => 0.8);
    world.resize(1200, 800, []);
    const star = world.actors[0]!;
    const before = { x: star.body.x, y: star.body.y };
    world.pointerNear({ x: 1100, y: 700 });
    expect(star.body.x).toBe(before.x);
    for (let n = 0; n < 20 && world.eventStage !== 'dashing'; n++) {
      world.pointerNear(star.body);
      if (world.eventStage === 'dashing') break;
      advance(world, 260);
    }
    expect(world.eventStage).toBe('dashing');
    advance(world, 260);
    expect(world.eventStage).toBe('waiting');
    world.dispose();
  });
});
