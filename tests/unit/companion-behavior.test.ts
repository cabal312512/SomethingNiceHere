import { describe, it, expect } from 'vitest';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
  startSproutDash,
} from '../../apps/web/src/features/companions/sprout-behavior';
import { CompanionChatter } from '../../apps/web/src/features/companions/companion-dialogue';

describe('shared companion behaviours', () => {
  const space = { width: 1000, height: 600, floor: 584, gravity: 750 };
  it('occasionally selects a circle, long hover or distant jump and still permits ordinary behaviours', () => {
    const sample = { x: 470, y: 500, w: 75 };
    expect(chooseSproutExcursion(sample, 0, space, () => 0.04)?.kind).toBe(
      'circle',
    );
    const linger = chooseSproutExcursion(sample, 0, space, () => 0.16)!;
    expect(linger.kind).toBe('linger');
    expect(linger.end).toBeGreaterThan(9000);
    const leap = chooseSproutExcursion(sample, 0, space, () => 0.28)!;
    expect(leap.kind).toBe('leap');
    expect(Math.abs(leap.x - sample.x)).toBeGreaterThanOrEqual(
      space.width * 0.3,
    );
    expect(leap.vy).toBeLessThan(0);
    expect(chooseSproutExcursion(sample, 0, space, () => 0.8)).toBeUndefined();
  });
  it('flies through a visible loop without teleporting or escaping the sky, then finishes', () => {
    const body = {
      x: 470,
      y: 450,
      w: 75,
      vx: 0,
      vy: 0,
      angle: 0,
      omega: 0,
      wake() {},
    };
    const plan = chooseSproutExcursion(body, 0, space, () => 0.04)!;
    const positions: { x: number; y: number }[] = [];
    for (let time = 0; time < plan.end; time += 1000 / 120) {
      const motion = advanceSproutExcursion(plan, body, time, 1 / 120, space)!;
      expect(motion.levitating).toBe(true);
      body.x += body.vx / 120;
      body.y += body.vy / 120;
      expect(body.x).toBeGreaterThan(0);
      expect(body.x).toBeLessThan(space.width);
      expect(body.y).toBeGreaterThan(0);
      expect(body.y).toBeLessThan(space.floor);
      if (time > 1800) positions.push({ x: body.x, y: body.y });
    }
    expect(
      Math.max(...positions.map((p) => p.x)) -
        Math.min(...positions.map((p) => p.x)),
    ).toBeGreaterThan(100);
    expect(
      advanceSproutExcursion(plan, body, plan.end + 1, 1 / 120, space),
    ).toBeUndefined();
  });
  it('allows a hurt reaction to replace a pickup reaction, then suppresses repeated impact chatter', () => {
    const chatter = new CompanionChatter();
    expect(chatter.choose('grab', 0, () => 0.25)).toBeDefined();
    expect(chatter.choose('hurt', 100, () => 0.25)).toBeDefined();
    expect(chatter.choose('hurt', 400, () => 0.25)).toBeUndefined();
    expect(chatter.choose('grab', 1200, () => 0.25)).toBeUndefined();
    expect(chatter.choose('hurt', 7500, () => 0.25)).toBeDefined();
  });
  it('holds position while charging, accelerates toward its target and ends the shared dash', () => {
    const body = {
        x: 100,
        y: 250,
        vx: 0,
        vy: 0,
        angle: 0,
        omega: 0,
        wake() {},
      },
      plan = startSproutDash(body, { x: 600, y: 220 }, 0, 1200),
      positions: number[] = [];
    for (let t = 0; t < 1200; t += 1000 / 120) {
      const motion = advanceSproutExcursion(plan, body, t, 1 / 120, space)!;
      expect(motion.levitating).toBe(true);
      body.x += body.vx / 120;
      body.y += body.vy / 120;
      if (t < 350) expect(body.x).toBeCloseTo(100, 1);
      if (t > 800) positions.push(body.x);
    }
    expect(body.x).toBeGreaterThan(570);
    expect(body.x).toBeLessThan(650);
    expect(positions.at(-1)! - positions[0]!).toBeGreaterThan(150);
    expect(
      advanceSproutExcursion(plan, body, 1201, 1 / 120, space),
    ).toBeUndefined();
    expect(
      chooseSproutExcursion({ x: 200, y: 250, w: 60 }, 0, space, () => 0.37)
        ?.kind,
    ).toBe('dash');
  });
});
