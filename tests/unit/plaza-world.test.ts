import {
  companionAttributes,
  objectHealth,
} from '../../packages/contracts/src/entity-attributes';
import { habitatV2Health } from '../../packages/contracts/src/companions';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  CoreWorld,
  type CoreSnapshot,
} from '../../apps/web/src/features/plaza/world/core-world';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
} from '../../apps/web/src/features/companions/cloud-behavior';
import type { CoreScene } from '../../apps/web/src/features/plaza/world/scenes';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';
import {
  rainEnd,
  raftWaterline,
} from '../../apps/web/src/features/plaza/world/raft-weather';
describe('homepage physical scenes', () => {
  let clock = 0,
    next: FrameRequestCallback | undefined,
    world: CoreWorld;
  let hidden = false;
  const host = {
    clientWidth: 800,
    clientHeight: 480,
    style: { setProperty() {} },
    classList: { toggle() {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 480 }),
  } as unknown as HTMLElement;
  const make = (scene: CoreScene, snapshot?: CoreSnapshot) =>
    new CoreWorld(
      host,
      { getContext: () => null } as unknown as HTMLCanvasElement,
      () => {},
      'zh',
      snapshot,
      scene,
      () => 0.55,
    );
  const advance = (ms: number) => {
    for (let t = 0; t < ms; t += 16) {
      clock += 16;
      const cb = next;
      next = undefined;
      cb?.(clock);
    }
  };
  const item = (id: string) => world.capture().items.find((i) => i.id === id)!;
  const placeLeftOnRoof = () => {
    const left = item('actor-pebble'),
      castle = item('castle'),
      y = castle.y - castle.h * 0.43 - left.h * 0.38 - 1;
    world.down(left.id, left.x, left.y);
    clock += 2000;
    world.move(left.x, y - 20);
    clock += 2000;
    world.move(castle.x - castle.w * 0.1, y);
    clock += 200;
    world.up();
  };
  beforeEach(() => {
    clock = 0;
    hidden = false;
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
    vi.stubGlobal('document', {
      get hidden() {
        return hidden;
      },
    });
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    world?.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('migrates old in-memory scene health once without retaining the old 100000 HP or rescaling current snapshots', () => {
    world = make('meadow');
    const old = world.capture();
    delete old.vitalityVersion;
    for (const saved of old.items) {
      delete saved.maxHp;
      saved.hp = saved.actor
        ? habitatV2Health[saved.actor] / (saved.actor === 'sprout' ? 1 : 2)
        : saved.hp / 8;
    }
    world.dispose();
    world = make('meadow', old);
    const current = world.capture();
    expect(current.items.find((i) => i.actor === 'sprout')!.hp).toBe(
      companionAttributes.sprout.hp,
    );
    expect(current.items.find((i) => i.actor === 'cloud')!.hp).toBe(
      companionAttributes.cloud.hp / 2,
    );
    expect(current.items.find((i) => i.id === 'house')!.hp).toBe(2320);
    world.dispose();
    world = make('meadow', current);
    expect(world.capture().items.map((i) => [i.id, i.hp, i.maxHp])).toEqual(
      current.items.map((i) => [i.id, i.hp, i.maxHp]),
    );
  });
  it('preserves the meadow cloud authored size without stacking the global species scale', () => {
    world = make('meadow');
    const cloud = item('actor-cloud'),
      leaf = item('actor-sprout');
    expect(cloud.h / leaf.h).toBeCloseTo(156 / 113);
    expect(cloud.w / cloud.h).toBeCloseTo(210 / 156);
  });
  it('pond: transfers the existing calculator out of core physics and never revives a dead guest on recall', () => {
    world = make('pond');
    advance(35000);
    const calculator = world.items.get('actor-calculator')!;
    const departure = world.leaveCalculator()!;
    expect(departure.life.hp).toBe(calculator.hp);
    expect(calculator.away).toBe(true);
    expect(world.world.bodies).not.toContain(calculator.body);
    expect(world.leaveCalculator()).toBeUndefined();
    departure.life.hp -= 100;
    expect(calculator.hp).toBe(departure.life.hp);
    world.recallCalculator();
    expect(calculator.away).toBe(false);
    expect(
      world.world.bodies.filter((b) => b === calculator.body),
    ).toHaveLength(1);
    const second = world.leaveCalculator()!;
    second.life.hp = 0;
    world.recallCalculator();
    expect(world.world.bodies).not.toContain(calculator.body);
  });
  it('sky: five balloons keep the glass suspended until the one-round laser destroys it', () => {
    world = make('sky');
    const initial = item('sky-screen');
    advance(15000);
    expect(world.activity).toBe('playing');
    expect(Math.abs(item('sky-screen').y - initial.y)).toBeLessThan(35);
    expect(Math.abs(item('sky-screen').angle)).toBeLessThan(0.2);
    expect(
      world.capture().cues.filter((n) => n >= 100 && n < 108).length,
    ).toBeGreaterThan(3);
    advance(20000);
    expect(world.activity).toBe('done');
    expect(world.items.has('sky-screen')).toBe(false);
    expect(world.items.has('actor-comet')).toBe(false);
    expect(
      world.capture().items.some((i) => i.fragment?.source === 'sky-screen'),
    ).toBe(true);
    expect(world.capture().cues).toContain(128);
  });
  it('raft: seabed pieces and fish are interactive, damageable world bodies, and destroyed pieces do not respawn', () => {
    world = make('raft');
    for (const kind of [
      'sea-fish',
      'sea-kelp',
      'sea-coral',
      'sea-rock',
      'sea-shell',
      'sea-star',
    ]) {
      const resident = [...world.items.values()].find((i) => i.prop === kind)!;
      expect(resident).toBeDefined();
      expect(world['world'].bodies.includes(resident.body)).toBe(true);
      expect(resident.maxHp).toBeGreaterThan(0);
      world.down(resident.id, resident.body.x, resident.body.y);
      world.move(500, 300);
      world.up(true);
      expect(resident.fixed).toBe(false);
      expect(resident.body.static).toBe(false);
      world['fracture'](resident);
      expect(world.items.has(resident.id)).toBe(false);
    }
    advance(2000);
    expect(world.items.has('sea-fish-0')).toBe(false);
  });
  it('raft: a real crowd keeps pressing inward, sheltered water still moves, and rounded hull shoulders are continuous', () => {
    world = make('raft');
    advance(18000);
    const crowd = ['tide', 'ember', 'moss', 'sprout'].map((k) =>
      world.items.get(`actor-${k}`)!,
    );
    expect(
      crowd.every((i) => !i.scripted && world['world'].bodies.includes(i.body)),
    ).toBe(true);
    expect(
      Math.max(...crowd.map((i) => i.body.x)) -
        Math.min(...crowd.map((i) => i.body.x)),
    ).toBeLessThan(220);
    const before = crowd.map((i) => i.body.x);
    advance(500);
    expect(crowd.some((i, n) => Math.abs(i.body.x - before[n]!) > 1)).toBe(
      true,
    );
    const raft = world.items.get('sea-raft')!,
      water = world['raft']!.weather.water;
    let largest = 0;
    for (
      let x = raft.body.x - raft.w * 0.6;
      x < raft.body.x + raft.w * 0.6;
      x += 1
    )
      largest = Math.max(
        largest,
        Math.abs(
          raftWaterline(water, x + 1, world.time, raft) -
            raftWaterline(water, x, world.time, raft),
        ),
      );
    expect(largest).toBeLessThan(4);
    advance(14000);
    expect(water.waveStrength).toBeGreaterThan(1);
    advance(21000);
    expect(world['raft']!.weather.rain).toBe(0);
    expect(water.waveStrength).toBeLessThan(0.3);
  });
  it('raft: goes from play through storm and shelter to a complete rainy rest and a second sunny ending', () => {
    world = make('raft');
    expect(
      [...world.items.values()].filter((i) => i.prop === 'cloud'),
    ).toHaveLength(0);
    advance(6500);
    expect(item('actor-ember').expression).toBe('surprised');
    expect(world['raft']!.weather.rain).toBe(0);
    advance(6500);
    expect(item('sun').away).toBe(true);
    expect(world['raft']!.weather.rain).toBe(1);
    expect(world['raft']!.weather.storm).toBe(1);
    expect(world.capture().raft!.sailBroken).toBe(true);
    expect(world['activity']).toBe('playing');
    advance(18000);
    expect(world['activity']).toBe('done');
    expect(
      [...world.items.values()].filter((i) => i.prop === 'cloud'),
    ).toHaveLength(5);
    expect(world['raft']!.weather.storm).toBe(0);
    expect(world['raft']!.weather.rain).toBe(1);
    expect(world.items.get('actor-sprout')!.scripted).toBe(false);
    expect(world.items.has('sea-sail')).toBe(true);
    expect(world.items.get('sea-sail')!.detached).toBe(true);
    expect(world.items.get('sea-sail')!.scripted).toBe(false);
    advance(37000);
    expect(world['raft']!.weather.rain).toBe(0);
    expect(world['raft']!.weather.darkness).toBe(0);
    expect(world.capture().raft!.cleared).toBe(true);
    expect(item('sun').away).toBe(false);
    expect(item('sun').scripted).toBe(false);
    expect(
      [...world.items.values()]
        .filter((i) => i.prop === 'cloud')
        .every((i) => i.homeY < world.height * 0.3),
    ).toBe(true);
  });
  it('raft: every living companion shares the surprised reaction while the rescue clouds arrive', () => {
    world = make('raft');
    advance(18000);
    for (let n = 0; n < 5; n++) {
      const cast = world.capture().items.filter((i) => i.actor && !i.away);
      expect(cast).toHaveLength(5);
      expect(cast.every((i) => i.expression === 'surprised')).toBe(true);
      advance(1000);
    }
    advance(5000);
    expect(item('actor-ember').expression).not.toBe('surprised');
  });
  it('raft: destroying every initial entity cannot cancel weather, rescue timing or the second ending, and dead actors never return', () => {
    world = make('raft');
    for (const resident of [...world.items.values()])
      world['fracture'](resident);
    advance(1000);
    expect(world['raft']!.weather.darkness).toBe(0);
    expect(world['raft']!.weather.rain).toBe(0);
    advance(12000);
    expect(world['raft']!.weather.storm).toBe(1);
    expect(world['activity']).toBe('playing');
    advance(18000);
    for (const resident of [...world.items.values()])
      world['fracture'](resident);
    advance(37000);
    expect(world['activity']).toBe('done');
    expect(world['raft']!.weather.rain).toBe(0);
    expect(world['raft']!.weather.darkness).toBe(0);
    expect(world.capture().raft!.cleared).toBe(true);
    expect(world.items.has('sun')).toBe(false);
    expect(world.items.has('actor-ember')).toBe(false);
    expect(world.items.has('actor-cloud')).toBe(false);
  });
  it('raft: holding the hull suppresses storm rocking and hull spray without stopping the story; grabbing the rescuer does not block clouds', () => {
    world = make('raft');
    advance(13000);
    const raft = world.items.get('sea-raft')!;
    world.down(raft.id, raft.body.x, raft.body.y);
    world.move(500, 170);
    world['raft']!.weather.water.ripples.length = 0;
    world['particles'] = [];
    advance(1000);
    expect(raft.body.y).toBeCloseTo(170, 0);
    expect(
      world['raft']!.weather.water.ripples.every(
        (r) => Math.abs(Math.abs(r.x - raft.body.x) - raft.w * 0.43) > 15,
      ),
    ).toBe(true);
    advance(3600);
    const cloud = world.items.get('actor-cloud')!;
    world.up(true);
    world.down(cloud.id, cloud.body.x, cloud.body.y);
    advance(14000);
    expect(world['activity']).toBe('done');
    expect(world['raft']!.weather.storm).toBe(0);
    expect(
      [...world.items.values()].filter((i) => i.prop === 'cloud'),
    ).toHaveLength(5);
    expect(cloud.scripted).toBe(false);
    world.up(true);
  });
  it('raft: actual cloud position clips slanted rain and a disturbed cloud is released rather than snapping back', () => {
    world = make('raft');
    advance(25000);
    const cloud = world.items.get('sea-cover-0')!;
    const ray = cloud.body.x - 0.34 * cloud.body.y;
    expect(rainEnd(ray, world.height, [cloud])).toBeLessThan(cloud.body.y);
    world.down(cloud.id, cloud.body.x, cloud.body.y);
    world.move(100, 100);
    expect(rainEnd(ray, world.height, [cloud])).toBe(world.height);
    world.up(true);
    expect(cloud.scripted).toBe(false);
    expect(cloud.homeX).not.toBe(500);
  });
  it('raft: restores a storm snapshot without duplicate cast or restarting its weather clock', () => {
    world = make('raft');
    advance(19000);
    const saved = world.capture();
    world.dispose();
    world = make('raft', saved);
    advance(15000);
    expect(world['activity']).toBe('done');
    expect(
      [...world.items.values()].filter((i) => i.actor === 'cloud'),
    ).toHaveLength(1);
    expect(
      [...world.items.values()].filter((i) => i.prop === 'cloud'),
    ).toHaveLength(5);
    expect(world['raft']!.weather.rain).toBe(1);
    expect(world.capture().raft!.sailBroken).toBe(true);
  });
  it('cloud room: completes the suspended bottle, sequential lights and celebration', () => {
    world = make('cloud-room');
    expect(
      [...world.items.values()].filter((i) => i.prop === 'cloud'),
    ).toHaveLength(14);
    const room = world['cloudRoom']!;
    expect(room.lightAge).toBe(-1);
    expect(
      room.cords.lines.filter((l) => l.cloud === 'dream-cloud-center'),
    ).toHaveLength(5);
    advance(17500);
    expect(world.activity).toBe('playing');
    expect(item('dream-elixir').tone).toBe(0);
    advance(2000);
    expect(world.capture().cloudRoom!.attached).toBe(true);
    expect(world.capture().cloudRoom!.litAt).toBeGreaterThan(0);
    expect(room.lightAge).toBeGreaterThanOrEqual(0);
    expect(item('dream-elixir').tone).toBe(1);
    expect(
      [...world.items.values()].filter(
        (i) => i.prop === 'dream-jar' && i.tone > 0,
      ),
    ).toHaveLength(0);
    advance(1300);
    const lit = [...world.items.values()].filter(
      (i) => i.prop === 'dream-jar' && i.tone > 0,
    ).length;
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(14);
    advance(14000);
    expect(world.activity).toBe('done');
    expect(
      [...world.items.values()]
        .filter((i) => i.prop === 'dream-jar')
        .every((i) => i.tone === 1),
    ).toBe(true);
    expect(world.items.has('dream-empty-hook')).toBe(false);
    expect(world.canTravelSprout).toBe(false);
  });
  it('cloud room: early star interaction does not interrupt, pudding interaction does, manual connection still works without reviving a dead guest', () => {
    world = make('cloud-room');
    advance(3500);
    const star = item('actor-comet');
    world.down(star.id, star.x, star.y);
    world.up(true);
    expect(world.activity).toBe('playing');
    const pudding = item('actor-pudding');
    world.down(pudding.id, pudding.x, pudding.y);
    world.up(true);
    expect(world.activity).toBe('interrupted');
    const liveStar = world.items.get(star.id)!;
    world['fracture'](liveStar);
    const bottle = world.items.get('dream-elixir')!,
      hook = world.items.get('dream-empty-hook')!;
    bottle.body.x = hook.body.x;
    bottle.body.y = hook.body.y + bottle.h * 0.43;
    bottle.body.angle = 0;
    bottle.body.sync();
    advance(32);
    expect(world.capture().cloudRoom!.attached).toBe(true);
    advance(14000);
    expect(world.activity).toBe('done');
    expect(world.items.has('actor-comet')).toBe(false);
    expect(
      [...world.items.values()]
        .filter((i) => i.prop === 'dream-jar')
        .every((i) => i.tone === 1),
    ).toBe(true);
  });
  it('cloud room: pulling sprout off releases normal movement; glass trinkets disappear without block debris', () => {
    world = make('cloud-room');
    advance(1000);
    const leaf = item('actor-sprout');
    world.down(leaf.id, leaf.x, leaf.y);
    clock += 16;
    world.move(leaf.x, leaf.y + 170);
    advance(250);
    world.up(true);
    expect(world['cloudRoom']!.hanging(world.items.get(leaf.id)!)).toBe(false);
    expect(world.items.get(leaf.id)!.scripted).toBe(false);
    const glass = world.items.get('dream-ground-glass-0')!;
    world['fracture'](glass);
    expect(world.items.has(glass.id)).toBe(false);
    expect(
      world.capture().items.some((i) => i.fragment?.source === glass.id),
    ).toBe(false);
    advance(33000);
    expect(world.canTravelSprout).toBe(true);
  });
  it('cloud room: broken luminous vessels release colored shock rings without debris, and simultaneous bursts remain bounded', () => {
    world = make('cloud-room');
    const jars = [...world.items.values()].filter(
      (i) => i.prop === 'dream-jar',
    );
    const first = jars[0]!;
    world['fracture'](first);
    expect(world.items.has(first.id)).toBe(false);
    expect(
      world['particles'].some((p) => p.ring && p.color === first.color),
    ).toBe(true);
    expect(world['particles'].some((p) => p.flare)).toBe(true);
    expect(world['particles'].filter((p) => p.star).length).toBeGreaterThan(10);
    for (const jar of jars.slice(1)) world['fracture'](jar);
    const bottle = world.items.get('dream-elixir')!;
    world['fracture'](bottle);
    expect(world['activity']).toBe('interrupted');
    expect(
      world['particles'].some((p) => p.ring && p.color === '#e3ff9d'),
    ).toBe(true);
    expect(world['particles'].length).toBeLessThanOrEqual(300);
    expect(world.capture().items.some((i) => i.fragment)).toBe(false);
    advance(2000);
    expect(world['particles'].some((p) => p.ring || p.flare)).toBe(false);
  });
  it('cloud room: main-cloud movement interrupts and destroying a cloud removes all its strings', () => {
    world = make('cloud-room');
    advance(2000);
    const main = world.items.get('dream-cloud-center')!;
    main.body.x += 90;
    main.body.sync();
    advance(16);
    expect(world.activity).toBe('interrupted');
    world['fracture'](main);
    expect(
      world['cloudRoom']!.cords.lines.filter((l) => l.cloud === main.id).every(
        (l) => l.broken,
      ),
    ).toBe(true);
    advance(12000);
    expect(world.capture().cloudRoom!.attached).toBe(false);
  });
  it('cloud room: resumes a half-completed lift from its own snapshot without duplicate actors', () => {
    world = make('cloud-room');
    advance(16500);
    const saved = world.capture();
    world.dispose();
    world = make('cloud-room', saved);
    advance(16000);
    expect(world.activity).toBe('done');
    expect(world.capture().cloudRoom!.attached).toBe(true);
    expect(
      world.capture().items.filter((i) => i.actor === 'comet'),
    ).toHaveLength(1);
  });
  it('cloud room: hanging objects stay still without wind but can swing after an external push', () => {
    world = make('cloud-room');
    advance(500);
    const jar = [...world.items.values()].find((i) => i.prop === 'dream-jar')!;
    const initial = { x: jar.body.x, y: jar.body.y };
    advance(700);
    expect(
      Math.hypot(jar.body.x - initial.x, jar.body.y - initial.y),
    ).toBeLessThan(0.2);
    jar.body.vx = 130;
    jar.body.omega = 1.8;
    jar.body.wake();
    advance(80);
    expect(jar.body.x - initial.x).toBeGreaterThan(2);
    expect(Math.abs(jar.body.angle)).toBeGreaterThan(0.03);
    expect(jar.body.static).toBe(false);
    advance(1400);
    expect(Math.abs(jar.body.x - initial.x)).toBeLessThan(1);
  });
  it('cloud room: carries the vessel on pudding and crosses choreography phases without unintended position jumps', () => {
    world = make('cloud-room');
    advance(2000);
    const pudding = world.items.get('actor-pudding')!,
      bottle = world.items.get('dream-elixir')!,
      star = world.items.get('actor-comet')!;
    const expectedHead =
      pudding.body.y -
      Math.cos(pudding.body.angle) * pudding.h * (0.5 - 23 / 110);
    expect(bottle.body.y + bottle.h * 0.4).toBeCloseTo(expectedHead, 4);
    let previous = [pudding, bottle, star].map((i) => ({
      x: i.body.x,
      y: i.body.y,
    }));
    const largest = [0, 0, 0];
    while (world.time < 23000) {
      advance(16);
      const actors = [pudding, bottle, star];
      actors.forEach(
        (actor, n) =>
          (largest[n] = Math.max(
            largest[n]!,
            Math.hypot(
              actor.body.x - previous[n]!.x,
              actor.body.y - previous[n]!.y,
            ),
          )),
      );
      previous = actors.map((i) => ({ x: i.body.x, y: i.body.y }));
    }
    expect(Math.max(...largest)).toBeLessThan(12);
    expect(world['cloudRoom']!.cords.lines.every((line) => !line.broken)).toBe(
      true,
    );
  });
  it('cloud room: pudding plants its feet between entrance hops rather than sliding on the floor', () => {
    world = make('cloud-room');
    advance(1930);
    const pudding = world.items.get('actor-pudding')!;
    const x = pudding.body.x;
    expect(pudding.body.y).toBeCloseTo(world.height - 16 - pudding.h * 0.38, 3);
    advance(60);
    expect(pudding.body.x).toBeCloseTo(x, 5);
    advance(250);
    expect(pudding.body.x).toBeGreaterThan(x + 5);
  });
  it('does not interrupt choreography or emit hurt feedback for a protected physical contact', () => {
    world = make('meadow');
    const leaf = world.items.get('actor-sprout')!;
    const before = {
      hp: leaf.hp,
      expression: leaf.expression,
      lastHit: leaf.lastHit,
      hitUntil: leaf.hitUntil,
    };
    world.vitality.statuses.grantInvulnerability(leaf.id, 'test');
    world['damage'](leaf, 900);
    expect({
      hp: leaf.hp,
      expression: leaf.expression,
      lastHit: leaf.lastHit,
      hitUntil: leaf.hitUntil,
    }).toEqual(before);
    expect(world.activity).toBe('playing');
    expect(leaf.bubble).toBeUndefined();
    expect(world['companionParticles']).toHaveLength(0);
  });
  it('sky: touching and damaging the glass only cancels when it is fully destroyed', () => {
    world = make('sky');
    advance(5000);
    const panel = item('sky-screen');
    world.down(panel.id, panel.x, panel.y);
    world.up(true);
    expect(world.activity).toBe('playing');
    const live = world.items.get(panel.id)!;
    world['damage'](live, 600);
    expect(live.hp).toBeLessThan(panel.hp);
    expect(world.activity).toBe('playing');
    world['fracture'](live);
    expect(world.activity).toBe('interrupted');
    expect(item('actor-sprout').bubble).toBe('啊');
    advance(31000);
    expect(world.items.has('actor-comet')).toBe(false);
  });
  it('sky: holding sprout pauses the timeline and resumes the interrupted sentence after release', () => {
    world = make('sky');
    advance(5000);
    const leaf = item('actor-sprout');
    const before = world.capture().sky!.elapsed;
    world.down(leaf.id, leaf.x, leaf.y);
    world.move(190, 140);
    advance(10000);
    expect(world.activity).toBe('playing');
    expect(world.capture().sky!.elapsed).toBeCloseTo(before);
    expect(world.items.has('actor-comet')).toBe(false);
    world.up(true);
    advance(500);
    expect(world.capture().sky!.elapsed).toBeGreaterThan(before);
    expect(item(leaf.id).bubble).toBe('我们平常都待在这里');
    const saved = world.capture();
    world.dispose();
    world = make('sky', saved);
    expect(world.capture().sky!.elapsed).toBeCloseTo(saved.sky!.elapsed);
    advance(33000);
    expect(world.activity).toBe('done');
  });
  it('sky: a tap waits for its gesture feedback before continuing without cancelling', () => {
    world = make('sky');
    advance(5000);
    const leaf = item('actor-sprout');
    world.down(leaf.id, leaf.x, leaf.y);
    world.up();
    const before = world.capture().sky!.elapsed;
    advance(300);
    expect(world.capture().sky!.elapsed).toBeCloseTo(before);
    advance(4000);
    expect(world.capture().sky!.elapsed).toBeGreaterThan(before);
    expect(world.activity).toBe('playing');
  });
  it('sky: a detached balloon takes away lift and makes the suspended glass fall', () => {
    world = make('sky');
    advance(1000);
    const before = item('sky-screen').y;
    const balloon = world.items.get('sky-balloon-0')!;
    balloon.detached = true;
    let tilt = 0;
    for (let i = 0; i < 24; i++) {
      advance(250);
      tilt = Math.max(tilt, Math.abs(item('sky-screen').angle));
    }
    expect(item('sky-screen').y - before).toBeGreaterThan(80);
    expect(tilt).toBeGreaterThan(0.03);
    expect(world.activity).toBe('playing');
  });
  it('sky: popped balloons leave only particles and never persistent fragments', () => {
    world = make('sky');
    advance(700);
    for (let i = 0; i < 5 && world.items.has('sky-balloon-0'); i++) {
      const balloon = item('sky-balloon-0');
      world.down(balloon.id, balloon.x, balloon.y);
      clock += 16;
      world.move(-180, balloon.y);
      world.up();
      advance(500);
    }
    expect(world.items.has('sky-balloon-0')).toBe(false);
    expect(
      world.capture().items.some((i) => i.fragment?.source === 'sky-balloon-0'),
    ).toBe(false);
    expect(world.activity).toBe('playing');
  });
  it('keeps one sprout owner while transferring between homepage physics adapters', () => {
    world = make('sky');
    advance(34000);
    const leaf = world.items.get('actor-sprout')!;
    expect(world.canTravelSprout).toBe(true);
    expect(world.leaveSprout()).toBeDefined();
    expect(world.sproutOutside).toBe(true);
    expect(world.world.bodies).not.toContain(leaf.body);
    expect(world.items.get('actor-sprout')).toBe(leaf);
    expect(world.leaveSprout()).toBeUndefined();
    const hp = leaf.hp;
    advance(1500);
    expect(world.recallSprout()).toBeDefined();
    expect(world.sproutOutside).toBe(false);
    expect(world.world.bodies).not.toContain(leaf.body);
    advance(1000);
    expect(world.world.bodies).toContain(leaf.body);
    expect(leaf.hp).toBe(hp);
    expect(world.items.get('actor-sprout')).toBe(leaf);
  });
  it('sky: grabbing the departing star keeps it with its own disappointed reaction', () => {
    world = make('sky');
    advance(30500);
    const star = item('actor-comet');
    expect(star).toBeDefined();
    world.down(star.id, star.x, star.y);
    expect(item(star.id).bubble).toBe('被逮到了..');
    expect(item(star.id).expression).toBe('disappointed');
    world.move(220, 160);
    world.up();
    advance(6000);
    expect(world.items.has('actor-comet')).toBe(true);
    expect(world.activity).toBe('done');
  });
  it('burrow: the welcome, mushroom landing, closing hatch and rolling guest complete in order', () => {
    world = make('burrow');
    const count = world.items.size;
    advance(3000);
    expect(item('actor-lantern').bubble).toBe('欢迎！');
    advance(2450);
    expect(
      Math.abs(item('actor-lantern').x - item('actor-lantern').homeX),
    ).toBeLessThan(3);
    expect(item('actor-lantern').x).toBeGreaterThan(item('right-bench').x + 50);
    expect(item('actor-lantern').y).toBeGreaterThan(item('right-bench').y - 10);
    advance(1750);
    expect(item('actor-moss').bubble).toBe('！');
    expect(item('welcome-mushroom').support?.id).toBe('plate');
    expect(world.capture().cues).not.toContain(104);
    advance(4000);
    expect(world.capture().cues).toContain(104);
    expect(Math.abs(item('hatch').angle)).toBeLessThan(0.1);
    const lantern = item('actor-lantern'),
      seat = item('right-bench');
    expect(Math.abs(lantern.x - seat.x)).toBeLessThan(8);
    expect(
      Math.abs(lantern.y + lantern.h * 0.38 - (seat.y - seat.h * 0.45)),
    ).toBeLessThan(6);
    advance(10100);
    expect(world.capture().activity).toBe('done');
    expect(world.items.size).toBe(count);
    expect(item('actor-pebble').y).toBeLessThan(200);
    expect(item('actor-pebble').expression).toBe('disappointed');
    expect(world.capture().lines).toBe(2);
  });
  it('burrow: a slower mushroom arc resumes smoothly and settles without crossing the plate', () => {
    world = make('burrow');
    advance(6200);
    expect(item('welcome-mushroom').toss).toBeDefined();
    expect(item('welcome-mushroom').support).toBeUndefined();
    const snapshot = world.capture();
    world.dispose();
    world = make('burrow', snapshot);
    const before = item('welcome-mushroom');
    advance(16);
    expect(
      Math.hypot(
        item('welcome-mushroom').x - before.x,
        item('welcome-mushroom').y - before.y,
      ),
    ).toBeLessThan(5);
    advance(650);
    expect(item('welcome-mushroom').toss).toBeDefined();
    let previous = item('welcome-mushroom');
    for (let n = 0; n < 30; n++) {
      advance(16);
      const mushroom = item('welcome-mushroom'),
        plate = item('plate');
      const surface = plate.y - plate.h * 0.05 - mushroom.h * 0.415;
      expect(mushroom.y).toBeLessThanOrEqual(surface + 0.1);
      expect(
        Math.hypot(mushroom.x - previous.x, mushroom.y - previous.y),
      ).toBeLessThan(2);
      previous = mushroom;
    }
    expect(item('welcome-mushroom').support?.id).toBe('plate');
    expect(item('welcome-mushroom').toss).toBeUndefined();
  });
  it('burrow: grabbing the mushroom during its arc releases it into shared physics', () => {
    world = make('burrow');
    advance(6200);
    const mushroom = item('welcome-mushroom');
    world.down(mushroom.id, mushroom.x, mushroom.y);
    expect(world.capture().activity).toBe('playing');
    expect(world.capture().cues).toContain(110);
    expect(world.capture().cues).not.toContain(111);
    expect(item(mushroom.id).toss).toBeUndefined();
    expect(item(mushroom.id).fixed).toBe(false);
    world.up();
    advance(300);
    expect(item(mushroom.id).y).not.toBeCloseTo(mushroom.y);
  });
  it('burrow: interrupting the welcome leaves the hatch performance running, including after reload', () => {
    world = make('burrow');
    advance(3000);
    const moss = item('actor-moss');
    world.down(moss.id, moss.x, moss.y);
    world.up();
    expect(item('actor-sprout').expression).not.toBe('surprised');
    const snapshot = world.capture();
    world.dispose();
    world = make('burrow', snapshot);
    advance(8500);
    expect(world.capture().cues).not.toContain(101);
    expect(world.capture().cues).toContain(104);
    expect(Math.abs(item('hatch').angle)).toBeLessThan(0.1);
    expect(item('actor-sprout').expression).toBe('glowing');
    advance(10000);
    expect(world.activity).toBe('done');
    expect(item('actor-pebble').expression).toBe('disappointed');
  });
  it.each(['actor-sprout', 'actor-pebble', 'hatch'])(
    'burrow: touching %s releases only the doorway track',
    (id) => {
      world = make('burrow');
      advance(3000);
      const target = item(id);
      world.down(id, target.x, target.y);
      world.up();
      expect(world.capture().cues).toContain(111);
      expect(world.capture().cues).not.toContain(110);
      advance(4600);
      expect(item('welcome-mushroom').support?.id).toBe('plate');
      expect(item('actor-moss').bubble).toBe('！');
      advance(4000);
      expect(world.capture().cues).not.toContain(104);
      expect(world.capture().cues).toContain(112);
      expect(world.activity).toBe('playing');
    },
  );
  it('burrow: a destroyed welcome actor does not stop the doorway, and a destroyed guest does not stop the welcome', () => {
    for (const [id, retainedCue, cancelledCue] of [
      ['actor-lantern', 104, 101],
      ['actor-pebble', 101, 104],
    ] as const) {
      if (world) world.dispose();
      world = make('burrow');
      advance(1000);
      const target = world.items.get(id)!;
      target.hp = 1;
      Reflect.get(world, 'damage').call(world, target, 1500);
      advance(11000);
      expect(world.items.has(id)).toBe(false);
      expect(world.capture().cues).toContain(retainedCue);
      expect(world.capture().cues).not.toContain(cancelledCue);
    }
  });
  it('burrow: surface props yield to the rolling guest and real door impacts flash without causing damage', () => {
    world = make('burrow');
    const hatch = world.items.get('hatch')!,
      guest = world.items.get('actor-pebble')!;
    const decorations = [...world.items.values()].filter((i) =>
      i.id.startsWith('surface-'),
    );
    const initial = decorations.map((i) => ({
      id: i.id,
      x: i.body.x,
      angle: i.body.angle,
      hp: i.hp,
    }));
    const onImpact = world.world.onImpact!;
    const flashes: number[] = [];
    world.world.onImpact = (a, b, speed, point) => {
      onImpact(a, b, speed, point);
      if (
        (a === hatch.body && b === guest.body) ||
        (b === hatch.body && a === guest.body)
      ) {
        if (hatch.hitUntil > world.time) flashes.push(world.time);
      }
    };
    advance(21000);
    expect(flashes.length).toBeGreaterThanOrEqual(2);
    expect(hatch.hp).toBe(3120);
    expect(guest.hp).toBe(companionAttributes.pebble.hp);
    expect(
      initial.some((p) => {
        const body = world.items.get(p.id)!.body;
        return (
          Math.abs(body.x - p.x) > 8 || Math.abs(body.angle - p.angle) > 0.4
        );
      }),
    ).toBe(true);
    for (const p of initial) expect(world.items.get(p.id)!.hp).toBe(p.hp);
  });
  it('burrow: the divider is absent, and a damaged lamp detaches before breaking', () => {
    world = make('burrow');
    advance(22000);
    expect(world.items.has('partition')).toBe(false);
    const lamp = world.items.get('pendant')!,
      sprout = world.items.get('actor-sprout')!;
    const root = { ...lamp.joint! };
    world.down(lamp.id, lamp.body.x, lamp.body.y);
    world.move(lamp.body.x + 40, lamp.body.y + 20);
    world.up();
    expect(lamp.joint!.x).toBe(root.x);
    expect(lamp.joint!.y).toBe(root.y);
    expect(lamp.joint!.detached).not.toBe(true);
    expect(lamp.fixed).toBe(false);
    for (let n = 0; n < 30 && !lamp.detached; n++) {
      sprout.thrownUntil = world.time + 1000;
      world.world.onImpact!(lamp.body, sprout.body, 850, {
        x: lamp.body.x,
        y: lamp.body.y,
      });
      advance(400);
    }
    expect(lamp.detached).toBe(true);
    expect(lamp.fixed).toBe(false);
    expect(lamp.hp).toBeGreaterThan(0);
    for (let n = 0; n < 40 && world.items.has('pendant'); n++) {
      sprout.thrownUntil = world.time + 1000;
      world.world.onImpact!(lamp.body, sprout.body, 850, {
        x: lamp.body.x,
        y: lamp.body.y,
      });
      advance(400);
    }
    expect(world.items.has('pendant')).toBe(false);
    expect(
      [...world.items.values()].some((i) => i.fragment?.source === 'pendant'),
    ).toBe(true);
  });
  it('burrow: a short pull rebounds, but sustained tension breaks the elastic lamp cord', () => {
    world = make('burrow');
    advance(1300);
    const lamp = world.items.get('pendant')!,
      joint = lamp.joint!;
    const pull = () => {
      world.down(lamp.id, lamp.body.x, lamp.body.y);
      world.move(joint.x + 80, joint.y + joint.length + 110);
    };
    pull();
    advance(650);
    expect(joint.detached).not.toBe(true);
    world.up();
    advance(1800);
    expect(joint.detached).not.toBe(true);
    expect(
      Math.hypot(lamp.body.x - joint.x, lamp.body.y - lamp.h * 0.37 - joint.y),
    ).toBeLessThan(joint.length * 1.27);
    pull();
    advance(1900);
    expect(joint.detached).toBe(true);
    expect(lamp.detached).toBe(true);
    world.up();
    advance(750);
    expect(lamp.body.y).toBeGreaterThan(joint.y + joint.length * 1.5);
  });
  it('burrow: bringing the outside guest indoors produces a delayed, one-time thanks', () => {
    world = make('burrow');
    advance(22000);
    const pebble = world.items.get('actor-pebble')!;
    world.down(pebble.id, pebble.body.x, pebble.body.y);
    clock += 2000;
    world.move(170, world.height - 85);
    clock += 200;
    world.up();
    advance(350);
    expect(item(pebble.id).bubble).not.toBe('谢谢');
    advance(450);
    expect(item(pebble.id).bubble).toBe('谢谢');
    expect(world.capture().cues).toContain(109);
  });
  for (const scene of ['meadow', 'beach'] as const)
    it(`${scene}: a full activity and idle period leave scenery intact`, () => {
      world = make(scene);
      const before = world.capture();
      advance(65000);
      const after = world.capture();
      expect(after.activity).toBe('done');
      expect(after.lines).toBeLessThanOrEqual(5);
      expect(after.items.filter((i) => i.fragment)).toHaveLength(0);
      for (const i of after.items)
        expect(i.hp).toBe(before.items.find((b) => b.id === i.id)!.hp);
      expect(after.items.filter((i) => i.actor)).toHaveLength(
        scene === 'meadow' ? 4 : 3,
      );
      expect(after.items.some((i) => i.actor === 'sprout')).toBe(true);
      expect(
        after.items.every((i) => Number.isFinite(i.x) && Number.isFinite(i.y)),
      ).toBe(true);
    });
  it('registers cloud alongside the other companions and preserves sleep until interaction', () => {
    world = make('meadow');
    const cloud = item('actor-cloud');
    advance(45000);
    expect(item(cloud.id).cloud!.mode).toBe('sleep');
    expect(item(cloud.id).x).toBeCloseTo(cloud.x, 2);
    expect(item(cloud.id).y).toBeCloseTo(cloud.y, 2);
    world.down(cloud.id, cloud.x, cloud.y);
    world.up();
    advance(1500);
    expect(item(cloud.id).cloud!.mode).toBe('float');
    expect(world.capture().activity).toBe('done');
  });
  it('rebases current scene snapshots by saved maximum HP when companion balance changes', () => {
    world = make('meadow');
    const saved = world.capture(),
      cloud = saved.items.find((i) => i.actor === 'cloud')!;
    cloud.maxHp = 6800;
    cloud.hp = 3400;
    world.dispose();
    world = make('meadow', saved);
    expect(item('actor-cloud').hp).toBe(12000);
    expect(item('actor-cloud').maxHp).toBe(24000);
  });
  it('materializes sprout into the picnic, then knocks the place settings off without damaging them', () => {
    world = make('meadow');
    const initial = world.capture();
    expect(initial.items.filter((i) => i.actor).map((i) => i.actor)).toEqual([
      'sprout',
      'ember',
      'plum',
      'cloud',
    ]);
    advance(2000);
    expect(item('actor-sprout').arrival).toBeDefined();
    advance(3100);
    expect(item('actor-sprout').arrival).toBeUndefined();
    expect(item('actor-ember').expression).toBe('surprised');
    advance(3900);
    expect(item('mug').support?.id).toBe('table');
    advance(5000);
    expect(world.capture().cues).toContain(17);
    expect(item('actor-sprout').expression).toBe('surprised');
    expect(item('plate').support?.id).toBe('table');
    for (const id of ['basket', 'mug']) {
      expect(item(id).support).toBeUndefined();
      expect(item(id).hp).toBe(initial.items.find((i) => i.id === id)!.hp);
    }
    advance(5000);
    for (const id of ['basket', 'mug'])
      expect(item(id).levitation).toBeDefined();
    const center = initial.items.find((i) => i.id === 'plate')!;
    expect(item('plate').levitation).toBeUndefined();
    expect(item('plate').x).toBeCloseTo(center.x, 2);
    expect(item('plate').y).toBeCloseTo(center.y, 2);
    expect(item('actor-ember').expression).toBe('surprised');
    expect(item('actor-plum').expression).toBe('surprised');
    expect(item('actor-sprout').orbit!.until).toBeGreaterThan(world.time);
    advance(5000);
    for (const id of ['basket', 'mug']) {
      expect(item(id).levitation).toBeUndefined();
      expect(item(id).support?.id).toBe('table');
      expect(item(id).x).toBeCloseTo(
        initial.items.find((i) => i.id === id)!.x,
        2,
      );
      expect(item(id).y).toBeCloseTo(
        initial.items.find((i) => i.id === id)!.y,
        2,
      );
    }
    advance(7000);
    expect(world.capture().activity).toBe('done');
    expect(item('actor-sprout').x).toBeLessThan(item('actor-ember').x - 30);
    expect(world.capture().lines).toBe(3);
  });
  it('makes both picnic companions bounce together with a visible jump', () => {
    world = make('meadow');
    const before = ['actor-ember', 'actor-plum'].map(item);
    advance(850);
    for (const actor of before) {
      expect(item(actor.id).y).toBeLessThan(actor.y - 15);
      expect(item(actor.id).vy).toBeLessThan(-50);
    }
    expect(item('actor-ember').y).toBeCloseTo(item('actor-plum').y, 1);
  });
  it('lets a grabbed cup interrupt its magical return without restoring stolen props', () => {
    world = make('meadow');
    advance(19500);
    const cup = item('mug');
    expect(cup.levitation).toBeDefined();
    world.down(cup.id, cup.x, cup.y);
    clock += 2000;
    world.move(80, 80);
    world.up(true);
    advance(18000);
    expect(world.capture().activity).toBe('interrupted');
    expect(item(cup.id).x).toBeLessThan(180);
    for (const id of ['basket', 'mug']) {
      expect(item(id).levitation).toBeUndefined();
      expect(item(id).support).toBeUndefined();
      expect(world.items.get(id)!.body.static).toBe(false);
    }
  });
  it('resumes a magical return from a snapshot and puts both settings precisely back on the table', () => {
    world = make('meadow');
    advance(19500);
    const snapshot = world.capture();
    world.dispose();
    world = make('beach', snapshot);
    expect(item('mug').levitation).toEqual(
      snapshot.items.find((i) => i.id === 'mug')!.levitation,
    );
    advance(12000);
    expect(world.capture().activity).toBe('done');
    for (const id of ['basket', 'mug'])
      expect(item(id).support?.id).toBe('table');
  });
  it('allows gripping the sails separately and lifting the complete mill', () => {
    world = make('meadow');
    advance(1000);
    const mill = item('mill'),
      rotation = world.capture().rotor;
    const pivotY = mill.y - mill.h * 0.25;
    world.down('mill', mill.x + 120, pivotY, true);
    clock += 16;
    world.move(mill.x, pivotY + 120);
    world.up();
    expect(world.capture().rotor - rotation).toBeCloseTo(Math.PI / 2, 1);
    expect(item('mill').x).toBe(mill.x);
    expect(world.capture().activity).toBe('playing');
    world.down('mill', mill.x, mill.y);
    clock += 16;
    world.move(mill.x - 100, mill.y - 100);
    world.up(true);
    expect(item('mill').y).toBeLessThan(mill.y - 80);
  });
  it('interrupts instead of pulling a stolen activity prop back into the performance', () => {
    world = make('beach');
    advance(3000);
    const shell = item('shell');
    world.down(shell.id, shell.x, shell.y);
    clock += 16;
    world.move(100, 80);
    world.up(true);
    advance(12000);
    expect(world.capture().activity).toBe('interrupted');
    expect(item('shell').x).toBeLessThan(300);
    expect(world.capture().lines).toBeLessThanOrEqual(5);
  });
  it('keeps the picnic neatly on the table, carries it gently and allows a cup to be picked up separately', () => {
    world = make('meadow');
    const before = ['basket', 'plate', 'mug'].map(item);
    advance(6000);
    for (const i of before) {
      expect(item(i.id).x).toBeCloseTo(i.x, 2);
      expect(item(i.id).y).toBeCloseTo(i.y, 2);
    }
    const table = item('table'),
      cup = item('mug');
    world.down('table', table.x, table.y);
    clock += 400;
    world.move(table.x - 45, table.y - 35);
    expect(item('mug').x - cup.x).toBeCloseTo(-45, 2);
    expect(item('mug').y - cup.y).toBeCloseTo(-35, 2);
    world.up(true);
    const lifted = item('mug');
    world.down('mug', lifted.x, lifted.y);
    clock += 400;
    world.move(lifted.x - 80, lifted.y - 80);
    world.up(true);
    expect(item('mug').support).toBeUndefined();
    expect(item('plate').support?.id).toBe('table');
  });
  it('pulling outward by a sail lifts the heavy mill instead of only turning the rotor', () => {
    world = make('meadow');
    const mill = item('mill'),
      pivotY = mill.y - mill.h * 0.25;
    expect(world.items.get('mill')!.mass).toBeLessThan(
      world.items.get('actor-plum')!.mass / 10,
    );
    world.down('mill', mill.x, pivotY - 100, true);
    clock += 400;
    world.move(mill.x, pivotY - 180);
    expect(item('mill').y).toBeLessThan(mill.y - 70);
    world.up(true);
  });
  it('ordinary scenery clouds return softly to their original sky positions after dragging', () => {
    world = make('meadow');
    const cloud = item('cloud-a');
    world.down(cloud.id, cloud.x, cloud.y);
    clock += 400;
    world.move(cloud.x + 160, cloud.y + 100);
    world.up(true);
    advance(18000);
    expect(item(cloud.id).x).toBeCloseTo(cloud.x, 0);
    expect(item(cloud.id).y).toBeCloseTo(cloud.y, 0);
  });
  it('starts sprout high on the left, gives the right companion two request jumps, then lets the left give up', () => {
    world = make('beach');
    const initial = world.capture();
    expect(item('actor-sprout').x).toBeLessThan(item('actor-pebble').x - 70);
    expect(item('actor-sprout').y).toBeLessThan(world.height * 0.55);
    advance(15450);
    expect(item('actor-tide').bubble).toBe('也拉我上去！');
    expect(item('actor-tide').vy).toBeLessThan(-80);
    advance(1000);
    expect(item('actor-tide').vy).toBeLessThan(-80);
    advance(10300);
    expect(world.capture().cues).toContain(25);
    expect(item('actor-pebble').y).toBeLessThan(
      initial.items.find((i) => i.id === 'actor-pebble')!.y - 15,
    );
    advance(6500);
    expect(world.capture().activity).toBe('done');
    expect(world.capture().lines).toBe(4);
    const tide = item('actor-tide'),
      castle = item('castle'),
      roof = castle.y - castle.h * 0.46;
    expect(tide.y + tide.h * 0.38).toBeLessThan(roof + 8);
    expect(Math.abs(tide.x - castle.x)).toBeLessThan(castle.w * 0.2);
    expect(item('actor-pebble').expression).toBe('disappointed');
    expect(item('actor-pebble').y).toBeGreaterThan(castle.y);
  });
  it('starts the beach activity with two left-hand jumps and a short choice bubble', () => {
    world = make('beach');
    advance(800);
    expect(item('actor-pebble').bubble).toBe('这个！');
    expect(item('actor-pebble').vy).toBeLessThan(-50);
    advance(950);
    expect(item('actor-pebble').bubble).toBe('这个！');
    expect(item('actor-pebble').vy).toBeLessThan(-50);
  });
  it('thanks the user once after a completed beach activity when they gently place the left companion on the untouched roof', () => {
    world = make('beach');
    advance(33500);
    placeLeftOnRoof();
    for (let n = 0; n < 150 && item('actor-pebble').bubble !== '谢谢你！'; n++)
      advance(16);
    expect(item('actor-pebble').bubble).toBe('谢谢你！');
    expect(item('actor-pebble').vy).toBeLessThan(-80);
    expect(item('actor-pebble').expression).toBe('happy');
    expect(world.capture().cues).toContain(40);
    expect(world.capture().lines).toBe(5);
    const snapshot = world.capture();
    world.dispose();
    world = make('beach', snapshot);
    advance(4000);
    placeLeftOnRoof();
    advance(1200);
    expect(item('actor-pebble').bubble).not.toBe('谢谢你！');
    expect(world.capture().lines).toBe(5);
  });
  it('accepts help as soon as the final jump attempts begin, including after the resulting interaction interrupts the scene', () => {
    world = make('beach');
    advance(26900);
    expect(world.capture().activity).toBe('playing');
    expect(world.capture().cues).toContain(25);
    placeLeftOnRoof();
    expect(world.capture().activity).toBe('interrupted');
    for (let n = 0; n < 150 && item('actor-pebble').bubble !== '谢谢你！'; n++)
      advance(16);
    expect(item('actor-pebble').bubble).toBe('谢谢你！');
    expect(item('actor-pebble').expression).toBe('happy');
    expect(world.capture().cues).toContain(40);
  });
  it('does not arm the beach thank-you response before the final jump attempts', () => {
    world = make('beach');
    advance(18000);
    placeLeftOnRoof();
    advance(1400);
    expect(world.capture().cues).not.toContain(40);
  });
  it('remembers that the castle was moved even after it is put back and the scene resumes', () => {
    world = make('beach');
    advance(33500);
    const castle = item('castle');
    world.down(castle.id, castle.x, castle.y);
    clock += 2000;
    world.move(castle.x + castle.w * 0.2, castle.y);
    clock += 2000;
    world.move(castle.x, castle.y);
    world.up(true);
    expect(item('castle').displaced).toBe(true);
    const snapshot = world.capture();
    world.dispose();
    world = make('beach', snapshot);
    placeLeftOnRoof();
    advance(1800);
    expect(world.capture().cues).not.toContain(40);
    expect(item('actor-pebble').bubble).not.toBe('谢谢你！');
  });
  it('does not permanently disqualify a castle for a tiny adjustment', () => {
    world = make('beach');
    advance(33500);
    const castle = item('castle');
    world.down(castle.id, castle.x, castle.y);
    clock += 2000;
    world.move(castle.x + 3, castle.y);
    world.up(true);
    advance(200);
    expect(item('castle').displaced).not.toBe(true);
    placeLeftOnRoof();
    advance(1400);
    expect(world.capture().cues).toContain(40);
  });
  it('allows a surviving damaged castle, but still requires an assisted arrival', () => {
    world = make('beach');
    advance(33500);
    const snapshot = world.capture();
    const castle = snapshot.items.find((i) => i.id === 'castle')!;
    castle.hp -= 10;
    castle.lastHit = snapshot.time;
    world.dispose();
    world = make('beach', snapshot);
    placeLeftOnRoof();
    advance(1400);
    expect(world.capture().cues).toContain(40);
    world.dispose();
    world = make('beach');
    advance(33500);
    const left = world.items.get('actor-pebble')!,
      tower = item('castle');
    left.body.x = tower.x - tower.w * 0.1;
    left.body.y = tower.y - tower.h * 0.43 - left.h * 0.38 - 1;
    left.body.sync();
    left.body.wake();
    advance(1400);
    expect(world.capture().cues).not.toContain(40);
  });
  it('matches castle collision to the low wings and tall tower, excluding both flags and the air above them', () => {
    world = make('beach');
    const castle = world.items.get('castle')!,
      b = castle.body;
    const point = (x: number, y: number) => ({
      x: b.x + (x - 0.5) * castle.w,
      y: b.y + (y - 0.5) * castle.h,
    });
    for (const x of [0.235, 0.77]) {
      for (const y of [0.15, 0.28, 0.35]) {
        const p = point(x, y);
        expect(b.overlapsCircle(p.x, p.y, 2)).toBe(false);
      }
    }
    for (const [x, y] of [
      [0.5, 0.16],
      [0.2, 0.6],
      [0.8, 0.6],
    ]) {
      const p = point(x!, y!);
      expect(b.overlapsCircle(p.x, p.y, 2)).toBe(true);
    }
    const p = point(0.235, 0.3),
      probe = Physics.Body.circle(p.x, p.y, 3);
    probe.vy = -60;
    world.world.gravity = 0;
    world.world.add(probe);
    for (let n = 0; n < 60; n++) world.world.step(1 / 120);
    expect(probe.y).toBeLessThan(p.y - 27);
    expect(probe.x).toBeCloseTo(p.x, 2);
    const local = { x: -castle.w * 0.265, y: -castle.h * 0.2 };
    b.angle = Math.PI / 4;
    b.sync();
    expect(
      b.overlapsCircle(
        b.x + local.x * Math.cos(b.angle) - local.y * Math.sin(b.angle),
        b.y + local.x * Math.sin(b.angle) + local.y * Math.cos(b.angle),
        2,
      ),
    ).toBe(false);
  });
  it('does not register a held impact when sweeping only through the flag and empty sky', () => {
    world = make('beach');
    const castle = item('castle'),
      shell = item('shell');
    const y = castle.y - castle.h * 0.25;
    world.down(shell.id, shell.x, shell.y);
    clock += 2000;
    world.move(castle.x - castle.w * 0.41, y);
    clock += 16;
    world.move(castle.x - castle.w * 0.24, y);
    world.up(true);
    expect(item('castle').hp).toBe(castle.hp);
    expect(world.items.get('castle')!.fixed).toBe(true);
  });
  it('a destroyed cloud disperses without leaving permanent pieces', () => {
    world = make('meadow');
    advance(500);
    const cloud = world.items.get('actor-cloud')!;
    cloud.hp = 1;
    world.down(cloud.id, cloud.body.x, cloud.body.y);
    clock += 16;
    world.move(500, 150);
    clock += 16;
    world.move(1200, 150);
    world.up(true);
    advance(64);
    expect(item(cloud.id)).toBeUndefined();
    expect(
      world.capture().items.some((i) => i.fragment?.source === cloud.id),
    ).toBe(false);
  });
  it('damages scenery while held, makes persistent material fragments, and never fractures sprout', () => {
    world = make('meadow');
    advance(500);
    const hit = (id: string) => {
      const i = item(id);
      world.down(id, i.x, i.y);
      clock += 16;
      world.move(500, 150);
      clock += 16;
      world.move(1200, 150);
      world.up(true);
      advance(400);
    };
    const hp = item('house').hp;
    hit('house');
    expect(item('house').hp).toBeLessThan(hp);
    for (let i = 0; i < 25 && item('house'); i++) hit('house');
    const pieces = world
      .capture()
      .items.filter((i) => i.fragment?.source === 'house');
    expect(pieces).toHaveLength(6);
    advance(45000);
    expect(
      world.capture().items.filter((i) => i.fragment?.source === 'house'),
    ).toHaveLength(6);
    const fragment = pieces[0]!;
    expect(fragment.maxHp).toBe(objectHealth.fragment);
    for (let i = 0; i < 12 && item(fragment.id); i++) hit(fragment.id);
    expect(item(fragment.id)).toBeUndefined();
    expect(
      world.capture().items.filter((i) => i.fragment?.source === fragment.id),
    ).toHaveLength(0);
    for (let i = 0; i < 12; i++) hit('actor-sprout');
    expect(item('actor-sprout').hp).toBe(companionAttributes.sprout.hp);
  });
  it('explodes the sun without sun fragments and applies an outward impulse', () => {
    world = make('beach');
    advance(500);
    const sun = world.items.get('sun')!;
    sun.hp = 1;
    world.down(sun.id, sun.body.x, sun.body.y);
    clock += 16;
    world.move(500, 130);
    clock += 16;
    world.move(1200, 130);
    world.up(true);
    advance(64);
    expect(item('sun')).toBeUndefined();
    expect(
      world.capture().items.some((i) => i.fragment?.source === 'sun'),
    ).toBe(false);
    expect(
      world.capture().items.some((i) => Math.hypot(i.vx, i.vy) > 100),
    ).toBe(true);
  });
  it('leaves more regular blocks when larger scenery breaks', () => {
    world = make('beach');
    advance(500);
    const counts: number[] = [];
    for (const id of ['bucket', 'boat', 'castle']) {
      const target = world.items.get(id)!;
      target.hp = 1;
      world.down(id, target.body.x, target.body.y);
      clock += 16;
      world.move(500, 150);
      clock += 16;
      world.move(1200, 150);
      world.up(true);
      advance(64);
      expect(world.items.has(id)).toBe(false);
      counts.push(
        world.capture().items.filter((i) => i.fragment?.source === id).length,
      );
    }
    expect(counts[0]).toBeGreaterThan(0);
    expect(counts[1]).toBeGreaterThan(counts[0]!);
    expect(counts[2]).toBeGreaterThan(counts[1]!);
  });
  it('pauses hidden time and round snapshots resume without restarting the activity', () => {
    world = make('meadow');
    advance(4200);
    const t = world.time;
    hidden = true;
    advance(60000);
    expect(world.time).toBe(t);
    hidden = false;
    advance(100);
    expect(world.time - t).toBeLessThan(150);
    const snapshot = world.capture();
    world.dispose();
    world = make('beach', snapshot);
    expect(world.scene).toBe('meadow');
    expect(world.time).toBe(snapshot.time);
    expect(world.capture().cues).toEqual(snapshot.cues);
    advance(28000);
    expect(world.capture().activity).toBe('done');
  });
});
it('cloud sleep does not expire by itself; interaction enables slow flight again', () => {
  const state = cloudMotion(300, 100, true);
  chooseCloudMotion(state, 999999, 1000, 600, () => 0.5);
  expect(state.mode).toBe('sleep');
  wakeCloud(state, 999999);
  expect(state.mode).toBe('float');
  chooseCloudMotion(state, 1009999, 1000, 600, () => 0.01);
  expect(state.mode).toBe('sleep');
});
