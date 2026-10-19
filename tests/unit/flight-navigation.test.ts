import { describe, it, expect } from 'vitest';
import { PageCardGeometry } from '../../apps/web/src/features/companions/page-companions/card-geometry';
import { sweepCombatTravel } from '../../apps/web/src/features/companions/combat/travel';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { outsideScenes } from '../../apps/web/src/features/companions/page-companions/obstacles';
import { WorkshopCompanionRoster } from '../../apps/web/src/features/game/workshop-companion-roster';

describe('flight around isolated scene frames', () => {
  it('routes to the far side of a frame instead of stopping at its first edge', () => {
    const cards = new PageCardGeometry(),
      frame = { x: 400, y: 160, width: 220, height: 380, blocked: true };
    cards.resize(1100, 760, [frame]);
    const identity = {},
      body = { x: 180, y: 350 },
      goal = { x: 900, y: 350 },
      size = 50;
    let distance = 0;
    for (let n = 0; n < 1200; n++) {
      const point = cards.navigate(identity, body, goal, size, n * 16);
      const length = Math.hypot(point.x - body.x, point.y - body.y) || 1,
        step = Math.min(length, 220 * 0.016);
      const next = sweepCombatTravel(
        body,
        {
          x: body.x + ((point.x - body.x) / length) * step,
          y: body.y + ((point.y - body.y) / length) * step,
        },
        size,
        (p, s) => cards.project(p, s),
      );
      distance += Math.hypot(next.x - body.x, next.y - body.y);
      Object.assign(body, next);
      const safe = cards.project(body, size);
      expect(body.x).toBeCloseTo(safe.x);
      expect(body.y).toBeCloseTo(safe.y);
    }
    expect(Math.hypot(body.x - goal.x, body.y - goal.y)).toBeLessThan(5);
    expect(distance).toBeGreaterThan(800);
  });
  it('keeps moving in a reachable pocket and invalidates routes after layout changes', () => {
    const cards = new PageCardGeometry(),
      frame = { x: 380, y: 0, width: 220, height: 760, blocked: true };
    cards.resize(1100, 760, [frame]);
    const identity = {},
      body = { x: 180, y: 350 },
      goal = { x: 900, y: 350 };
    const waypoint = cards.navigate(identity, body, goal, 50, 0);
    expect(waypoint.x).toBeLessThan(frame.x);
    expect(
      Math.hypot(waypoint.x - body.x, waypoint.y - body.y),
    ).toBeGreaterThan(100);
    cards.resize(1100, 760, []);
    expect(cards.navigate(identity, body, goal, 50, 16)).toEqual(goal);
  });
  it('retains the authored gacha pass-through exception without opening other scene frames', () => {
    const cards = new PageCardGeometry(),
      gacha = {
        x: 400,
        y: 160,
        width: 220,
        height: 380,
        blocked: true,
        scene: 'gacha' as const,
      };
    cards.resize(1100, 760, [gacha]);
    const body = { x: 180, y: 350 },
      goal = { x: 900, y: 350 };
    expect(cards.navigate({}, body, goal, 50, 0, true)).toEqual(goal);
    expect(cards.navigate({}, body, goal, 50, 0, false)).not.toEqual(goal);
  });
  it('holds an untouched idle calculator at its arrival height across both physics substeps', () => {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      const w = new PageCompanionWorld(false, () => 0.4, 'home');
      w.resize(1200, 800, []);
      w.spawnCalculator();
      const calc = w.actors.find((a) => a.kind === 'calculator')!,
        start = { x: calc.body.x, y: calc.body.y };
      for (let n = 0; n < 10 / dt; n++) w.step(dt);
      expect(Math.abs(calc.body.x - start.x)).toBeLessThan(0.1);
      expect(Math.abs(calc.body.y - start.y)).toBeLessThan(0.1);
      expect(w.encounter!.battling).toBe(false);
      w.dispose();
    }
  });
  it('keeps a fighting calculator mobile and lets ordinary leaf flight escape a frame edge', () => {
    let seed = 193;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const w = new PageCompanionWorld(false, random, 'workshop'),
      roster = new WorkshopCompanionRoster();
    const frame = { x: 300, y: 180, width: 420, height: 430, blocked: true };
    w.resize(1200, 800, [frame]);
    roster.setScene('clay');
    w.configureWorkshop(roster);
    w.spawnCalculator();
    const calc = w.actors.find((a) => a.kind === 'calculator')!,
      xs: number[] = [],
      ys: number[] = [];
    for (let n = 0; n < 500; n++) {
      w.step(0.016);
      if (w.encounter!.battling) {
        xs.push(calc.body.x);
        ys.push(calc.body.y);
      }
      for (const a of w.actors.filter((a) => a.visible)) {
        const safe = outsideScenes(a.body, a.size * 0.5, [frame], 1200, 800);
        expect(a.body.x).toBeCloseTo(safe.x);
        expect(a.body.y).toBeCloseTo(safe.y);
      }
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(120);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(80);
    w.dispose();
    const home = new PageCompanionWorld(false, () => 0.6, 'home');
    home.resize(1200, 800, [frame]);
    home.enterHome({ x: 40, y: 40 });
    const leaf = home.actors.find((a) => a.kind === 'sprout')!;
    Object.assign(leaf.body, { x: 250, y: 350, vx: 0, vy: 0 });
    leaf.body.sync();
    leaf.reactionUntil = 0;
    leaf.appearAt = 0;
    leaf.plan = {
      mode: 'tour',
      until: 1e6,
      next: 1e6,
      x: 1000,
      y: 350,
      phase: 0,
    };
    for (let n = 0; n < 1100; n++) home.step(0.016);
    expect(leaf.body.x).toBeGreaterThan(frame.x + frame.width + leaf.size);
    home.dispose();
  });
});
