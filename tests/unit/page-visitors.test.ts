import { describe, expect, it } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { mushroomWatchDelay } from '../../apps/web/src/features/companions/page-companions/mushroom-watch';
import type { PageEventId } from '../../apps/web/src/features/companions/page-companions/event-selection';

function make(
  event: PageEventId,
  random = () => 0.5,
  width = 1440,
  height = 900,
) {
  const world = new PageCompanionWorld(random, 'shared', event);
  world.setPeaceful(true);
  world.resize(width, height, [
    { x: 15, y: 250, width: width - 30, height: 600, identity: {} },
  ]);
  return world;
}
function advance(world: PageCompanionWorld, ms: number) {
  const until = world.time + ms;
  while (world.time < until)
    world.step(Math.min(1 / 60, (until - world.time) / 1000));
}

describe('ordinary page visitors', () => {
  it('keeps a quiet draw empty indefinitely and never offers a calculator summon', () => {
    const world = make('none');
    advance(world, 10000);
    expect(world.actors).toHaveLength(0);
    expect(world.phase).toBe('roam');
    expect(world.eventStage).toBe('quiet');
    expect(world.canSummonCalculator).toBe(false);
    expect(world.particles).toHaveLength(0);
    expect(world.encounter).toBeUndefined();
    world.dispose();
  });
  it('enters from outside and follows with lag and a changing offset', () => {
    let seed = 73;
    const world = make(
      'sprout-follow',
      () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32,
    );
    const leaf = world.actors[0]!;
    world.pointerNear({ x: 1080, y: 400 });
    world.step(1 / 60);
    expect(leaf.body.x < 0 || leaf.body.x > 1440).toBe(true);
    advance(world, 5000);
    expect(world.eventStage).toBe('following');
    expect(Math.hypot(leaf.body.x - 1080, leaf.body.y - 400)).toBeLessThan(260);
    const from = { x: leaf.body.x, y: leaf.body.y };
    world.pointerNear({ x: 200, y: 600 });
    world.step(1 / 60);
    expect(Math.hypot(leaf.body.x - from.x, leaf.body.y - from.y)).toBeLessThan(
      20,
    );
    advance(world, 4500);
    expect(Math.hypot(leaf.body.x - 200, leaf.body.y - 600)).toBeLessThan(270);
    const positions: number[] = [];
    for (let i = 0; i < 60; i++) {
      advance(world, 100);
      positions.push(leaf.body.x);
    }
    expect(Math.max(...positions) - Math.min(...positions)).toBeGreaterThan(15);
    expect(world.phase).toBe('intro');
    expect(world.encounter).toBeUndefined();
    expect(world.particles.length).toBeLessThanOrEqual(180);
    world.dispose();
    expect(world.particles).toHaveLength(0);
    expect(world.physics.bodies).toHaveLength(0);
  });

  it('accepts dragging and resumes following after repeated interactions', () => {
    const world = make('sprout-follow');
    world.pointerNear({ x: 900, y: 350 });
    advance(world, 5000);
    const leaf = world.actors[0]!;
    for (let i = 0; i < 3; i++) {
      expect(world.grab('sprout', leaf.body)).toBe(true);
      world.move({ x: 180, y: 650 }, 0.2);
      advance(world, 500);
      expect(leaf.body.x).toBeCloseTo(180, 2);
      expect(leaf.body.y).toBeCloseTo(650, 2);
      world.release();
      world.pointerNear({ x: 900, y: 350 });
      advance(world, 4000);
      expect(Math.hypot(leaf.body.x - 900, leaf.body.y - 350)).toBeLessThan(
        240,
      );
      expect(world.phase).toBe('intro');
      expect(world.eventStage).toBe('following');
    }
    world.resize(390, 844, []);
    world.pointerNear({ x: 180, y: 450 });
    advance(world, 4000);
    expect(leaf.body.x).toBeGreaterThan(0);
    expect(leaf.body.x).toBeLessThan(390);
    world.dispose();
  });

  it('circles a still pointer continuously with changing speed and distinct expressions', () => {
    let seed = 237;
    const world = make(
      'sprout-follow',
      () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32,
    );
    const centre = { x: 850, y: 400 };
    world.pointerNear(centre);
    advance(world, 3000);
    const leaf = world.actors[0]!;
    let previous = Math.atan2(leaf.body.y - centre.y, leaf.body.x - centre.x);
    let swept = 0;
    const speeds: number[] = [];
    const faces = new Set<string>();
    for (let i = 0; i < 900; i++) {
      world.step(1 / 60);
      const angle = Math.atan2(leaf.body.y - centre.y, leaf.body.x - centre.x);
      swept += Math.atan2(
        Math.sin(angle - previous),
        Math.cos(angle - previous),
      );
      previous = angle;
      speeds.push(Math.hypot(leaf.body.vx, leaf.body.vy));
      faces.add(leaf.expression);
      const radius = Math.hypot(leaf.body.x - centre.x, leaf.body.y - centre.y);
      expect(radius).toBeGreaterThan(leaf.size * 0.6);
      expect(radius).toBeLessThan(leaf.size * 4.5);
    }
    expect(Math.abs(swept)).toBeGreaterThan(Math.PI * 6);
    expect(Math.max(...speeds) / Math.min(...speeds)).toBeGreaterThan(2);
    expect(faces.size).toBeGreaterThanOrEqual(4);
    world.pointerNear({ x: 160, y: 600 });
    advance(world, 1300);
    expect(Math.hypot(leaf.body.x - 160, leaf.body.y - 600)).toBeLessThan(220);
    world.dispose();
  });

  it('keeps the mushroom hidden until a long page stay, then anchors and watches', () => {
    const world = make('mushroom-watch');
    const mushroom = world.actors[0]!;
    world.pointerNear({ x: 1200, y: 80 });
    while (world.time < mushroomWatchDelay.minimum - 1000) world.step(0.25);
    expect(mushroom.visible).toBe(false);
    expect(world.eventStage).toBe('waiting');
    while (
      world.time <
      mushroomWatchDelay.minimum + mushroomWatchDelay.spread + 2500
    )
      world.step(0.25);
    expect(mushroom.visible).toBe(true);
    expect(world.eventStage).toBe('watching');
    const anchor = { x: mushroom.body.x, y: mushroom.body.y };
    expect(anchor.x).toBeLessThan(60);
    expect(anchor.y).toBeGreaterThan(830);
    expect(mushroom.gaze!.x).toBeGreaterThan(0);
    expect(mushroom.gaze!.y).toBeLessThan(0);
    const expressions = new Set<string>();
    for (let i = 0; i < 120; i++) {
      advance(world, 100);
      expressions.add(mushroom.expression);
    }
    expect(expressions).toContain('surprised');
    expect(expressions).toContain('idle');
    expect(mushroom.body.x).toBeCloseTo(anchor.x, 3);
    expect(mushroom.body.y).toBeCloseTo(anchor.y, 3);
    expect(world.grab('moss', mushroom.body)).toBe(true);
    expect(world.phase).toBe('roam');
    expect(mushroom.gaze).toBeUndefined();
    world.move({ x: 360, y: 170 }, 0.1);
    world.release();
    advance(world, 1000);
    expect(
      Math.hypot(mushroom.body.x - anchor.x, mushroom.body.y - anchor.y),
    ).toBeGreaterThan(60);
    world.dispose();
  });

  it('glances from a real card top, collides repeatedly and keeps fire playful without damage', () => {
    const world = make('playful-bumps');
    const [fire, stone] = world.actors;
    advance(world, 500);
    expect(world.eventStage).toBe('glancing');
    for (const a of world.actors)
      expect(a.body.y + a.body.circle).toBeCloseTo(250, 4);
    let impacts = 0;
    const onImpact = world.physics.onImpact;
    world.physics.onImpact = (...args) => {
      impacts++;
      onImpact?.(...args);
    };
    const hp = world.actors.map((a) => world.vitality.get(a.kind)!.hp);
    let spun = false;
    const faces = new Set<string>();
    for (let i = 0; i < 1200; i++) {
      world.step(1 / 60);
      expect(['happy', 'excited', 'wink']).toContain(fire!.expression);
      faces.add(stone!.expression);
      spun ||= Math.abs(fire!.body.angle) > 0.25;
    }
    expect(impacts).toBeGreaterThan(7);
    expect(spun).toBe(true);
    expect(faces).toContain('unimpressed');
    expect(world.actors.map((a) => world.vitality.get(a.kind)!.hp)).toEqual(hp);
    expect(world.phase).toBe('intro');
    expect(world.encounter).toBeUndefined();
    expect(world.grab('pebble', stone!.body)).toBe(true);
    expect(world.phase).toBe('roam');
    world.move({ x: 900, y: 200 }, 0.1);
    advance(world, 200);
    expect(stone!.body.x).toBeCloseTo(900, 2);
    world.release();
    world.dispose();
  });

  it('releases a sufficiently strong scattering hit with momentum intact', () => {
    const world = make('playful-bumps', () => 0.01);
    let impacts = 0;
    const onImpact = world.physics.onImpact;
    world.physics.onImpact = (...args) => {
      impacts++;
      onImpact?.(...args);
    };
    while (world.phase === 'intro' && world.time < 15000) world.step(1 / 60);
    expect(impacts).toBeGreaterThanOrEqual(3);
    expect(world.phase).toBe('roam');
    expect(world.eventStage).toBe('released');
    expect(
      Math.max(...world.actors.map((a) => Math.abs(a.body.vx))),
    ).toBeGreaterThan(300);
    world.dispose();
  });

  it('keeps airborne recoil ballistic and lands between repeated collisions', () => {
    const world = make('playful-bumps');
    let hits = 0;
    let landedSinceHit = false;
    let lastLanding: number | undefined;
    const pauses: number[] = [];
    const onImpact = world.physics.onImpact;
    world.physics.onImpact = (...args) => {
      if (hits) expect(landedSinceHit).toBe(true);
      hits++;
      landedSinceHit = false;
      onImpact?.(...args);
    };
    for (let i = 0; i < 1000; i++) {
      const previous = world.actors.map((a) => ({
        x: a.body.vx,
        y: a.body.vy,
      }));
      const beforeHits = hits;
      world.step(1 / 60);
      const bothLanded = world.actors.every(
        (a) =>
          Math.abs(a.body.y + a.body.circle - 250) < 2 &&
          Math.abs(a.body.vy) < 30,
      );
      if (hits && bothLanded && !landedSinceHit) {
        landedSinceHit = true;
        lastLanding = world.time;
      }
      if (
        lastLanding !== undefined &&
        world.actors.every((a) => a.body.vy < -100)
      ) {
        pauses.push(world.time - lastLanding);
        lastLanding = undefined;
      }
      if (hits && beforeHits === hits && !landedSinceHit) {
        for (const [index, a] of world.actors.entries()) {
          // Away from a landing, only the shared drag and gravity may change recoil.
          if (a.body.y + a.body.circle < 247 && previous[index]!.y > -200) {
            expect(a.body.vx * previous[index]!.x).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
    expect(hits).toBeGreaterThan(8);
    expect(pauses.length).toBeGreaterThan(6);
    expect(pauses.every((pause) => pause >= 140)).toBe(true);
    expect(world.phase).toBe('intro');
    world.dispose();
  });

  it('changes both faces on every collision and recovers after the brief reaction', () => {
    const world = make('playful-bumps');
    const [fire, stone] = world.actors;
    let hits = 0;
    let impactAt = 0;
    const original = world.physics.onImpact;
    world.physics.onImpact = (...args) => {
      hits++;
      impactAt = world.time;
      original?.(...args);
    };
    let checkedHits = 0;
    let recovered = 0;
    for (let i = 0; i < 800; i++) {
      world.step(1 / 60);
      if (!hits) continue;
      if (world.time - impactAt < 180) {
        expect(fire!.expression).toBe(['excited', 'wink'][(hits - 1) % 2]);
        expect(stone!.expression).toBe(
          ['surprised', 'excited', 'dizzy'][(hits - 1) % 3],
        );
        checkedHits = hits;
      } else {
        expect(fire!.expression).toBe('happy');
        expect(['unimpressed', 'determined', 'looking']).toContain(
          stone!.expression,
        );
        recovered++;
      }
    }
    expect(checkedHits).toBeGreaterThan(7);
    expect(recovered).toBeGreaterThan(100);
    world.dispose();
  });

  it('does not invent a card or levitate the ground pair when no ledge fits', () => {
    const world = make('playful-bumps', () => 0.5, 390, 844);
    world.resize(390, 844, [{ x: 10, y: 220, width: 55, height: 300 }]);
    advance(world, 3000);
    expect(world.eventStage).toBe('waiting-for-card');
    expect(world.actors.every((a) => !a.visible)).toBe(true);
    world.resize(390, 844, [
      { x: 10, y: 220, width: 370, height: 300, identity: {} },
    ]);
    advance(world, 500);
    expect(world.eventStage).toBe('glancing');
    for (const a of world.actors)
      expect(a.body.y + a.body.circle).toBeCloseTo(220, 3);
    advance(world, 1500);
    world.resize(390, 844, []);
    world.step(1 / 60);
    expect(world.phase).toBe('roam');
    world.dispose();
  });
});
