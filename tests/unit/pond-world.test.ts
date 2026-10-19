import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CoreWorld,
  type CoreSnapshot,
} from '../../apps/web/src/features/plaza/world/core-world';
import { pondLayout } from '../../apps/web/src/features/plaza/world/pond-layout';
import { ShallowWater } from '../../apps/web/src/features/game/core/shallow-water';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';

describe('water surface contacts', () => {
  it('creates a large splash for a descending impact, without repeating it underwater', () => {
    const water = new ShallowWater({
      left: 100,
      right: 700,
      surface: 300,
      bottom: 400,
    });
    const body = Physics.Body.circle(350, 300, 25);
    body.vy = 550;
    water.step(body, 25, 1 / 60, 1000, 750);
    expect(water.impacts).toHaveLength(1);
    expect(water.impacts[0]!.power).toBeGreaterThan(1);
    body.vy = 550;
    water.step(body, 25, 1 / 60, 1600, 750);
    expect(water.impacts).toHaveLength(1);
    water.clear();
    expect(water.impacts).toHaveLength(0);
  });
  it('does not paint contacts or emit a splash beside the pool or above its surface', () => {
    const water = new ShallowWater({
      left: 100,
      right: 700,
      surface: 300,
      bottom: 400,
    });
    const body = Physics.Body.circle(800, 300, 25);
    expect(water.touchesSurface(body, 25, 1000)).toBe(false);
    water.ripple(body.x, 1000);
    expect(water.ripples).toHaveLength(0);
    body.x = 350;
    body.y = 200;
    expect(water.touchesSurface(body, 25, 1000)).toBe(false);
  });
});

describe('pond rescue and physical interruption', () => {
  let world: CoreWorld,
    clock = 0,
    next: FrameRequestCallback | undefined;
  const host = {
    clientWidth: 1000,
    clientHeight: 600,
    style: { setProperty() {} },
    classList: { toggle() {} },
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: 1000,
      height: 600,
    }),
  } as unknown as HTMLElement;
  const make = (snapshot?: CoreSnapshot) =>
    new CoreWorld(
      host,
      { getContext: () => null } as unknown as HTMLCanvasElement,
      () => {},
      'zh',
      false,
      snapshot,
      'pond',
      () => 0.55,
    );
  const advance = (ms: number) => {
    for (let i = 0; i < ms; i += 16) {
      clock += 16;
      const cb = next;
      next = undefined;
      cb?.(clock);
    }
  };
  const item = (id: string) => world.capture().items.find((i) => i.id === id)!;
  beforeEach(() => {
    clock = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      next = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      next = undefined;
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal('document', { hidden: false });
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    world = make();
  });
  afterEach(() => {
    world?.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('floats both swimmers and keeps the sleeper asleep before the cry', () => {
    advance(8500);
    const p = pondLayout(600);
    for (const id of ['actor-cloud', 'actor-moss'])
      expect(Math.abs(item(id).y - p.water)).toBeLessThan(75);
    expect(item('actor-sprout').expression).toBe('sleepy');
    expect(world.capture().pond?.phase).toBe('attack');
  });
  it('denies homepage departure through the shared preference, even after the scene ends', () => {
    advance(35000);
    let blocked = true;
    vi.stubGlobal('localStorage', { getItem: () => (blocked ? 'true' : null) });
    expect(world.canTravelSprout).toBe(false);
    expect(world.leaveSprout()).toBeUndefined();
    expect(world.sproutOutside).toBe(false);
    blocked = false;
    expect(world.canTravelSprout).toBe(true);
  });
  it('completes the cry, three shared seekers, crash and passive hover', () => {
    advance(12000);
    expect(world.capture().pond?.hits).toBeGreaterThan(0);
    expect(item('actor-sprout').expression).not.toBe('sleepy');
    for (let n = 0; n < 120 && world.capture().activity !== 'done'; n++)
      advance(200);
    const s = world.capture();
    expect(s.activity).toBe('done');
    expect(s.pond?.returns).toBe(3);
    expect(s.pond?.received).toBe(3);
    expect(item('actor-calculator').flying).toBe(false);
    expect(item('actor-calculator').expression).toBe('crying');
    advance(5000);
    expect(item('actor-calculator').flying).toBe(false);
    advance(800);
    expect(item('actor-calculator').flying).toBe(true);
    expect(item('actor-calculator').expression).toBe('unimpressed');
    expect(s.items.every((i) => Number.isFinite(i.x + i.y + i.vx + i.vy))).toBe(
      true,
    );
  });
  it('grabbing the attacker before shooting cancels all pulses and never wakes the leaf', () => {
    advance(1800);
    const c = item('actor-calculator');
    world.down(c.id, c.x, c.y);
    expect(item('actor-calculator').bubble).toBeUndefined();
    advance(500);
    world.up(true);
    advance(10000);
    expect(world.capture().pond?.phase).toBe('cancelled');
    expect(world.capture().pond?.hits).toBe(0);
    expect(world.capture().pond?.returns).toBe(0);
    expect(item('actor-sprout').expression).toBe('sleepy');
    expect(item('actor-calculator').expression).toBe('unimpressed');
    expect(item('actor-calculator').bubble).toBeUndefined();
  });
  it('a physical object intercepts every pulse without waking the sleeper', () => {
    advance(8200);
    const tree = world.items.get('pond-tree-0')!;
    world.down(tree.id, tree.body.x, tree.body.y);
    world.move(680, 390);
    advance(7000);
    expect(world.capture().pond?.hits).toBe(0);
    expect(world.capture().pond?.phase).toBe('cancelled');
    expect(item('actor-sprout').expression).toBe('sleepy');
  });
  it('restores an in-flight performance without replaying the opening or duplicating actors', () => {
    advance(15000);
    const saved = world.capture();
    world.dispose();
    world = make(saved);
    advance(18000);
    expect(world.capture().activity).toBe('done');
    expect(world.capture().pond?.returns).toBe(3);
    expect(
      world.capture().items.filter((i) => i.actor === 'calculator'),
    ).toHaveLength(1);
  });
});
