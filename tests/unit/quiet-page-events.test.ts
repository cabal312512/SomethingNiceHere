import { describe, it, expect } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import type { PageEventId } from '../../apps/web/src/features/companions/page-companions/event-selection';
const make = (event: PageEventId) => {
  const w = new PageCompanionWorld(() => 0.5, 'shared', event);
  w.resize(1200, 900, [
    { x: 100, y: 300, width: 420, height: 400 },
    { x: 650, y: 240, width: 450, height: 500 },
  ]);
  return w;
};
const advance = (w: PageCompanionWorld, ms: number) => {
  for (let t = 0; t < ms; t += 16) w.step(0.016);
};
describe('quiet shared page events', () => {
  for (const elapsed of [2000, 7600, 8120, 10000]) {
    it(`preserves only an already arrived plum when the arrival is interrupted at ${elapsed}ms`, () => {
      const w = make('bring-a-friend');
      advance(w, elapsed);
      const fire = w.actors.find((a) => a.kind === 'ember')!;
      w.grab('ember', { x: fire.body.x, y: fire.body.y });
      w.release(true);
      expect(w.actors.find((a) => a.kind === 'plum')!.visible).toBe(
        elapsed >= 10000,
      );
      advance(w, 20000);
      expect(w.actors.find((a) => a.kind === 'plum')!.visible).toBe(
        elapsed >= 10000,
      );
      w.dispose();
    });
  }
  for (const kind of ['ember', 'plum'] as const) {
    for (const heldFor of [64, 1100]) {
      it(`keeps dragged ${kind} at its released position after a ${heldFor}ms hold`, () => {
        const w = make('quiet-pair');
        advance(w, 1000);
        const actor = w.actors.find((a) => a.kind === kind)!;
        const originalX = actor.body.x;
        const drop = { x: originalX < 600 ? 1050 : 150, y: 100 };
        w.grab(kind, { x: actor.body.x, y: actor.body.y });
        w.move(drop, 0.016);
        advance(w, heldFor);
        expect(actor.body.x).toBeCloseTo(drop.x);
        w.release(true);
        w.step(0.016);
        expect(Math.abs(actor.body.x - drop.x)).toBeLessThan(4);
        expect(Math.abs(actor.body.x - originalX)).toBeGreaterThan(200);
        if (heldFor < 850) {
          expect(w.eventStage).toBe('surprised');
          expect(w.actors.every((a) => a.expression === 'surprised')).toBe(
            true,
          );
        }
        advance(w, 1000);
        expect(w.phase).toBe('roam');
        expect(w.eventStage).toBe('released');
        w.dispose();
      });
    }
  }
  for (const event of [
    'lantern-walk',
    'quiet-pair',
    'bring-a-friend',
  ] as const) {
    it(`restores independent hops and expressions after interrupting ${event}, even with scene barriers`, () => {
      const w = make(event);
      w.resize(1200, 900, [
        { x: 100, y: 300, width: 800, height: 400 },
        { x: 1000, y: 400, width: 150, height: 200, blocked: true },
      ]);
      advance(w, event === 'lantern-walk' ? 6000 : 1000);
      const visitor = w.actors.find(
        (a) => a.kind === (event === 'lantern-walk' ? 'lantern' : 'ember'),
      )!;
      w.grab(visitor.kind, visitor.body);
      advance(w, 1600);
      w.release(true);
      const walkers = w.actors.filter(
        (a) =>
          a.visible && ['lantern', 'moss', 'ember', 'plum'].includes(a.kind),
      );
      for (const [i, a] of walkers.entries()) {
        Object.assign(a.body, {
          x: 250 + i * 400,
          y: 900 - 6 - a.body.circle,
          vx: 0,
          vy: 0,
        });
        a.body.sync();
        a.reactionUntil = 0;
      }
      const observations = walkers.map(() => ({
        hops: 0,
        wasUp: false,
        faces: new Set<string>(),
      }));
      for (let t = 0; t < 20000; t += 16) {
        w.step(0.016);
        for (const [i, a] of walkers.entries()) {
          const sample = observations[i]!,
            up = a.body.vy < -30;
          if (up && !sample.wasUp) sample.hops++;
          sample.wasUp = up;
          sample.faces.add(a.expression);
        }
      }
      for (const sample of observations) {
        expect(sample.hops).toBeGreaterThan(1);
        expect(sample.faces.size).toBeGreaterThan(1);
      }
      w.dispose();
    });
  }
  it('does not steer the plum toward a held fire companion after the quiet event ends', () => {
    const follow = (x: number) => {
      const w = make('quiet-pair');
      advance(w, 1000);
      const fire = w.actors.find((a) => a.kind === 'ember')!;
      w.grab('ember', fire.body);
      w.move({ x, y: 100 }, 0.016);
      advance(w, 1800);
      const plum = w.actors.find((a) => a.kind === 'plum')!;
      Object.assign(plum.body, {
        x: 600,
        y: 900 - 6 - plum.body.circle,
        vx: 0,
        vy: 0,
      });
      plum.body.sync();
      advance(w, 14000);
      const finalX = plum.body.x;
      w.dispose();
      return finalX;
    };
    expect(follow(80)).toBeCloseTo(follow(1120));
  });
  it('gives the mushroom short low hops with grounded pauses', () => {
    const w = make('lantern-walk');
    advance(w, 5000);
    const moss = w.actors.find((a) => a.kind === 'moss')!,
      rest = Math.min(900 - 6 - moss.body.circle, 900 - moss.size * 0.58);
    let grounded = 0,
      airborne = 0,
      longest = 0,
      current = 0;
    for (let t = 0; t < 8000; t += 16) {
      w.step(0.016);
      const lift = rest - moss.body.y;
      expect(lift).toBeLessThanOrEqual(moss.size * 0.25);
      if (lift > 0.1) {
        airborne++;
        current += 16;
        longest = Math.max(longest, current);
      } else {
        grounded++;
        current = 0;
      }
    }
    expect(grounded).toBeGreaterThan(airborne * 2);
    expect(longest).toBeLessThanOrEqual(176);
    w.dispose();
  });
  it('reseats a quiet pair when late cards finish laying out', () => {
    const w = new PageCompanionWorld(() => 0.5, 'shared', 'quiet-pair');
    w.resize(1200, 900, []);
    w.step(0.016);
    w.resize(1200, 900, [{ x: 100, y: 300, width: 800, height: 500 }]);
    w.step(0.016);
    for (const a of w.actors) {
      expect(a.body.y + a.body.circle + 1).toBeCloseTo(300);
      expect(a.body.x).toBeGreaterThan(100);
      expect(a.body.x).toBeLessThan(900);
    }
    w.dispose();
  });
  it('lets the lantern wait twice, then leaves before the slower mushroom without returning', () => {
    const w = make('lantern-walk'),
      [lamp, moss] = w.actors;
    advance(w, 2000);
    expect(w.actors.every((a) => !a.visible)).toBe(true);
    advance(w, 2800);
    expect(w.eventStage).toBe('first-wait');
    expect(lamp!.visible).toBe(true);
    advance(w, 6100);
    expect(w.eventStage).toBe('second-wait');
    expect(moss!.body.x).toBeLessThan(lamp!.body.x);
    advance(w, 4700);
    expect(lamp!.visible).toBe(false);
    expect(moss!.visible).toBe(true);
    advance(w, 3000);
    expect(w.phase).toBe('roam');
    expect(w.actors.every((a) => !a.visible)).toBe(true);
    w.dispose();
  });
  it('releases both surprised visitors when interrupted, keeping an already departed lantern absent', () => {
    const w = make('lantern-walk');
    advance(w, 15700);
    const moss = w.actors.find((a) => a.kind === 'moss')!;
    w.grab('moss', moss.body);
    w.step(0.016);
    expect(moss.expression).toBe('surprised');
    advance(w, 1000);
    expect(w.phase).toBe('roam');
    expect(w.actors.find((a) => a.kind === 'lantern')!.visible).toBe(false);
    w.release(true);
    advance(w, 1200);
    expect(moss.visible).toBe(true);
    w.dispose();
  });
  it('keeps the couple at one random continuous ledge until both react to interaction', () => {
    const w = make('quiet-pair');
    w.step(0.016);
    const [fire, plum] = w.actors,
      first = { x: fire!.body.x, y: fire!.body.y };
    expect(Math.abs(plum!.body.x - fire!.body.x)).toBeLessThan(
      fire!.size * 1.4,
    );
    advance(w, 7000);
    expect(fire!.body.x).toBeCloseTo(first.x);
    expect(fire!.body.y).toBeCloseTo(first.y);
    w.grab('ember', fire!.body);
    w.step(0.016);
    expect(plum!.expression).toBe('surprised');
    advance(w, 1000);
    expect(w.phase).toBe('roam');
    w.release(true);
    w.dispose();
  });
});
