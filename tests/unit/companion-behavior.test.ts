import { describe, it, expect } from 'vitest';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
  startSproutDash,
} from '../../apps/web/src/features/companions/sprout-behavior';
import { CompanionChatter } from '../../apps/web/src/features/companions/companion-dialogue';
import { emitCalculatorArrivalPulse } from '../../apps/web/src/features/companions/calculator-effects';
import { advanceCompanionParticles } from '../../apps/web/src/features/companions/companion-particle-life';
import {
  CompanionFlourishes,
  emitCompanionAccent,
  emitSproutTrail,
  type CompanionParticle,
} from '../../apps/web/src/features/companions/companion-effects';

describe('shared companion behaviours', () => {
  it('emits no calculator interaction accent, while retaining other companion accents', () => {
    const particles: CompanionParticle[] = [],
      sample = { x: 200, y: 200, w: 60, h: 60 };
    for (const reduced of [false, true])
      emitCompanionAccent(
        particles,
        'calculator',
        sample,
        1,
        reduced,
        () => 0.5,
      );
    expect(particles).toHaveLength(0);
    emitCompanionAccent(particles, 'cloud', sample, 1, false, () => 0.5);
    const original = [...particles];
    emitCompanionAccent(particles, 'calculator', sample, 1, false, () => 0.5);
    expect(particles).toEqual(original);
    expect(particles.length).toBeGreaterThan(0);
  });
  it('keeps calculator materialisation separate, bounded and finite in both motion modes', () => {
    const normal: CompanionParticle[] = [],
      reduced: CompanionParticle[] = [],
      sample = { x: 200, y: 200, w: 60, h: 60 };
    emitCalculatorArrivalPulse(normal, sample, false, () => 0.5);
    emitCalculatorArrivalPulse(reduced, sample, true, () => 0.5);
    expect(normal.some((p) => p.electric)).toBe(true);
    expect(reduced.length).toBeGreaterThan(0);
    expect(reduced.length).toBeLessThan(normal.length);
    for (let n = 0; n < 100; n++)
      emitCalculatorArrivalPulse(normal, sample, false, () => 0.5);
    expect(normal.length).toBeLessThanOrEqual(300);
    for (const particles of [normal, reduced]) {
      for (let n = 0; n < 60; n++) advanceCompanionParticles(particles, 16);
      expect(particles).toHaveLength(0);
    }
  });
  it('emits visible cloud wind only while flying, with a bounded per-body cadence', () => {
    const particles: CompanionParticle[] = [],
      effects = new CompanionFlourishes(),
      body = {};
    const sample = {
      x: 100,
      y: 150,
      w: 80,
      h: 80,
      vx: 60,
      vy: 5,
      expression: 'flying' as const,
      flying: true,
    };
    effects.update(particles, body, 'cloud', sample, 100, false, () => 1);
    expect(
      particles.filter((p) => p.flourish?.kind === 'cloud-flight'),
    ).toHaveLength(2);
    effects.update(particles, body, 'cloud', sample, 110, false, () => 1);
    expect(particles).toHaveLength(2);
    effects.update(
      particles,
      body,
      'cloud',
      { ...sample, expression: 'sleepy' },
      230,
      false,
      () => 1,
    );
    effects.update(
      particles,
      body,
      'cloud',
      { ...sample, flying: false },
      250,
      false,
      () => 1,
    );
    expect(particles).toHaveLength(2);
  });
  const space = { width: 1000, height: 600, floor: 584, gravity: 750 };
  it('suppresses the shared movement trail during sleep and resumes after waking', () => {
    const particles: CompanionParticle[] = [],
      sample = { x: 200, y: 200, w: 60, h: 60, vx: 100, vy: 0 };
    emitSproutTrail(
      particles,
      { ...sample, expression: 'sleepy', dashing: true },
      1600,
      16,
      false,
      () => 0,
    );
    expect(particles).toHaveLength(0);
    emitSproutTrail(
      particles,
      { ...sample, expression: 'happy' },
      1616,
      16,
      false,
      () => 0,
    );
    expect(particles.length).toBeGreaterThan(0);
  });
  it('keeps the original accents separate from independently scheduled optional effects', () => {
    const particles: CompanionParticle[] = [],
      effects = new CompanionFlourishes(),
      first = {},
      second = {},
      sample = { x: 200, y: 200, w: 60, h: 60 };
    emitCompanionAccent(particles, 'cloud', sample, 1, false, () => 0.5);
    expect(particles.every((p) => !p.flourish)).toBe(true);
    const originalCount = particles.length;
    effects.update(particles, first, 'cloud', sample, 0, false, () => 0);
    effects.update(particles, first, 'cloud', sample, 1000, false, () => 0);
    expect(particles).toHaveLength(originalCount);
    effects.update(particles, first, 'cloud', sample, 10000, false, () => 0);
    expect(particles.filter((p) => p.flourish).length).toBeGreaterThan(0);
    const eventCount = particles.length;
    for (let frame = 0; frame < 60; frame++)
      effects.update(
        particles,
        first,
        'cloud',
        sample,
        10000 + frame * 16,
        false,
        () => 0,
      );
    expect(particles).toHaveLength(eventCount);
    effects.update(particles, second, 'comet', sample, 10000, false, () => 0);
    effects.update(particles, second, 'comet', sample, 14000, false, () => 0);
    expect(particles.some((p) => p.flourish?.kind === 'constellation')).toBe(
      true,
    );
  });
  it('allows a scheduled opportunity to pass without an effect and respects reduced motion', () => {
    const particles: CompanionParticle[] = [],
      effects = new CompanionFlourishes(),
      actor = {},
      sample = { x: 200, y: 200, w: 60, h: 60 };
    effects.update(particles, actor, 'lantern', sample, 0, false, () => 0);
    effects.update(
      particles,
      actor,
      'lantern',
      sample,
      10000,
      false,
      () => 0.9,
    );
    expect(particles).toHaveLength(0);
    effects.update(particles, actor, 'lantern', sample, 25000, true, () => 0);
    expect(particles).toHaveLength(0);
    effects.update(particles, actor, 'lantern', sample, 25000, false, () => 0);
    expect(particles.some((p) => p.flourish?.kind === 'firefly')).toBe(true);
  });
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
  it('keeps the calculator silent without consuming another companion’s dialogue cooldown', () => {
    const chatter = new CompanionChatter();
    expect(chatter.choose('grab', 0, () => 0, 'calculator')).toBeUndefined();
    expect(chatter.choose('hurt', 100, () => 0, 'calculator')).toBeUndefined();
    expect(chatter.choose('grab', 100, () => 0, 'sprout')).toBeDefined();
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
