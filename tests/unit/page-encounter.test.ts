import { describe, expect, it } from 'vitest';
import {
  battleAttributes,
  collisionDamage,
} from '../../apps/web/src/features/companions/combat/battle-attributes';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatSession } from '../../apps/web/src/features/companions/combat/session';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { WorkshopCompanionRoster } from '../../apps/web/src/features/game/workshop-companion-roster';
import { outsideScenes } from '../../apps/web/src/features/companions/page-companions/obstacles';

const actor = (
  kind: Combatant['kind'],
  x: number,
  team: number,
): Combatant => ({ kind, id: kind, x, y: 200, vx: 0, vy: 0, size: 50, team });
const advance = (w: PageCompanionWorld, ms: number) => {
  for (let t = 0; t < ms; t += 16) w.step(0.016);
};
describe('optional encounter vitality', () => {
  it('keeps global battle attributes separate from local health and revocable invulnerability', () => {
    const a = new CombatVitality(),
      b = new CombatVitality();
    a.ensure('sprout', 'sprout');
    b.ensure('sprout', 'sprout');
    expect(battleAttributes.cloud.hp).toBeGreaterThan(
      Math.max(
        ...Object.entries(battleAttributes)
          .filter(([k]) => k !== 'cloud')
          .map(([, v]) => v.hp),
      ),
    );
    a.statuses.grantInvulnerability('sprout', 'story', 500);
    expect(a.apply('sprout', { kind: 'seeker' }, 100)).toBe(0);
    expect(a.apply('sprout', { kind: 'collision', amount: 300 }, 100)).toBe(0);
    expect(a.get('sprout')!.hp).toBe(battleAttributes.sprout.hp);
    a.apply('sprout', { kind: 'seeker' }, 500);
    expect(a.get('sprout')!.hp).toBeLessThan(b.get('sprout')!.hp);
    a.enabled = false;
    expect(a.apply('sprout', { kind: 'seeker' }, 600)).toBe(0);
    a.enabled = true;
    a.apply('sprout', { kind: 'collision', amount: 1e6 }, 700);
    expect(a.alive('sprout')).toBe(false);
    a.forget('sprout');
    expect(a.ensure('sprout', 'sprout').hp).toBe(battleAttributes.sprout.hp);
    expect(
      collisionDamage(500, { threshold: 210, factor: 0.085, min: 10, max: 76 }),
    ).toBeCloseTo(24.65);
  });
  it('settles flame by elapsed time, and shields block both health loss and impulses', () => {
    const run = (fps: number) => {
      const life = new CombatVitality(),
        combat = new CompanionCombat(life),
        fire = actor('ember', 200, 0),
        calc = actor('calculator', 280, 1);
      life.ensure('calculator', 'calculator');
      combat.request('flame', fire, calc, 0);
      for (let n = 0; n < fps; n++)
        combat.step(1 / fps, (n * 1000) / fps, [fire, calc], [], () => 0.9);
      const lost = life.get('calculator')!.maxHp - life.get('calculator')!.hp;
      combat.stop();
      return lost;
    };
    expect(Math.abs(run(60) - run(120))).toBeLessThan(1.3);
    const life = new CombatVitality(),
      combat = new CompanionCombat(life),
      fire = actor('ember', 200, 0),
      calc = actor('calculator', 280, 1);
    life.ensure('calculator', 'calculator');
    combat.prisms.grant(calc, 0);
    combat.request('flame', fire, calc, 0);
    combat.step(0.016, 100, [fire, calc], [], () => 0.9);
    expect(life.get('calculator')!.hp).toBe(battleAttributes.calculator.hp);
    expect(combat.takeImpulse('calculator')).toBeUndefined();
    expect(
      combat.receiveImpact(
        calc,
        { kind: 'collision', amount: 400, source: fire, force: 500 },
        100,
      ),
    ).toBe(false);
    expect(life.get('calculator')!.hp).toBe(battleAttributes.calculator.hp);
    combat.prisms.clear();
    expect(
      combat.receiveImpact(
        calc,
        { kind: 'collision', amount: 400, source: fire, force: 500 },
        200,
      ),
    ).toBe(true);
    expect(life.get('calculator')!.hp).toBe(
      battleAttributes.calculator.hp - 400,
    );
    combat.stop();
  });
  it('can run an authored immortal battle without allocating any vitality state', () => {
    const s = new CombatSession(),
      actors = [actor('sprout', 200, 0), actor('calculator', 700, 1)];
    for (let now = 0; now < 5000; now += 16)
      s.step(
        actors,
        now,
        0.016,
        { width: 1200, height: 800, reduced: false, project: (p) => p },
        [],
        () => 0.7,
      );
    expect(
      s.combat.attacks.length + s.combat.calculators.units.size,
    ).toBeGreaterThan(0);
    s.stop();
  });
});

describe('ambient page encounter lifecycle', () => {
  const create = (random = () => 0.1, mode: 'home' | 'workshop' = 'home') => {
    const w = new PageCompanionWorld(false, random, mode);
    w.resize(1200, 800, []);
    return w;
  };
  it('rolls only every two minutes, supports a quiet roll, and spawns at most one intruder', () => {
    for (const roll of [0.049, 0.05, 0.9]) {
      const w = create(() => roll);
      w.time = 119000;
      w.step(0.25);
      expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(
        false,
      );
      w.time = 120000;
      w.step(0.016);
      expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(
        roll < 0.05,
      );
      expect(w.spawnCalculator()).toBe(roll >= 0.05);
      expect(w.spawnCalculator()).toBe(false);
      advance(w, 3000);
      expect(w.encounter!.battling).toBe(false);
      expect(w.encounter!.combat.calculators.units.size).toBe(0);
      w.dispose();
    }
  });
  it('starts when the home leaf emerges, protects its real HP, and clears a defeated intruder', () => {
    const w = create();
    w.spawnCalculator();
    advance(w, 1000);
    expect(w.encounter!.battling).toBe(false);
    w.enterHome({ x: 400, y: 300 });
    advance(w, 1200);
    expect(w.encounter!.battling).toBe(true);
    const health = w.encounter!.vitality;
    expect(health.statuses.isInvulnerable('sprout', w.time)).toBe(true);
    health.apply('sprout', { kind: 'collision', amount: 1e6 }, w.time);
    expect(health.get('sprout')!.hp).toBe(battleAttributes.sprout.hp);
    health.apply('calculator', { kind: 'seeker', amount: 1e6 }, w.time);
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    expect(w.encounter!.battling).toBe(false);
    expect(w.encounter!.combat.attacks).toHaveLength(0);
    expect(w.spawnCalculator()).toBe(true);
    w.dispose();
    expect(health.get('calculator')).toBeUndefined();
  });
  it('lets the cloud flee without attacking, isolates scene cards, and revives the cohort after handoff', () => {
    let seed = 59;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const w = create(random, 'workshop'),
      roster = new WorkshopCompanionRoster();
    const scene = { x: 100, y: 170, width: 600, height: 490, blocked: true };
    w.resize(1200, 800, [scene]);
    roster.setScene('clay');
    w.configureWorkshop(roster);
    w.spawnCalculator();
    const faces = new Set<string>();
    for (let n = 0; n < 450; n++) {
      w.step(0.016);
      faces.add(w.actors.find((a) => a.kind === 'cloud')!.expression);
      expect(w.encounter!.combat.attacks.some((a) => a.owner === 'cloud')).toBe(
        false,
      );
      for (const a of w.actors.filter((a) => a.visible)) {
        const safe = outsideScenes(a.body, a.size * 0.5, [scene], 1200, 800);
        expect(a.body.x).toBeCloseTo(safe.x);
        expect(a.body.y).toBeCloseTo(safe.y);
      }
    }
    expect(faces.has('scared') || faces.has('straining')).toBe(true);
    const health = w.encounter!.vitality;
    health.apply('comet', { kind: 'seeker', amount: 1e6 }, w.time);
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'comet')!.visible).toBe(false);
    expect(roster.get('comet').placement).toBe('outside');
    roster.setScene('glass');
    w.configureWorkshop(roster);
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'comet')!.visible).toBe(
      roster.get('comet').placement === 'outside',
    );
    expect(health.get('comet')?.hp ?? battleAttributes.comet.hp).toBe(
      battleAttributes.comet.hp,
    );
    w.dispose();
  });
});
