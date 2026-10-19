import { describe, expect, it } from 'vitest';
import { CombatFighter } from '../../apps/web/src/features/companions/combat/fighter';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { steerHabitatHover } from '../../apps/web/src/features/companions/habitat-motion';
import { advanceCompanionParticles } from '../../apps/web/src/features/companions/companion-particle-life';
import { drawCompanionParticles } from '../../apps/web/src/features/companions/companion-particle-paint';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-particle';
import {
  cloudMotion,
  redirectCloudFlight,
} from '../../apps/web/src/features/companions/cloud-behavior';
import { outsideScenes } from '../../apps/web/src/features/companions/page-companions/obstacles';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { CompanionFlourishes } from '../../apps/web/src/features/companions/companion-flourishes';

describe('frontend responsibility boundaries', () => {
  it('turns a roaming cloud away from a scene card and a screen edge without waking sleepers', () => {
    for (const obstacle of [true, false]) {
      for (const speed of [8, 40]) {
        const body = { x: obstacle ? 170 : 470, y: 150, vx: speed, vy: 0 };
        const state = cloudMotion(450, 150);
        const project = (p: { x: number; y: number }) =>
          outsideScenes(
            p,
            20,
            obstacle ? [{ x: 200, y: 70, width: 150, height: 230 }] : [],
            500,
            400,
          );
        expect(redirectCloudFlight(body, state, 100, project, () => 0.5)).toBe(
          true,
        );
        expect(body.vx).toBeLessThan(0);
        expect(state.x).toBeLessThan(body.x);
        const sleeping = cloudMotion(450, 150, true);
        expect(redirectCloudFlight(body, sleeping, 200, project)).toBe(false);
        expect(sleeping.mode).toBe('sleep');
      }
    }
  });
  it('lets the chasing cloud show different reactions while the chase remains endless', () => {
    const world = new PageCompanionWorld(
      false,
      () => 0.6,
      'shared',
      'endless-chase',
    );
    world.resize(1200, 800, []);
    const faces = new Set<string>();
    for (let n = 0; n < 1100; n++) {
      world.step(0.016);
      if (world.time > 4000)
        faces.add(world.actors.find((a) => a.kind === 'cloud')!.expression);
    }
    expect(faces.has('straining')).toBe(true);
    expect(faces.size).toBeGreaterThanOrEqual(3);
    expect(world.phase).toBe('intro');
    world.dispose();
  });
  it('keeps cloud wind crisp and short rather than stacking a long history of overlapping strokes', () => {
    const scheduler = new CompanionFlourishes(),
      particles: CompanionParticle[] = [],
      identity = {};
    let peak = 0;
    for (let t = 0; t < 1600; t += 16) {
      scheduler.update(
        particles,
        identity,
        'cloud',
        {
          x: t * 0.04,
          y: 100,
          w: 70,
          h: 70,
          vx: 40,
          vy: 0,
          flying: t < 1000,
          expression: 'content',
        },
        t,
        false,
        () => 0.9,
      );
      advanceCompanionParticles(particles, 16);
      const wind = particles.filter(
        (p) => p.flourish?.kind === 'cloud-flight' && p.life > 0,
      );
      peak = Math.max(peak, wind.length);
      if (t > 1400) expect(wind).toHaveLength(0);
    }
    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThanOrEqual(4);
  });
  it('shields the threatened unprotected instance when two allies share the same species', () => {
    const actor = (
      kind: Combatant['kind'],
      id: string,
      team: number,
      x: number,
    ): Combatant => ({ kind, id, team, x, y: 200, vx: 0, vy: 0, size: 50 });
    const leaf = actor('sprout', 'leaf-one', 0, 250),
      first = actor('comet', 'star-one', 0, 200),
      second = actor('comet', 'star-two', 0, 300),
      enemy = actor('comet', 'enemy-star', 1, 600),
      combat = new CompanionCombat();
    combat.shields.grant({ ...leaf, id: 'other-healer' }, first, 0);
    combat.request('nova', enemy, leaf, 0);
    new CombatFighter('sprout', 0, () => 0.1).decide(
      leaf,
      [first, second, leaf, enemy],
      combat,
      10,
      false,
    );
    expect(combat.shields.active.map((s) => s.target)).toEqual([
      'star-one',
      'star-two',
    ]);
    combat.stop();
  });
  it('keeps hover motion close over the same elapsed time at 30, 60 and 120 Hz', () => {
    const simulate = (fps: number) => {
      const b = { x: 30, y: 40, vx: 15, vy: -10 };
      for (let n = 0; n < fps * 4; n++) {
        steerHabitatHover(b, 150, 180, 300, 1 / fps, (n * 1000) / fps);
        b.vy += 300 / fps;
        b.x += b.vx / fps;
        b.y += b.vy / fps;
      }
      return b;
    };
    const reference = simulate(60);
    for (const fps of [30, 120]) {
      const b = simulate(fps);
      expect(Math.hypot(b.x - reference.x, b.y - reference.y)).toBeLessThan(3);
      expect(Math.hypot(b.vx - reference.vx, b.vy - reference.vy)).toBeLessThan(
        5,
      );
    }
  });
  it('can repaint a particle frame without advancing its lifetime or position a second time', () => {
    const particles: CompanionParticle[] = [
      {
        x: 1,
        y: 2,
        vx: 20,
        vy: -10,
        life: 1000,
        max: 1000,
        size: 3,
        color: '#aef',
        star: false,
      },
    ];
    advanceCompanionParticles(particles, 16);
    const before = structuredClone(particles);
    const noop = () => {};
    const ctx = {
      save: noop,
      restore: noop,
      translate: noop,
      beginPath: noop,
      arc: noop,
      fill: noop,
    } as unknown as CanvasRenderingContext2D;
    drawCompanionParticles(ctx, particles);
    drawCompanionParticles(ctx, particles);
    expect(particles).toEqual(before);
  });
});
