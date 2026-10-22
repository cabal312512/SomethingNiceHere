import { objectHealth } from '../../packages/contracts/src/entity-attributes';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HabitatWorld,
  type HabitatEntity,
} from '../../apps/web/src/features/companions/habitat-world';
import {
  emptyHabitat,
  companionCatalog,
  type CompanionKind,
  type HabitatState,
} from '../../packages/contracts/src/companions';
import {
  changeHabitat,
  chooseCompanion,
} from '../../packages/domain/src/companion-state';
describe('companion scene physics', () => {
  let clock = 0,
    next: FrameRequestCallback | undefined,
    world: HabitatWorld,
    entities: HabitatEntity[] = [];
  const advance = (ms: number) => {
    for (let t = 0; t < ms; t += 16) {
      clock += 16;
      const callback = next;
      next = undefined;
      callback?.(clock);
    }
  };
  const throwAtWall = (id: string) => {
    const state = world.capture()!,
      item =
        state.objects.find((o) => o.id === id) ??
        state.members.find((m) => m.id === id)!;
    world.down(id, (item.x / 1000) * 320, (item.y / 1000) * 280);
    clock += 16;
    world.move(50, 110);
    clock += 16;
    world.move(295, 110);
    world.up();
    advance(700);
  };
  beforeEach(() => {
    clock = 0;
    entities = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      next = callback;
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
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('document', { hidden: false });
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    world = new HabitatWorld(
      { clientWidth: 320, clientHeight: 280 } as HTMLElement,
      { style: {}, getContext: () => null } as unknown as HTMLCanvasElement,
      (v) => {
        entities = v;
      },
      () => {},
      () => {},
      () => {},
    );
  });
  afterEach(() => {
    world.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('shows a sealed capsule immediately, waits for the real result and opens that same shell', () => {
    const initial = emptyHabitat();
    world.load(initial);
    world.beginDraw();
    advance(2000);
    expect(entities.filter((e) => e.type === 'capsule')).toHaveLength(1);
    expect(entities.filter((e) => e.type === 'companion')).toHaveLength(0);
    expect(world.capture()!.draws).toBe(0);
    const confirmed = changeHabitat(
      initial,
      { action: 'draw', version: null, offset: 0, state: world.capture()! },
      () => 0.5,
    );
    world.load(
      confirmed,
      confirmed.members.map((m) => m.id),
    );
    world.hatch(confirmed.members);
    advance(300);
    expect(entities.filter((e) => e.type === 'capsule')).toHaveLength(0);
    expect(
      entities.filter((e) => e.type === 'companion').map((e) => e.member!.id),
    ).toEqual([confirmed.members[0]!.id]);
  });
  it('cancels an unconfirmed shell without spending a draw or creating a companion', () => {
    world.load(emptyHabitat());
    world.beginDraw();
    advance(200);
    world.cancelDraw();
    advance(1700);
    expect(
      entities.some((e) => e.type === 'capsule' || e.type === 'companion'),
    ).toBe(false);
    expect(world.capture()!.draws).toBe(0);
  });
  it('saves physical state and draws atomically without allowing invented members or healing', () => {
    const old = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0,
    );
    old.members[0]!.hp -= 20;
    const snapshot = structuredClone(old);
    snapshot.machine!.x = 310;
    snapshot.members[0]!.hp -= 5;
    const next = changeHabitat(
      old,
      { action: 'draw', version: 0, offset: 0, state: snapshot },
      () => 0.5,
    );
    expect(next.machine!.x).toBe(310);
    expect(next.members).toHaveLength(2);
    expect(next.members[0]!.hp).toBe(old.members[0]!.hp - 5);
    const invalid = structuredClone(snapshot);
    invalid.members[0]!.hp += 100;
    expect(() =>
      changeHabitat(old, {
        action: 'draw',
        version: 0,
        offset: 0,
        state: invalid,
      }),
    ).toThrow();
    invalid.members.push(next.members[1]!);
    expect(() =>
      changeHabitat(old, {
        action: 'draw',
        version: 0,
        offset: 0,
        state: invalid,
      }),
    ).toThrow();
  });
  it('draws the rarer calculator, preserves it in saved state and keeps its normal hovering behavior', () => {
    let calculators = 0,
      sprouts = 0;
    for (let n = 0; n < 10000; n++) {
      const kind = chooseCompanion(() => (n + 0.5) / 10000);
      if (kind === 'calculator') calculators++;
      if (kind === 'sprout') sprouts++;
    }
    expect(calculators).toBeGreaterThan(0);
    expect(calculators).toBeLessThan(sprouts);
    const state = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0.99999,
    );
    expect(state.members[0]!.kind).toBe('calculator');
    world.load(state);
    advance(2500);
    const calculator = [...world['items'].values()].find(
      (item) => item.member?.kind === 'calculator',
    )!;
    const start = { x: calculator.body.x, y: calculator.body.y };
    advance(3000);
    expect(
      Math.hypot(calculator.body.x - start.x, calculator.body.y - start.y),
    ).toBeLessThan(1);
    expect(calculator.expression).toBe('unimpressed');
    expect(calculator.bubble).toBeUndefined();
    expect(world.capture()!.members[0]!.kind).toBe('calculator');
    const next = changeHabitat(
      world.capture()!,
      { action: 'draw', version: null, offset: 0 },
      () => 0.99999,
    );
    expect(
      next.members.filter((member) => member.kind === 'calculator'),
    ).toHaveLength(1);
  });
  it('does not break scenery on arrival and leaves fixed regular fragments after repeated hard impacts', () => {
    world.load(emptyHabitat());
    advance(1500);
    expect(
      world.capture()!.objects.every((o) => o.kind !== 'piece' && o.hp > 0),
    ).toBe(true);
    throwAtWall('house');
    let state = world.capture()!;
    expect(state.objects.find((o) => o.id === 'house')!.hp).toBeGreaterThan(0);
    expect(state.objects.find((o) => o.id === 'house')!.hp).toBeLessThan(
      objectHealth.house,
    );
    for (
      let i = 0;
      i < 38 && world.capture()!.objects.some((o) => o.id === 'house');
      i++
    )
      throwAtWall('house');
    state = world.capture()!;
    expect(state.objects.filter((o) => o.source === 'house')).toHaveLength(6);
    expect(
      state.objects
        .filter((o) => o.source === 'house')
        .every((o) => o.kind === 'piece'),
    ).toBe(true);
    advance(10000);
    expect(
      world.capture()!.objects.filter((o) => o.source === 'house'),
    ).toHaveLength(6);
  });
  it('destroys regular fragments without replacing them or reviving them on reload', () => {
    const state = emptyHabitat(),
      house = state.objects.find((o) => o.id === 'house')!;
    state.objects = state.objects.flatMap((o) =>
      o === house
        ? Array.from({ length: 6 }, (_, part) => ({
            ...house,
            id: `house-${part}`,
            kind: 'piece' as const,
            part,
            hp: objectHealth.fragment,
            x: 300 + part * 50,
            y: 700,
          }))
        : [o],
    );
    world.load(state);
    expect(entities.some((e) => e.id === 'house-0')).toBe(true);
    for (let n = 0; n < 12 && entities.some((e) => e.id === 'house-0'); n++)
      throwAtWall('house-0');
    expect(entities.some((e) => e.id === 'house-0')).toBe(false);
    const saved = world.capture()!;
    expect(saved.objects.find((o) => o.id === 'house-0')!.hp).toBe(0);
    expect(saved.objects.filter((o) => o.source === 'house')).toHaveLength(6);
    world.load(saved);
    expect(entities.some((e) => e.id === 'house-0')).toBe(false);
  });
  it('applies damage while held against a wall, and a broken suspended machine releases its remaining distinct companions', () => {
    const state = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0.2,
    );
    world.load(state);
    advance(900);
    const house = world.capture()!.objects.find((o) => o.id === 'house')!;
    world.down('house', (house.x / 1000) * 320, (house.y / 1000) * 280);
    clock += 16;
    world.move(70, 150);
    clock += 16;
    world.move(400, 150);
    expect(
      world.capture()!.objects.find((o) => o.id === 'house')!.hp,
    ).toBeLessThan(objectHealth.house);
    world.up(true);
    advance(500);
    const machine = world.capture()!.machine!;
    expect(machine.y).toBeLessThan(650);
    world.down('machine', (machine.x / 1000) * 320, (machine.y / 1000) * 280);
    for (let n = 0; n < 23 && entities.some((e) => e.type === 'machine'); n++) {
      clock += 16;
      world.move(100, 100);
      clock += 16;
      world.move(420, 100);
      advance(420);
    }
    expect(entities.some((e) => e.type === 'machine')).toBe(false);
    expect(world.capture()!.machine!.hp).toBe(0);
    expect(
      world.capture()!.objects.filter((o) => o.source === 'machine'),
    ).toHaveLength(8);
    const snapshot = world.capture()!,
      opened = changeHabitat(
        snapshot,
        { action: 'break-machine', version: 0, offset: 0, state: snapshot },
        () => 0.2,
      ),
      existing = new Set(snapshot.members.map((m) => m.id)),
      newMembers = opened.members.filter((m) => !existing.has(m.id));
    expect(newMembers).toHaveLength(4);
    expect(new Set(opened.members.map((m) => m.kind)).size).toBe(5);
    world.load(
      opened,
      newMembers.map((m) => m.id),
    );
    world.hatch(newMembers, true);
    advance(320);
    expect(entities.filter((e) => e.type === 'capsule')).toHaveLength(4);
    advance(1800);
    expect(entities.filter((e) => e.type === 'companion')).toHaveLength(5);
  });
  it('varies the water drop between hovering, flying and ground hops, with water particles on an impact', () => {
    world.dispose();
    const paths = vi.fn(),
      context = new Proxy<Record<string, unknown>>(
        {
          bezierCurveTo: paths,
          createRadialGradient: () => ({ addColorStop() {} }),
          createLinearGradient: () => ({ addColorStop() {} }),
        },
        {
          get(target, key) {
            if (!(key in target)) target[String(key)] = vi.fn();
            return target[String(key)];
          },
          set(target, key, value) {
            target[String(key)] = value;
            return true;
          },
        },
      ),
      observed = new Set<string>();
    world = new HabitatWorld(
      { clientWidth: 320, clientHeight: 280 } as HTMLElement,
      { style: {}, getContext: () => context } as unknown as HTMLCanvasElement,
      (v) => {
        entities = v;
        for (const e of v)
          if (e.member?.kind === 'sprout') observed.add(e.expression);
      },
      () => {},
      () => {},
      () => {},
    );
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.58),
      state = changeHabitat(
        emptyHabitat(),
        { action: 'draw', version: null, offset: 0 },
        () => 0,
      ),
      id = state.members[0]!.id;
    world.load(state);
    advance(4500);
    expect(observed.has('looking')).toBe(true);
    random.mockReturnValue(0.9);
    advance(18000);
    expect(observed.has('flying')).toBe(true);
    // Skip a special excursion, then select an ordinary ground hop.
    random.mockReturnValue(0.415);
    advance(18000);
    expect(entities.find((e) => e.id === id)!.expression).toBe('idle');
    const p = world.capture()!.members[0]!;
    world.down(id, (p.x / 1000) * 320, (p.y / 1000) * 280);
    clock += 16;
    world.move(70, 100);
    clock += 16;
    world.move(420, 100);
    advance(160);
    expect(paths).toHaveBeenCalled();
    expect(world.capture()!.members[0]!.hp).toBe(companionCatalog.sprout.hp);
  });
  it('gives ordinary companions distinct autonomous and interactive gestures without damaging the scene', () => {
    for (const [kind, expression] of [
      ['pudding', 'content'],
      ['ember', 'excited'],
      ['cloud', 'yawning'],
      ['pebble', 'determined'],
      ['tide', 'wink'],
      ['moss', 'content'],
      ['plum', 'shy'],
      ['comet', 'twinkle'],
      ['lantern', 'glowing'],
    ] as [CompanionKind, string][]) {
      const state = emptyHabitat(),
        id = crypto.randomUUID(),
        observed = new Set<string>();
      state.draws = 1;
      state.members = [
        { id, kind, hp: companionCatalog[kind].hp, x: 920, y: 850, angle: 0 },
      ];
      world.load(state);
      for (let t = 0; t < 15000; t += 80) {
        advance(80);
        observed.add(entities.find((e) => e.id === id)!.expression);
      }
      expect(
        kind === 'cloud'
          ? ['content', 'sleepy', 'yawning'].some((e) => observed.has(e))
          : observed.has(expression),
        kind + ' automatic gesture',
      ).toBe(true);
      world.nudge(id, 'Enter');
      expect(entities.find((e) => e.id === id)!.expression).toBe(expression);
      expect(world.capture()!.members[0]!.hp).toBe(companionCatalog[kind].hp);
      expect(world.capture()!.objects.every((o) => o.kind !== 'piece')).toBe(
        true,
      );
    }
  });
  it('hatches into a companion, allows a depleted ordinary one to disappear and never destroys the rare water drop', () => {
    let state: HabitatState = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0,
    );
    state = changeHabitat(
      state,
      { action: 'draw', version: 0, offset: 0 },
      () => 0.2,
    );
    const core = state.members[0]!,
      normal = state.members[1]!;
    normal.hp = 1;
    world.load(
      state,
      state.members.map((m) => m.id),
    );
    world.hatch(state.members);
    expect(entities.filter((e) => e.type === 'companion')).toHaveLength(0);
    advance(3400);
    expect(entities.filter((e) => e.type === 'companion')).toHaveLength(2);
    for (
      let i = 0;
      i < 4 && world.capture()!.members.find((m) => m.id === normal.id)!.hp;
      i++
    )
      throwAtWall(normal.id);
    expect(world.capture()!.members.find((m) => m.id === normal.id)!.hp).toBe(
      0,
    );
    expect(entities.some((e) => e.id === normal.id)).toBe(false);
    for (let i = 0; i < 12; i++) throwAtWall(core.id);
    expect(world.capture()!.members.find((m) => m.id === core.id)!.hp).toBe(
      companionCatalog.sprout.hp,
    );
    expect(entities.some((e) => e.id === core.id)).toBe(true);
  });
  it('publishes pickup and hurt speech to the UI, expires it, and keeps speech out of saved habitat data', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.25);
    const state = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0,
    );
    // Use a vulnerable species: the habitat's core sprout is intentionally invulnerable.
    state.members[0]!.kind = 'plum';
    state.members[0]!.hp = companionCatalog.plum.hp;
    world.load(state);
    advance(100);
    const member = world.capture()!.members[0]!;
    world.down(member.id, (member.x / 1000) * 320, (member.y / 1000) * 280);
    const grab = entities.find((e) => e.id === member.id)!.bubble;
    expect(grab).toBeTruthy();
    clock += 16;
    world.move(120, 100);
    clock += 16;
    world.move(420, 100);
    const hurt = entities.find((e) => e.id === member.id)!.bubble;
    expect(hurt).toBeTruthy();
    expect(hurt).not.toBe(grab);
    expect(world.capture()!.members[0]).not.toHaveProperty('bubble');
    advance(2700);
    expect(entities.find((e) => e.id === member.id)!.bubble).toBeUndefined();
    world.up(true);
  });
  it('does not produce hurt speech, particles or interruption for the protected core sprout', () => {
    const state = changeHabitat(
      emptyHabitat(),
      { action: 'draw', version: null, offset: 0 },
      () => 0,
    );
    world.load(state);
    advance(100);
    const leaf = [...world['items'].values()].find(
      (item) => item.member?.kind === 'sprout',
    )!;
    const before = {
      hp: leaf.member!.hp,
      expression: leaf.expression,
      lastHit: leaf.lastHit,
      hitUntil: leaf.hitUntil,
      particles: world['particles'].length,
    };
    world['damage'](leaf, 900, leaf.body);
    expect({
      hp: leaf.member!.hp,
      expression: leaf.expression,
      lastHit: leaf.lastHit,
      hitUntil: leaf.hitUntil,
      particles: world['particles'].length,
    }).toEqual(before);
    expect(leaf.bubble).toBeUndefined();
  });
});
