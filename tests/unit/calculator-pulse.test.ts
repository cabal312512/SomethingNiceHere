import { describe, expect, it } from 'vitest';
import {
  CalculatorPulses,
  type CalculatorPulseWave,
} from '../../apps/web/src/features/companions/combat/calculator-pulse';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import { CombatSession } from '../../apps/web/src/features/companions/combat/session';
const space = {
  width: 1200,
  height: 800,
  project: (p: { x: number; y: number }) => p,
};
const actor = (
  kind: Combatant['kind'],
  id: string,
  team: number,
  x: number,
  y: number,
): Combatant => ({ kind, id, team, x, y, size: 50, vx: 0, vy: 0 });
const calculator = () => actor('calculator', 'calculator', 0, 260, 220);
describe('calculator accelerating blue pulses', () => {
  it('emits seven increasingly wide and fast fronts at shorter intervals, with the final wave reaching every screen corner once', () => {
    const pulses = new CalculatorPulses(),
      owner = calculator(),
      waves: CalculatorPulseWave[] = [],
      hits = new Map<string, number>();
    const targets = [
      [0, 0],
      [1200, 0],
      [0, 800],
      [1200, 800],
    ].map(([x, y], n) => actor('plum', `target${n}`, 1, x!, y!));
    pulses.start(owner, 0);
    for (let now = 0; now <= 9000; now += 16) {
      pulses.step(
        now,
        [owner, ...targets],
        targets,
        space,
        () => true,
        (target, wave) => {
          if (wave.final) hits.set(target.id!, (hits.get(target.id!) ?? 0) + 1);
        },
      );
      for (const wave of pulses.waves)
        if (!waves.includes(wave)) waves.push(wave);
    }
    expect(waves).toHaveLength(7);
    for (let n = 1; n < waves.length; n++) {
      expect(waves[n]!.radius).toBeGreaterThan(waves[n - 1]!.radius);
      expect(waves[n]!.speed).toBeGreaterThan(waves[n - 1]!.speed);
      if (n >= 2)
        expect(waves[n]!.start - waves[n - 1]!.start).toBeLessThan(
          waves[n - 1]!.start - waves[n - 2]!.start,
        );
    }
    for (const target of targets) expect(hits.get(target.id!)).toBe(1);
    expect(pulses.casts).toHaveLength(0);
    expect(pulses.waves).toHaveLength(0);
  });
  it('guarantees paralysis on final contact even against HP immunity, while shields reject it', () => {
    for (const protection of ['none', 'invulnerable', 'shield'] as const) {
      const health = new CombatVitality(),
        combat = new CompanionCombat(health),
        owner = calculator(),
        target = actor('plum', 'target', 1, 1180, 780);
      health.ensure('calculator', 'calculator');
      health.ensure('target', 'plum');
      if (protection === 'invulnerable')
        health.statuses.grantInvulnerability('target', 'test', 10000);
      if (protection === 'shield') combat.prisms.grant(target, 0);
      expect(combat.request('pulse', owner, target, 0)).toBe(true);
      let finalHit = false;
      for (let now = 0; now < 8000; now += 16) {
        // Refresh the finite shield deliberately so this case covers final-wave rejection.
        if (protection === 'shield' && now % 800 === 0)
          combat.prisms.grant(target, now);
        combat.step(0.016, now, [owner, target], [], () => 0.999, space);
        if (combat.buffs.has('target', 'paralyzed', now)) {
          finalHit = true;
          expect(combat.feedback('target', now)).toBe('hurt');
          expect(health.defense('target', now)).toBeCloseTo(1);
          expect(combat.buffs.has('target', 'electrified', now)).toBe(false);
          expect(target.vx).toBeGreaterThan(target.size * 12);
          expect(target.vy).toBeLessThanOrEqual(-target.size * 8);
          expect(combat.takeImpulse('target')).toBeUndefined();
          break;
        }
      }
      expect(finalHit).toBe(protection !== 'shield');
      if (protection !== 'none') {
        expect(health.get('target')!.hp).toBe(2500);
        expect(combat.buffs.electric).toHaveLength(0);
        expect(combat.takeImpulse('target')).toBeUndefined();
      }
      combat.stop();
    }
  });
  it('cancels pending waves and all future hits on grab, ceasefire, missing owner or disposal', () => {
    for (const reason of ['held', 'missing', 'cease'] as const) {
      const pulses = new CalculatorPulses(),
        owner = calculator();
      pulses.start(owner, 0);
      pulses.step(
        656,
        [owner],
        [],
        space,
        () => true,
        () => {},
      );
      expect(pulses.waves).toHaveLength(1);
      let hits = 0;
      const target = actor('plum', 'target', 1, 300, 250);
      if (reason === 'cease') pulses.cease(670);
      pulses.step(
        672,
        reason === 'missing' ? [] : [owner],
        [target],
        { ...space, held: reason === 'held' ? owner.id : undefined },
        () => true,
        () => hits++,
      );
      expect(pulses.casts).toHaveLength(0);
      expect(hits).toBe(0);
      pulses.pruneVisual(1100);
      expect(pulses.waves).toHaveLength(0);
      pulses.clear();
    }
  });
  it('allows an ordinary calculator to select pulses alongside independent comet and sprout skills, while replicas cannot cast it', () => {
    const session = new CombatSession(),
      owner = calculator(),
      star = actor('comet', 'star', 1, 750, 550),
      leaf = actor('sprout', 'leaf', 1, 900, 500);
    let pulse = false,
      meteor = false,
      nova = false;
    for (let now = 0; now < 65000; now += 32) {
      session.step([owner, star, leaf], now, 0.032, space, [], () => 0.4);
      pulse ||= session.combat.pulses.casts.length > 0;
      meteor ||= session.combat.meteors.circles.length > 0;
      nova ||=
        session.combat.auras.some((a) => a.kind === 'nova') ||
        session.combat.dashes.active.some((a) => a.combo);
    }
    expect(pulse && meteor && nova).toBe(true);
    const copy = { ...owner, id: 'copy', decoyOf: 'calculator' };
    expect(session.combat.request('pulse', copy, star, 70000)).toBe(false);
    session.stop();
    expect(session.combat.pulses.waves).toHaveLength(0);
  });
});
