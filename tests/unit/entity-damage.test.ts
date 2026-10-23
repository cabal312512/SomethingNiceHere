import { describe, expect, it, vi } from 'vitest';
import { EntityDamage } from '../../apps/web/src/features/entities/damage';
import { EntityBuffs } from '../../apps/web/src/features/entities/buffs';
import {
  companionAttributes,
  buffAttributes,
  impactDamage,
  objectHealth,
} from '../../packages/contracts/src/entity-attributes';
import {
  companionCatalog,
  habitatStateSchema,
  normalizeHabitatState,
  type HabitatState,
} from '../../packages/contracts/src/companions';
import { changeHabitat } from '../../packages/domain/src/companion-state';
import {
  CompanionCombat,
  type Combatant,
  type CombatObject,
} from '../../apps/web/src/features/companions/companion-combat';
import { ElectricBolts } from '../../apps/web/src/features/companions/combat/electric-bolts';
import { shieldTiming } from '../../apps/web/src/features/companions/combat/shields';
const actor = (
  kind: Combatant['kind'],
  x: number,
  team: number,
): Combatant => ({ kind, id: kind, x, y: 200, size: 50, vx: 0, vy: 0, team });
describe('one entity damage authority', () => {
  it('accepts scene-protected health hits while full immunity wins, then expires and clears each source independently', () => {
    const d = new EntityDamage();
    d.bind('actor', { hp: 100 }, { maxHp: 100 });
    d.statuses.grantHealthProtection('actor', 'scene', 1000);
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 100)).toEqual({
      accepted: true,
      damage: 0,
      mode: 'presentation',
    });
    d.statuses.grantInvulnerability('actor', 'shield', 300);
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 299).accepted).toBe(
      false,
    );
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 300).accepted).toBe(
      true,
    );
    d.statuses.grantInvulnerability('actor', 'story');
    d.statuses.revokeInvulnerability('actor', 'shield');
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 400).accepted).toBe(
      false,
    );
    d.statuses.revokeInvulnerability('actor', 'story');
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 400).mode).toBe(
      'presentation',
    );
    expect(d.get('actor')!.hp).toBe(100);
    d.step(1000);
    expect(d.settle('actor', { kind: 'laser', amount: 20 }, 1000).damage).toBe(
      20,
    );
    d.statuses.grantHealthProtection('actor', 'scene');
    d.forget('actor');
    expect(d.statuses.isInvulnerable('actor', 1001)).toBe(false);
    d.bind('actor', { hp: 0 }, { maxHp: 100 });
    d.statuses.grantHealthProtection('actor', 'scene');
    expect(
      d.settle('actor', { kind: 'laser', amount: 20 }, 1001).accepted,
    ).toBe(false);
  });
  it('distinguishes blocked hits, accumulated fractional damage, and authored presentation', () => {
    const d = new EntityDamage();
    d.bind('integer', { hp: 100 }, { maxHp: 100, integral: true });
    expect(d.settle('integer', { kind: 'collision', amount: 0.4 }, 0)).toEqual({
      accepted: true,
      damage: 0,
      mode: 'damage',
    });
    d.statuses.grantInvulnerability('integer', 'test');
    expect(d.settle('integer', { kind: 'collision', amount: 10 }, 1)).toEqual({
      accepted: false,
      damage: 0,
      mode: 'blocked',
    });
    d.enabled = false;
    expect(d.settle('integer', { kind: 'collision', amount: 10 }, 2)).toEqual({
      accepted: true,
      damage: 0,
      mode: 'presentation',
    });
    expect(d.get('integer')!.hp).toBe(100);
  });
  it('uses one species table, binds existing HP directly, and isolates worlds with equal local ids', () => {
    for (const kind of Object.keys(
      companionAttributes,
    ) as (keyof typeof companionAttributes)[])
      expect(companionCatalog[kind].hp).toBe(companionAttributes[kind].hp);
    const a = new EntityDamage(),
      b = new EntityDamage(),
      crate = { hp: 1000 };
    a.bind('crate', crate, { maxHp: 1000 });
    b.bind('crate', { hp: 1000 }, { maxHp: 1000 });
    a.apply('crate', { kind: 'laser', amount: 100 }, 0);
    expect(crate.hp).toBe(900);
    expect(b.get('crate')!.hp).toBe(1000);
    expect(a.bind('crate', crate, { maxHp: 1000 })).toBe(a.get('crate'));
  });
  it('combines temporary multipliers at hit time, clamps to [0.1,10], and leaves base stats unchanged', () => {
    const d = new EntityDamage();
    d.bind('unit', { hp: 10000 }, { maxHp: 10000, defense: 0.8 });
    d.buffs.add('unit', 'burning', 0);
    d.buffs.add('unit', 'verdant', 0);
    d.buffs.add('unit', 'electrified', 0);
    expect(d.defense('unit', 100)).toBeCloseTo(0.8 * 1.1 * 0.5 * 1.2);
    expect(d.apply('unit', { kind: 'laser', amount: 100 }, 100)).toBeCloseTo(
      52.8,
    );
    expect(d.defense('unit', 4000)).toBeCloseTo(0.8 * 1.1 * 1.2);
    expect(d.defense('unit', 5000)).toBeCloseTo(0.8 * 1.2);
    expect(d.defense('unit', 18000)).toBe(0.8);
    expect(d.get('unit')!.defense).toBe(0.8);
    d.bind('low', { hp: 1000 }, { maxHp: 1000, defense: 0.1 });
    d.buffs.add('low', 'verdant', 0);
    d.bind('high', { hp: 1000 }, { maxHp: 1000, defense: 10 });
    d.buffs.add('high', 'electrified', 0);
    expect(d.defense('low', 1)).toBe(0.1);
    expect(d.defense('high', 1)).toBe(10);
  });
  it('integrates burn damage through expiry and changing defense, independent of frame rate or integer persistence', () => {
    for (const step of [8, 16, 33, 137, 5000])
      for (const integral of [false, true]) {
        const d = new EntityDamage();
        d.bind(
          'unit',
          { hp: 1000 },
          { maxHp: 1000, defense: 1, kind: undefined, integral: integral },
        );
        d.buffs.add('unit', 'burning', 0);
        d.buffs.add('unit', 'verdant', 0);
        for (let t = 0; t < 5000; t += step) d.step(t);
        d.step(5000);
        const expected = 18 * 1.1 * (3.5 * 0.5 + 1);
        expect(1000 - d.get('unit')!.hp).toBeCloseTo(
          integral ? Math.floor(expected) : expected,
          8,
        );
        const hp = d.get('unit')!.hp;
        d.step(30000);
        expect(d.get('unit')!.hp).toBe(hp);
      }
  });
  it('refreshes a burn without adding a second stack or dropping pending damage', () => {
    const d = new EntityDamage();
    d.bind('unit', { hp: 1000 }, { maxHp: 1000 });
    d.buffs.add('unit', 'burning', 0);
    d.step(1000);
    expect(d.buffs.tryBurn('unit', 1000, 1, () => 0)).toBe(true);
    d.step(6000);
    expect(1000 - d.get('unit')!.hp).toBeCloseTo(18 * 5.5 * 1.1);
    expect(
      d.buffs.active('unit', 2000).filter((b) => b.kind === 'burning'),
    ).toHaveLength(0);
  });
  it('keeps invulnerability independent of defense and skips life settlement in presentation-only mode', () => {
    const d = new EntityDamage();
    d.ensure('sprout', 'sprout');
    d.buffs.add('sprout', 'burning', 0);
    d.statuses.grantInvulnerability('sprout', 'scene', 1000);
    d.step(1000);
    expect(d.get('sprout')!.hp).toBe(companionAttributes.sprout.hp);
    d.step(2000);
    expect(d.get('sprout')!.hp).toBeLessThan(companionAttributes.sprout.hp);
    d.enabled = false;
    const hp = d.get('sprout')!.hp;
    d.step(10000);
    expect(d.get('sprout')!.hp).toBe(hp);
    expect(d.buffs.has('sprout', 'burning', 10000)).toBe(false);
    d.clear();
    expect(d.get('sprout')).toBeUndefined();
    expect(d.buffs.electric).toHaveLength(0);
  });
  it('uses the same collision rule across scales, with light debris unable to act like a heavy projectile', () => {
    expect(impactDamage(150, 'companion', { scale: 0.5 })).toBeCloseTo(
      impactDamage(300, 'companion'),
    );
    expect(
      impactDamage(1000, 'companion', { sourceMass: 0.01, targetMass: 100 }),
    ).toBe(0);
    expect(
      impactDamage(1000, 'companion', { sourceMass: 100, targetMass: 100 }),
    ).toBeGreaterThan(0);
    expect(impactDamage(100, 'wood')).toBe(0);
  });
});
describe('buff application at accepted skill hits', () => {
  it('blocks all negative feedback and knockback under invulnerability while preserving performance hits', () => {
    for (const mode of [
      'invulnerable',
      'shield',
      'prism',
      'disabled',
      'visual',
    ] as const) {
      const d =
        mode === 'visual' ? undefined : new EntityDamage(mode !== 'disabled');
      const c = new CompanionCombat(d),
        target = actor('calculator', 200, 1);
      d?.ensure(target.kind, target.kind);
      if (mode === 'invulnerable')
        d!.statuses.grantInvulnerability(target.kind, 'scene');
      if (mode === 'shield') c.shields.grant(target, target, 0);
      if (mode === 'prism') c.prisms.grant(target, 0);
      // Force a burn roll to succeed if this incorrectly reaches the post-hit path.
      c.step(0, 0, [target], [], () => 0);
      const accepted = c.receiveImpact(
        target,
        { kind: 'flame', amount: 100, force: 120, source: { x: 100, y: 200 } },
        100,
      );
      const presentation = mode === 'disabled' || mode === 'visual';
      expect(accepted).toBe(presentation);
      expect(c.flashUntil(target.kind) > 100).toBe(presentation);
      expect(c.buffs.has(target.kind, 'burning', 100)).toBe(presentation);
      expect(!!c.takeImpulse(target.kind)).toBe(presentation);
      expect(d?.get(target.kind)?.hp ?? companionAttributes.calculator.hp).toBe(
        companionAttributes.calculator.hp,
      );
      c.stop();
    }
  });
  it('routes existing burn and physical damage through both shield policies, including a frame crossing expiry', () => {
    for (const kind of ['shield', 'prism'] as const) {
      const d = new EntityDamage(),
        c = new CompanionCombat(d);
      const leaf = actor('sprout', 100, 0),
        target = actor(kind === 'shield' ? 'comet' : 'calculator', 200, 0);
      d.ensure(target.kind, target.kind);
      d.apply(target.kind, { kind: 'collision', amount: 1000 }, 0);
      const before = d.get(target.kind)!.hp;
      d.buffs.add(target.kind, 'burning', 0);
      c.request(kind, kind === 'shield' ? leaf : target, target, 0);
      expect(
        d.apply(target.kind, { kind: 'collision', amount: 500 }, 100),
      ).toBe(0);
      c.step(0.016, 5000, [leaf, target], []);
      const base = companionAttributes[target.kind].defense;
      const expected =
        kind === 'shield'
          ? before + 312 - 18 * 1.1 * base * 0.5 * 1.9
          : before - 18 * 1.1 * base * 1.1;
      expect(d.get(target.kind)!.hp).toBeCloseTo(expected, 7);
      c.stop();
    }
  });
  it('grants post-shield protection exactly on expiry, ends healing, then returns to base defense', () => {
    const d = new EntityDamage(),
      c = new CompanionCombat(d),
      leaf = actor('sprout', 100, 0),
      fire = actor('ember', 200, 0);
    d.ensure('ember', 'ember');
    d.apply('ember', { kind: 'laser', amount: 1000 }, 0);
    c.request('shield', leaf, fire, 0);
    c.step(0.016, shieldTiming.duration, [leaf, fire], []);
    expect(d.buffs.has('ember', 'verdant', 2600)).toBe(true);
    expect(d.defense('ember', 2600)).toBeCloseTo(
      companionAttributes.ember.defense * 0.5,
    );
    const hp = d.get('ember')!.hp;
    c.step(0.016, 3000, [leaf, fire], []);
    expect(d.get('ember')!.hp).toBe(hp);
    c.step(0.016, 6200, [leaf, fire], []);
    expect(d.defense('ember', 6200)).toBe(companionAttributes.ember.defense);
    c.stop();
  });
  it('rolls electricity only at accepted impact, owns its visual in buffs, and leaves a long nonvisual vulnerability', () => {
    const d = new EntityDamage();
    d.bind('target', { hp: 1000 }, { maxHp: 1000 });
    const shots = new ElectricBolts(d.buffs),
      random = vi.fn(() => 0.04);
    shots.launch({ x: 0, y: 0 }, { x: 100, y: 0 }, 50, 0, undefined, {
      shockProbability: 0.05,
      random,
    });
    expect(random).not.toHaveBeenCalled();
    shots.step(
      0.04,
      1,
      () => ({ x: 100, y: 0, entity: 'target' }),
      () => false,
    );
    expect(random).not.toHaveBeenCalled();
    expect(d.buffs.has('target', 'electrified', 1)).toBe(false);
    shots.launch({ x: 0, y: 0 }, { x: 100, y: 0 }, 50, 10, undefined, {
      shockProbability: 0.05,
      random,
    });
    shots.step(
      0.04,
      11,
      () => ({ x: 100, y: 0, entity: 'target' }),
      () => true,
    );
    expect(random).toHaveBeenCalledTimes(1);
    expect(d.defense('target', 11)).toBe(1.2);
    expect(shots.shocks).toBe(d.buffs.electric);
    shots.clear();
    expect(d.buffs.has('target', 'electrified', 100)).toBe(true);
    d.step(1200);
    expect(d.buffs.electric).toHaveLength(0);
    expect(d.defense('target', 1200)).toBe(1.2);
    d.step(19000);
    expect(d.defense('target', 19000)).toBe(1);
  });
  it('can damage a neutral destructible crate and block the laser before it reaches the character behind it', () => {
    const d = new EntityDamage(),
      c = new CompanionCombat(d),
      star = actor('comet', 100, 0),
      target = actor('sprout', 700, 1);
    const crate: CombatObject = {
      id: 'crate',
      x: 400,
      y: 200,
      size: 80,
      vx: 0,
      vy: 0,
      team: -1,
      neutral: true,
    };
    const backing = { hp: 500 };
    d.bind('crate', backing, { maxHp: 500 });
    d.ensure('sprout', 'sprout');
    c.request('laser', star, target, 0);
    c.step(0.016, 600, [star, target], [], () => 0.5, {
      width: 1000,
      height: 700,
      objects: [crate],
    });
    expect(backing.hp).toBeLessThan(500);
    expect(d.get('sprout')!.hp).toBe(companionAttributes.sprout.hp);
    expect(c.attacks[0]!.kind).toBe('laser');
    d.apply('crate', { kind: 'laser', amount: 10000 }, 700);
    c.step(0.016, 1000, [star, target], [], () => 0.5, {
      width: 1000,
      height: 700,
      objects: [crate],
    });
    expect(d.get('sprout')!.hp).toBeLessThan(companionAttributes.sprout.hp);
    c.stop();
  });
  it('keeps burn chance defined per contact second instead of per rendered frame', () => {
    const b = new EntityBuffs();
    expect(
      b.tryBurn(
        'a',
        0,
        1,
        () => 1 - Math.exp(-buffAttributes.burning.chancePerSecond) - 0.00001,
      ),
    ).toBe(true);
    expect(b.tryBurn('b', 0, 0.001, () => 0.001)).toBe(false);
  });
});
describe('versioned shared-health persistence', () => {
  const legacy = (): HabitatState => ({
    generation: crypto.randomUUID(),
    draws: 2,
    vitalityVersion: 2,
    members: [
      {
        id: crypto.randomUUID(),
        kind: 'pudding',
        hp: 340,
        x: 300,
        y: 700,
        angle: 0,
      },
      {
        id: crypto.randomUUID(),
        kind: 'sprout',
        hp: 100000,
        x: 400,
        y: 700,
        angle: 0,
      },
    ],
    objects: [
      {
        id: 'house',
        kind: 'house',
        source: 'house',
        part: 0,
        hp: 120,
        x: 400,
        y: 900,
        angle: 0,
      },
      {
        id: 'tree',
        kind: 'tree',
        source: 'tree',
        part: 0,
        hp: 220,
        x: 700,
        y: 850,
        angle: 0,
      },
      {
        id: 'flower',
        kind: 'flower',
        source: 'flower',
        part: 0,
        hp: 180,
        x: 600,
        y: 900,
        angle: 0,
      },
    ],
    machine: { hp: 220, x: 240, y: 280, angle: 0 },
  });
  it('migrates companions, props and machine proportionally once, preserving deaths and protection', () => {
    const old = legacy();
    expect(habitatStateSchema.safeParse(old).success).toBe(true);
    const next = normalizeHabitatState(old);
    expect(next.members.map((m) => m.hp)).toEqual([
      1300,
      companionAttributes.sprout.hp,
    ]);
    expect(next.objects[0]!.hp).toBe(objectHealth.house / 2);
    expect(next.machine!.hp).toBe(objectHealth.machine / 2);
    expect(next.vitalityVersion).toBe(6);
    expect(habitatStateSchema.safeParse(next).success).toBe(true);
    expect(normalizeHabitatState(next)).toEqual(next);
    old.members[0]!.hp = 0;
    expect(normalizeHabitatState(old).members[0]!.hp).toBe(0);
  });
  it('rebases v3 saved health after balance changes without rescaling current props or reviving deaths', () => {
    const old = normalizeHabitatState(legacy());
    old.vitalityVersion = 3;
    old.members = [
      { ...old.members[0]!, kind: 'cloud', hp: 3400 },
      { ...old.members[1]!, kind: 'sprout', hp: 3200 },
      { ...old.members[0]!, id: crypto.randomUUID(), kind: 'comet', hp: 1500 },
      {
        ...old.members[0]!,
        id: crypto.randomUUID(),
        kind: 'calculator',
        hp: 0,
      },
    ];
    old.draws = 4;
    expect(habitatStateSchema.safeParse(old).success).toBe(true);
    const next = normalizeHabitatState(old);
    expect(next.members.map((m) => m.hp)).toEqual([12000, 3500, 1400, 0]);
    expect(next.objects).toEqual(old.objects);
    expect(next.machine).toEqual(old.machine);
    expect(habitatStateSchema.safeParse(next).success).toBe(true);
    expect(normalizeHabitatState(next)).toEqual(next);
    expect(
      changeHabitat(old, {
        action: 'sync',
        version: 0,
        offset: 0,
        state: next,
      }),
    ).toEqual(next);
  });
  it('rebases v5 comet HP proportionally without restoring already destroyed fragments', () => {
    const old = normalizeHabitatState(legacy());
    old.vitalityVersion = 5;
    old.members[0] = { ...old.members[0]!, kind: 'comet', hp: 1000 };
    old.objects.push({
      id: 'destroyed-piece',
      kind: 'piece',
      source: 'house',
      part: 0,
      hp: 0,
      x: 500,
      y: 800,
      angle: 0,
    });
    const next = normalizeHabitatState(old);
    expect(next.members[0]!.hp).toBe(1400);
    expect(next.objects.at(-1)!.hp).toBe(0);
    expect(normalizeHabitatState(next)).toEqual(next);
    old.members[0]!.hp = 0;
    expect(normalizeHabitatState(old).members[0]!.hp).toBe(0);
  });
  it('compares synchronized data in the same version and still rejects healing or a forged health scale', () => {
    const old = legacy(),
      next = normalizeHabitatState(old);
    expect(
      changeHabitat(old, {
        action: 'sync',
        version: 0,
        offset: 0,
        state: next,
      }),
    ).toEqual(next);
    next.members[0]!.hp++;
    expect(() =>
      changeHabitat(old, {
        action: 'sync',
        version: 0,
        offset: 0,
        state: next,
      }),
    ).toThrow();
    const forged = legacy();
    forged.members[0]!.hp = 2000;
    expect(habitatStateSchema.safeParse(forged).success).toBe(false);
  });
});
