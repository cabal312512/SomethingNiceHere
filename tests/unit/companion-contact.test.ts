import { describe, expect, it } from 'vitest';
import {
  advanceCombatMotion,
  viewportContact,
} from '../../apps/web/src/features/companions/combat/movement';
import { traceProjectedTravel } from '../../apps/web/src/lib/projected-motion';
import { PageCardGeometry } from '../../apps/web/src/features/companions/page-companions/card-geometry';
import { CombatFighter } from '../../apps/web/src/features/companions/combat/fighter';
import { CompanionCombat } from '../../apps/web/src/features/companions/companion-combat';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import type { Combatant } from '../../apps/web/src/features/companions/combat/model';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';
const actor = (x: number, y: number): Combatant => ({
  kind: 'sprout',
  x,
  y,
  vx: 0,
  vy: 0,
  size: 50,
  team: 0,
});
const space = {
  width: 1440,
  height: 1000,
  project: (p: { x: number; y: number }) => p,
};
describe('contact and navigation regressions', () => {
  it('slides a glancing hit at exact contact while preserving its along-edge velocity', () => {
    const cards = new PageCardGeometry();
    cards.resize(1440, 1000, [
      { x: 400, y: 100, width: 300, height: 700, blocked: true },
    ]);
    const a = { ...actor(372, 400), vx: 40, vy: 200 };
    const project = (
      p: {
        x: number;
        y: number;
      },
      s: number,
    ) => cards.project(p, s);
    advanceCombatMotion(a, { x: 0, y: 0 }, 0.1, { ...space, project });
    expect(a.x + a.size / 2).toBeCloseTo(400, 1);
    expect(a.vx).toBeCloseTo(0);
    expect(a.vy).toBeCloseTo(200);
    expect(a.y).toBeCloseTo(420, 1);
  });
  it('uses solid-art extents instead of a transparent square for both routing and contact', () => {
    const cards = new PageCardGeometry(),
      contact = { left: 0.28, right: 0.3, top: 0.42, bottom: 0.3 };
    cards.setContact('calculator', contact);
    cards.resize(1440, 1000, [
      { x: 400, y: 100, width: 300, height: 700, blocked: true },
    ]);
    const point = cards.project({ x: 395, y: 400 }, 50, false, 'calculator');
    expect(point.x + contact.right * 50).toBe(400);
    const corner = cards.project({ x: 0, y: 0 }, 50, false, 'calculator');
    expect(corner.x).toBeCloseTo(14);
    expect(corner.y).toBeCloseTo(21);
  });
  it('lets page actors slide along the screen without contact friction consuming tangential speed', () => {
    const run = (x: number) => {
      const w = new PageCompanionWorld(() => 0.4, 'home');
      w.resize(1440, 1000, []);
      w.enterHome({ x, y: 400 });
      const leaf = w.actors[0]!;
      leaf.body.x = x;
      leaf.body.y = 400;
      leaf.body.sync();
      leaf.reactionUntil = Infinity;
      leaf.body.vx = -300;
      leaf.body.vy = 80;
      for (let n = 0; n < 12; n++) w.step(0.016);
      const speed = { x: leaf.body.vx, y: leaf.body.vy };
      w.dispose();
      return speed;
    };
    const edge = run(26),
      free = run(700);
    expect(edge.x).toBeGreaterThan(0);
    expect(edge.y).toBeCloseTo(free.y, 5);
  });
  it('does not introduce an invisible steering band away from the actual screen edge', () => {
    for (const x of [40, 119, 120, 121, 200])
      expect(
        viewportContact(actor(x, 400), { x: -200, y: 400 }, space),
      ).toBeUndefined();
    expect(viewportContact(actor(25, 400), { x: -200, y: 400 }, space)).toEqual(
      { x: 1, y: 0 },
    );
  });
  it('keeps the leaf at ranged distance regardless of which side of the enemy is available', () => {
    for (const enemyX of [50, 1390]) {
      const leaf = actor(enemyX === 50 ? 100 : 1340, 450),
        enemy = { ...actor(enemyX, 450), kind: 'calculator' as const, team: 1 },
        brain = new CombatFighter('sprout', 0, () => 0.4),
        combat = new CompanionCombat();
      for (let n = 0; n < 160; n++)
        brain.move(leaf, [leaf, enemy], combat, n * 16, 0.016, space);
      expect(Math.hypot(leaf.x - enemy.x, leaf.y - enemy.y)).toBeGreaterThan(
        220,
      );
    }
  });
  it('refines contact to the frame edge and preserves tangential movement during a rebound', () => {
    const cards = new PageCardGeometry();
    cards.resize(1440, 1000, [
      { x: 400, y: 100, width: 300, height: 700, blocked: true },
    ]);
    const project = (
        p: {
          x: number;
          y: number;
        },
        s: number,
      ) => cards.project(p, s),
      trace = traceProjectedTravel(
        { x: 350, y: 400 },
        { x: 390, y: 430 },
        50,
        project,
      );
    expect(trace.point.x).toBeCloseTo(375, 1);
    const a = { ...actor(372, 400), vx: 500, vy: 100 };
    advanceCombatMotion(a, { x: 0, y: 0 }, 0.04, { ...space, project });
    expect(a.vx).toBeLessThan(0);
    expect(a.vy).toBeCloseTo(100);
    expect(a.y).toBeCloseTo(404, 1);
    expect(a.x).toBeLessThan(375);
    const body = Physics.Body.circle(380, 400, 20);
    body.vx = 400;
    body.vy = 120;
    expect(cards.rebound(body, 50)).toBe(true);
    expect(body.vx).toBeLessThan(0);
    expect(body.vy).toBe(120);
  });
  it('commits to a reachable pocket route instead of reversing it every 650ms', () => {
    const cards = new PageCardGeometry();
    cards.resize(1000, 800, [
      { x: 300, y: 0, width: 200, height: 800, blocked: true },
    ]);
    const identity = {},
      from = { x: 140, y: 400 },
      goal = { x: 800, y: 400 },
      next = cards.navigate(identity, from, goal, 50, 0),
      halfway = {
        x: from.x + (next.x - from.x) * 0.65,
        y: from.y + (next.y - from.y) * 0.65,
      };
    expect(cards.navigate(identity, halfway, goal, 50, 900)).toEqual(next);
  });
  it('ends an ambient battle on interaction and never resumes the same encounter', () => {
    const w = new PageCompanionWorld(() => 0.1, 'home');
    w.resize(1440, 1000, []);
    w.enterHome({ x: 400, y: 400 });
    w.spawnCalculator();
    for (let n = 0; n < 100; n++) w.step(0.016);
    expect(w.encounter!.battling).toBe(true);
    const leaf = w.actors.find((a) => a.kind === 'sprout')!;
    w.grab('sprout', leaf.body);
    expect(w.encounter!.battling).toBe(false);
    expect(w.encounter!.activeSkills).toEqual([]);
    expect(
      w.actors
        .filter((a) => a.visible)
        .every((a) => a.expression === 'surprised'),
    ).toBe(true);
    w.release();
    for (let n = 0; n < 1000; n++) w.step(0.016);
    expect(w.encounter!.battling).toBe(false);
    expect(w.encounter!.combat.attacks).toHaveLength(0);
    expect(w.actors.find((a) => a.kind === 'calculator')!.expression).toBe(
      'unimpressed',
    );
    w.dispose();
  });
});
