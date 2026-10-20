import { describe, expect, it } from 'vitest';
import { companionDefense } from '../../packages/contracts/src/companions';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import {
  shieldHealing,
  shieldTiming,
} from '../../apps/web/src/features/companions/combat/shields';
import { skillDamage } from '../../apps/web/src/features/companions/combat/battle-attributes';
import { CombatAftermath } from '../../apps/web/src/features/companions/combat/aftermath';
import { CombatSession } from '../../apps/web/src/features/companions/combat/session';
const actor = (kind: Combatant['kind'], x: number, team = 0): Combatant => ({
  id: kind,
  kind,
  x,
  y: 260,
  size: 50,
  vx: 0,
  vy: 0,
  team,
});
const screen = { width: 1200, height: 800 };
describe('species defense and continuous verdant regeneration', () => {
  it('applies species defense to skill and collision damage while invulnerability remains revocable', () => {
    for (const defense of Object.values(companionDefense)) {
      expect(defense).toBeGreaterThan(0);
      expect(defense).toBeLessThanOrEqual(10);
    }
    const life = new CombatVitality();
    life.ensure('calculator', 'calculator');
    expect(life.apply('calculator', { kind: 'laser', amount: 100 }, 0)).toBe(
      50,
    );
    expect(
      life.apply('calculator', { kind: 'collision', amount: 100 }, 1),
    ).toBe(50);
    life.statuses.grantInvulnerability('calculator', 'test', 100);
    expect(life.apply('calculator', { kind: 'death-wave' }, 99)).toBe(0);
    expect(life.apply('calculator', { kind: 'laser', amount: 100 }, 100)).toBe(
      50,
    );
    life.ensure('plum', 'plum');
    expect(life.apply('plum', { kind: 'laser', amount: 100 }, 101)).toBe(100);
  });
  it('integrates the full active interval even when the final frame crosses expiry, independent of frame rate', () => {
    for (const interval of [8, 16, 33, 137]) {
      const life = new CombatVitality(),
        combat = new CompanionCombat(life);
      const leaf = actor('sprout', 100),
        target = actor('ember', 200);
      life.ensure('ember', 'ember');
      life.apply('ember', { kind: 'collision', amount: 1000 }, 0);
      const before = life.get('ember')!.hp;
      combat.request('shield', leaf, target, 0);
      for (let now = 0; now < 3000; now += interval)
        combat.step(interval / 1000, now, [leaf, target], []);
      expect(life.get('ember')!.hp - before).toBeCloseTo(
        (shieldHealing.perSecond * shieldTiming.duration) / 1000,
        7,
      );
      const after = life.get('ember')!.hp;
      combat.step(0.016, 6000, [leaf, target], []);
      expect(life.get('ember')!.hp).toBe(after);
      combat.stop();
    }
  });
  it('never exceeds max health or resurrects a dead actor and stops healing on shield removal', () => {
    const life = new CombatVitality(),
      combat = new CompanionCombat(life);
    const leaf = actor('sprout', 100);
    life.ensure('sprout', 'sprout');
    expect(life.heal('sprout', 9999)).toBe(0);
    life.apply('sprout', { kind: 'collision', amount: 1000 }, 0);
    combat.request('shield', leaf, leaf, 0);
    combat.step(0.016, 500, [leaf], []);
    combat.shields.clear();
    const hp = life.get('sprout')!.hp;
    combat.step(0.016, 1000, [leaf], []);
    expect(life.get('sprout')!.hp).toBe(hp);
    life.apply('sprout', { kind: 'collision', amount: 1e6 }, 1001);
    expect(life.heal('sprout', 9999)).toBe(0);
    life.enabled = false;
    expect(life.heal('sprout', 9999)).toBe(0);
    combat.stop();
  });
});
describe('calculator death and finite battle aftermath', () => {
  it('spreads a blue full-screen wave, hitting each enemy once with high defended damage and knockback', () => {
    const life = new CombatVitality(),
      combat = new CompanionCombat(life);
    const calc = actor('calculator', 100, 1),
      near = actor('comet', 220),
      far = actor('cloud', 1150);
    const ally = { ...actor('calculator', 300, 1), id: 'ally' };
    for (const a of [calc, near, far, ally]) life.ensure(a.id!, a.kind);
    const beforeNear = life.get('comet')!.hp,
      beforeFar = life.get('cloud')!.hp;
    combat.detonateCalculator(
      calc,
      0,
      [calc, near, far, ally],
      screen,
      [],
      () => 0.5,
    );
    expect(combat.waves[0]!.kind).toBe('calculator-death');
    expect(combat.waves[0]!.radius).toBeGreaterThan(1100);
    combat.beginAftermath(0);
    expect(combat.receiveImpact(near, { kind: 'laser' }, 1)).toBe(false);
    combat.stepAftermath(20, [near, far, ally], [], () => 0.5);
    expect(life.get('comet')!.hp).toBe(beforeNear);
    let nearPushes = 0,
      farPushes = 0;
    for (let now = 40; now <= 1800; now += 20) {
      combat.stepAftermath(now, [near, far, ally], [], () => 0.5);
      if (combat.takeImpulse('comet')) nearPushes++;
      if (combat.takeImpulse('cloud')) farPushes++;
    }
    expect(beforeNear - life.get('comet')!.hp).toBe(
      skillDamage['death-wave'] * companionDefense.comet,
    );
    expect(beforeFar - life.get('cloud')!.hp).toBe(
      skillDamage['death-wave'] * companionDefense.cloud,
    );
    expect(life.get('ally')!.hp).toBe(life.get('ally')!.maxHp);
    expect(nearPushes).toBe(1);
    expect(farPushes).toBe(1);
    expect(combat.waves).toHaveLength(0);
    combat.stop();
  });
  it('honors shields and independent invulnerability during the final wave', () => {
    const life = new CombatVitality(),
      combat = new CompanionCombat(life);
    const calc = actor('calculator', 100, 1),
      leaf = actor('sprout', 220),
      star = actor('comet', 230);
    for (const a of [calc, leaf, star]) life.ensure(a.id!, a.kind);
    life.statuses.grantInvulnerability('sprout', 'home');
    combat.shields.grant(leaf, star, 0);
    combat.detonateCalculator(
      calc,
      0,
      [calc, leaf, star],
      screen,
      [],
      () => 0.5,
    );
    combat.beginAftermath(0);
    combat.stepAftermath(300, [leaf, star], [], () => 0.5);
    expect(life.get('sprout')!.hp).toBe(life.get('sprout')!.maxHp);
    expect(life.get('comet')!.hp).toBe(life.get('comet')!.maxHp);
    expect(combat.takeImpulse('comet')).toBeUndefined();
    combat.stop();
  });
  it('retains existing attacks without allowing new attacks, then releases all tail resources', () => {
    const session = new CombatSession(),
      tail = new CombatAftermath();
    const leaf = actor('sprout', 100),
      star = actor('comet', 500, 1);
    session.combat.request('water', leaf, star, 0);
    const shots = session.combat.attacks.length;
    tail.retain(session, 100);
    expect(session.combat.attacks).toHaveLength(shots);
    expect(session.combat.request('laser', star, leaf, 101)).toBe(false);
    tail.step([leaf, star], 400, [], () => 0.5);
    expect(tail.active).toBe(true);
    tail.step([leaf, star], 800, [], () => 0.5);
    expect(tail.active).toBe(false);
    expect(session.combat.attacks).toHaveLength(0);
    tail.clear();
  });
});
