import { describe, expect, it } from 'vitest';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import { CombatFighter } from '../../apps/web/src/features/companions/combat/fighter';
import { MeteorStorms } from '../../apps/web/src/features/companions/combat/meteor-storm';
import {
  meteorAttributes,
  skillDamage,
} from '../../packages/contracts/src/entity-attributes';
const space = {
  width: 1000,
  height: 700,
  project: (p: { x: number; y: number }) => p,
};
const actor = (
  kind: Combatant['kind'],
  id: string,
  x: number,
  team: number,
): Combatant => ({ kind, id, x, y: 300, team, size: 50, vx: 0, vy: 0 });
function seeded() {
  let seed = 17;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function setup() {
  const life = new CombatVitality(),
    combat = new CompanionCombat(life),
    fire = actor('ember', 'fire', 200, 0),
    enemy = actor('plum', 'enemy', 500, 1),
    brain = new CombatFighter('ember', 0, () => 0.9),
    actors = [fire, enemy];
  actors.forEach((a) => life.ensure(a.id!, a.kind));
  const step = (now: number, dt = 0.016) => {
    brain.move(fire, actors, combat, now, dt, space);
    combat.step(dt, now, actors, [], () => 0.999, space);
  };
  return { life, combat, fire, enemy, actors, step };
}
describe('elemental ultimates', () => {
  it('allows knockback during meteor charging without cancelling its seal, while paralysis interrupts it', () => {
    const leaf = actor('sprout', 'leaf', 400, 0),
      enemy = actor('comet', 'enemy', 800, 1),
      combat = new CompanionCombat(),
      brain = new CombatFighter('sprout', 0, () => 0.9);
    expect(combat.request('meteorstorm', leaf, enemy, 0)).toBe(true);
    expect(
      combat.receiveImpact(
        leaf,
        { kind: 'laser', amount: 100, source: { x: 200, y: 300 }, force: 1000 },
        100,
      ),
    ).toBe(true);
    brain.move(leaf, [leaf, enemy], combat, 116, 0.016, space);
    expect(leaf.x).toBeGreaterThan(400);
    combat.step(0.016, 116, [leaf, enemy], [], () => 0.9, space);
    expect(combat.meteors.charging('leaf', 116)).toBe(true);
    expect(combat.meteors.circles[0]!.x).toBe(leaf.x);
    combat.step(0.016, 2100, [leaf, enemy], [], () => 0.9, space);
    expect(combat.meteors.meteors.length).toBeGreaterThan(0);
    expect(combat.paralyze(leaf, 2200)).toBe(true);
    expect(combat.meteors.circles).toHaveLength(0);
    expect(combat.meteors.meteors).toHaveLength(0);
    combat.stop();
  });
  it('rapidly closes to a clear gap, follows a moving enemy and applies sustained focused damage with revocable defense', () => {
    const { life, combat, fire, enemy, step } = setup();
    expect(combat.request('inferno', fire, enemy, 0)).toBe(true);
    expect(life.defense('fire', 0)).toBeCloseTo(0.16);
    expect(life.statuses.isInvulnerable('fire', 0)).toBe(false);
    for (let now = 16; now <= 200; now += 16) step(now);
    const state = combat.infernos.active[0]!;
    expect(state.phase).toBe('burning');
    expect(Math.hypot(fire.x - enemy.x, fire.y - enemy.y)).toBeGreaterThan(90);
    expect(Math.hypot(fire.x - enemy.x, fire.y - enemy.y)).toBeLessThan(103);
    const before = life.get('enemy')!.hp,
      from = state.lastTick;
    for (let now = 208; now <= 1200; now += 16) {
      enemy.y += 0.7;
      step(now);
    }
    expect(Math.hypot(fire.x - enemy.x, fire.y - enemy.y)).toBeGreaterThan(90);
    expect(Math.hypot(fire.x - enemy.x, fire.y - enemy.y)).toBeLessThan(103);
    expect(before - life.get('enemy')!.hp).toBeCloseTo(
      ((state.lastTick - from) / 1000) * skillDamage.inferno,
      5,
    );
    expect(
      life.apply('fire', { kind: 'laser', amount: 100 }, 1200),
    ).toBeCloseTo(16);
    for (let now = 1216; now < 5500; now += 16) step(now);
    expect(combat.infernos.active).toHaveLength(0);
    expect(life.defense('fire', 5000)).toBeCloseTo(0.8);
  });
  it('does not damage a protected enemy or keep its guard after a hold, missing target or ceasefire', () => {
    for (const interruption of ['held', 'missing', 'peace'] as const) {
      const { life, combat, fire, enemy, actors, step } = setup();
      life.statuses.grantInvulnerability('enemy', 'test', 2000);
      combat.request('inferno', fire, enemy, 0);
      for (let now = 16; now < 1000; now += 16) step(now);
      expect(life.get('enemy')!.hp).toBe(2500);
      expect(combat.takeImpulse('enemy')).toBeUndefined();
      expect(life.buffs.has('enemy', 'burning', 1000)).toBe(false);
      life.buffs.add('fire', 'verdant', 1000);
      if (interruption === 'held')
        combat.step(0.016, 1000, actors, [], () => 0.9, {
          ...space,
          held: 'fire',
        });
      else if (interruption === 'missing')
        combat.step(0.016, 1000, [fire], [], () => 0.9, space);
      else combat.beginAftermath(1000);
      expect(life.buffs.has('fire', 'inferno-guard', 1000)).toBe(false);
      expect(life.buffs.has('fire', 'verdant', 1000)).toBe(true);
      expect(life.defense('fire', 1000)).toBeCloseTo(0.4);
      combat.stop();
      expect(combat.infernos.active).toHaveLength(0);
    }
  });
  it('lets the single flame fade while immediately releasing defense and stopping sustained damage', () => {
    const { life, combat, fire, enemy, step } = setup();
    combat.request('inferno', fire, enemy, 0);
    for (let now = 16; now < 4200; now += 16) step(now);
    const finish = combat.infernos.active[0]!;
    expect(finish.phase).toBe('ending');
    expect(life.defense('fire', 4200)).toBeCloseTo(0.8);
    const hp = life.get('enemy')!.hp;
    for (let now = 4208; now < 4400; now += 16) step(now);
    expect(life.get('enemy')!.hp).toBe(hp);
    for (let now = 4400; now < 5000; now += 16) step(now);
    expect(combat.infernos.active).toHaveLength(0);
  });
  it('keeps the focused flame narrow instead of damaging everyone around the caster', () => {
    const { life, combat, fire, enemy, actors, step } = setup();
    combat.request('inferno', fire, enemy, 0);
    for (let now = 16; now <= 200; now += 16) step(now);
    const side = actor('plum', 'side', fire.x, 1);
    side.y = fire.y + 45;
    life.ensure('side', 'plum');
    actors.push(side);
    for (let now = 208; now <= 1000; now += 16) step(now);
    expect(life.get('enemy')!.hp).toBeLessThan(2500);
    expect(life.get('side')!.hp).toBe(2500);
    combat.stop();
  });
  it('never burns through a card that prevents its approach and clears the timed-out guard', () => {
    const { life, combat, fire, enemy, actors } = setup();
    const brain = new CombatFighter('ember', 0);
    combat.request('inferno', fire, enemy, 0);
    for (let now = 16; now < 1400; now += 16) {
      brain.move(fire, actors, combat, now, 0.016, {
        ...space,
        project: (p) => ({ x: Math.min(230, p.x), y: p.y }),
      });
      combat.step(0.016, now, actors, [], () => 0.999, space);
    }
    expect(life.get('enemy')!.hp).toBe(2500);
    expect(life.defense('fire', 1400)).toBeCloseTo(0.8);
    expect(combat.infernos.active).toHaveLength(0);
  });
  it('holds sprout during charge, then restores movement and keeps independent ultimates running', () => {
    const { combat, fire, enemy, actors } = setup();
    const leaf = actor('sprout', 'leaf', 300, 0),
      star = actor('comet', 'star', 700, 1);
    actors.push(leaf, star);
    expect(combat.request('meteorstorm', leaf, star, 0)).toBe(true);
    expect(combat.request('inferno', fire, enemy, 0)).toBe(true);
    expect(combat.request('nova', star, leaf, 0)).toBe(true);
    const brain = new CombatFighter('sprout', 0);
    leaf.vx = 500;
    brain.move(leaf, actors, combat, 1000, 0.016, space);
    expect(leaf.x).toBe(300);
    expect(leaf.vx).toBe(0);
    expect(combat.feedback('leaf', 1000)).toBe('happy');
    brain.move(
      leaf,
      actors,
      combat,
      meteorAttributes.charge + 100,
      0.016,
      space,
    );
    expect(leaf.x).not.toBe(300);
    expect(combat.isCasting('star', 2200)).toBe(true);
    expect(combat.isCasting('fire', 1000)).toBe(true);
    combat.stop();
  });
  it('emits many downward straight stars from all three edges, bounds live stars and lets the final volley finish naturally', () => {
    const storms = new MeteorStorms(),
      leaf = actor('sprout', 'leaf', 300, 0),
      random = seeded();
    storms.start(leaf, 0);
    storms.step(
      0,
      meteorAttributes.charge,
      [leaf],
      [],
      space,
      () => true,
      random,
      () => {},
    );
    const first = storms.meteors[0]!,
      before = { ...first };
    storms.step(
      0.016,
      meteorAttributes.charge + 16,
      [leaf],
      [],
      space,
      () => true,
      random,
      () => {},
    );
    expect(first.x - before.x).toBeCloseTo(first.vx * 0.016);
    expect(first.y - before.y).toBeCloseTo(first.vy * 0.016);
    let peak = 0,
      left = false,
      right = false,
      top = false;
    for (
      let now = meteorAttributes.charge + 32;
      now < meteorAttributes.charge + meteorAttributes.duration;
      now += 16
    ) {
      storms.step(
        0.016,
        now,
        [leaf],
        [],
        space,
        () => true,
        random,
        () => {},
      );
      peak = Math.max(peak, storms.meteors.length);
      for (const m of storms.meteors) {
        expect(m.vy).toBeGreaterThan(0);
        expect(m.trail).toHaveLength(2);
        if (m.start !== now) continue;
        left ||= m.x < 0;
        right ||= m.x > space.width;
        top ||= m.y < 20;
      }
      expect(storms.meteors.length).toBeLessThanOrEqual(
        meteorAttributes.maximum,
      );
    }
    expect(peak).toBeGreaterThan(45);
    expect(left && right && top).toBe(true);
    const end = meteorAttributes.charge + meteorAttributes.duration;
    storms.step(
      0.016,
      end,
      [leaf],
      [],
      space,
      () => true,
      random,
      () => {},
    );
    expect(storms.meteors.length).toBeGreaterThan(0);
    expect(storms.meteors.some((m) => m.end > end + 100)).toBe(true);
    expect(storms.circles[0]!.visualEnd).toBeGreaterThan(end + 100);
    for (let now = end + 16; now < end + 3000; now += 16)
      storms.step(
        0.016,
        now,
        [leaf],
        [],
        space,
        () => true,
        random,
        () => {},
      );
    expect(storms.meteors).toHaveLength(0);
    expect(storms.circles).toHaveLength(0);
  });
  it('uses shared 80-damage settlement once per swept meteor and pushes along its travel direction', () => {
    const { life, combat } = setup(),
      leaf = actor('sprout', 'leaf', 100, 0),
      target = actor('plum', 'target', 400, 1);
    target.y = 200;
    life.ensure('leaf', 'sprout');
    life.ensure('target', 'plum');
    combat.request('meteorstorm', leaf, target, 0);
    combat.meteors.meteors.push({
      x: 400,
      y: 100,
      vx: 0,
      vy: 2000,
      owner: 'leaf',
      team: 0,
      size: 40,
      start: 0,
      end: 1000,
      updated: 0,
      trail: [
        { x: 400, y: 100 },
        { x: 400, y: 100 },
      ],
    });
    combat.step(0.04, 40, [leaf, target], [], () => 0.99, space);
    expect(life.get('target')!.hp).toBe(2500 - 80);
    expect(combat.takeImpulse('target')!.y).toBeGreaterThan(0);
    combat.step(0.04, 80, [leaf, target], [], () => 0.99, space);
    expect(life.get('target')!.hp).toBe(2500 - 80);
    combat.beginAftermath(80);
    combat.stop();
    expect(combat.meteors.circles).toHaveLength(0);
  });
  it('lets remaining meteors move and fade during ceasefire without retaining the seal indefinitely', () => {
    const storms = new MeteorStorms(),
      leaf = actor('sprout', 'leaf', 300, 0);
    storms.start(leaf, 0);
    storms.step(
      0.016,
      2200,
      [leaf],
      [],
      space,
      () => true,
      seeded(),
      () => {},
    );
    const meteor = storms.meteors[0]!,
      previous = { x: meteor.x, y: meteor.y };
    storms.cease(2200);
    expect(storms.has('leaf', 2200)).toBe(false);
    storms.pruneVisual(2250);
    expect(meteor.x).toBeCloseTo(previous.x + meteor.vx * 0.05);
    expect(meteor.y).toBeCloseTo(previous.y + meteor.vy * 0.05);
    storms.pruneVisual(2600);
    expect(storms.circles).toHaveLength(0);
    expect(storms.meteors).toHaveLength(0);
    storms.clear();
  });
});
