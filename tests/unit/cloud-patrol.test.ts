import { describe, expect, it } from 'vitest';
import {
  companionKinds,
  companionSize,
} from '../../packages/contracts/src/companions';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { cloudSeatOffset } from '../../apps/web/src/features/companions/page-companions/cloud-patrol';
import { CompanionRain } from '../../apps/web/src/features/settings/companion-rain';

describe('global cloud size and seated page patrol', () => {
  for (const width of [390, 1440]) {
    it(`starts the seated pair throughout the usable page at ${width}`, () => {
      const starts = [0.02, 0.18, 0.36, 0.61, 0.82, 0.98].map((roll) => {
        const world = new PageCompanionWorld(
          false,
          () => roll,
          'shared',
          'cloud-patrol',
        );
        world.resize(width, 900, []);
        world.step(1 / 60);
        const cloud = world.actors.find((a) => a.kind === 'cloud')!,
          leaf = world.actors.find((a) => a.kind === 'sprout')!;
        expect(cloud.body.y - leaf.body.y).toBeCloseTo(
          cloudSeatOffset(cloud.size, leaf.size),
        );
        const point = { x: cloud.body.x, y: cloud.body.y };
        world.dispose();
        return point;
      });
      expect(
        Math.max(...starts.map((p) => p.y)) -
          Math.min(...starts.map((p) => p.y)),
      ).toBeGreaterThan(900 * 0.6);
      expect(
        Math.max(...starts.map((p) => p.x)) -
          Math.min(...starts.map((p) => p.x)),
      ).toBeGreaterThan(width * 0.5);
    });
  }
  it('has one larger species and applies the same scale to the rain and page physics', () => {
    expect(companionKinds.filter((kind) => companionSize(kind, 1) > 1)).toEqual(
      ['cloud'],
    );
    const rain = new CompanionRain();
    rain.resize(1200, 800, { x: 200, y: 250, width: 800, height: 400 });
    const cloud = rain.actors.find((a) => a.kind === 'cloud')!,
      leaf = rain.actors.find((a) => a.kind === 'sprout')!;
    expect(cloud.size / leaf.size).toBeCloseTo(1.4);
    expect(cloud.body.circle / leaf.body.circle).toBeCloseTo(1.4);
  });
  for (const width of [390, 1440]) {
    it(`keeps the passenger seated across the viewport, resizing and card barriers at ${width}`, () => {
      const world = new PageCompanionWorld(
        false,
        () => 0.3,
        'shared',
        'cloud-patrol',
      );
      const resize = (w: number) =>
        world.resize(w, 900, [
          {
            x: w * 0.65,
            y: 600,
            width: w * 0.3,
            height: 200,
            blocked: true,
            scene: 'gacha',
          },
        ]);
      resize(width);
      const cloud = world.actors.find((a) => a.kind === 'cloud')!,
        leaf = world.actors.find((a) => a.kind === 'sprout')!;
      const positions: { x: number; y: number }[] = [];
      for (let frame = 0; frame < 12000; frame++) {
        world.step(1 / 60);
        expect(leaf.body.x).toBeCloseTo(cloud.body.x);
        expect(cloud.body.y - leaf.body.y).toBeCloseTo(
          cloudSeatOffset(cloud.size, leaf.size),
        );
        expect(cloud.size / leaf.size).toBeCloseTo(1.4);
        expect(leaf.body.angle).toBe(0);
        expect(cloud.body.angle).toBe(0);
        expect(leaf.body.y).toBeGreaterThan(leaf.size / 2);
        if (frame % 600 === 0) positions.push({ ...cloud.body });
      }
      expect(
        Math.max(...positions.map((p) => p.x)) -
          Math.min(...positions.map((p) => p.x)),
      ).toBeGreaterThan(width * 0.5);
      expect(
        Math.max(...positions.map((p) => p.y)) -
          Math.min(...positions.map((p) => p.y)),
      ).toBeGreaterThan(350);
      resize(width === 390 ? 1440 : 390);
      world.step(1 / 60);
      expect(cloud.body.y - leaf.body.y).toBeCloseTo(
        cloudSeatOffset(cloud.size, leaf.size),
      );
      expect(world.eventStage).toBe('patrolling');
      world.dispose();
    });
  }
  for (const kind of ['sprout', 'cloud'] as const) {
    it(`releases the seat and restores cloud behavior after interacting with ${kind}`, () => {
      const world = new PageCompanionWorld(
        false,
        () => 0.5,
        'shared',
        'cloud-patrol',
      );
      world.resize(1200, 800, []);
      world.step(0.016);
      const actor = world.actors.find((a) => a.kind === kind)!;
      world.grab(kind, actor.body);
      world.move({ x: 150, y: 250 }, 0.016);
      world.step(0.016);
      expect(world.phase).toBe('roam');
      expect(world.eventStage).toBe('released');
      expect(actor.body.x).toBeCloseTo(150);
      expect(actor.body.y).toBeCloseTo(250);
      const cloud = world.actors.find((a) => a.kind === 'cloud')!;
      expect(Number.isFinite(cloud.cloud!.until)).toBe(true);
      world.release(true);
      for (let i = 0; i < 400; i++) world.step(0.016);
      expect(
        world.actors.every((a) => Number.isFinite(a.body.x + a.body.y)),
      ).toBe(true);
      world.dispose();
    });
  }
});
