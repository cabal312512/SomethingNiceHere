import { describe, expect, it } from 'vitest';
import { companionDefense } from '../../packages/contracts/src/companions';
import {
  battleAttributes,
  impactDamage,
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
    expect(impactDamage(500, 'companion')).toBeCloseTo(52.2);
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
      battleAttributes.calculator.hp - 400 * companionDefense.calculator,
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
        { width: 1200, height: 800, project: (p) => p },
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
  it('hands the three-way performance over to a manually summoned intruder without a second battle controller', () => {
    const w = new PageCompanionWorld(() => 0.3, 'shared', 'companion-battle');
    w.resize(1200, 800, []);
    expect(w.canSummonCalculator).toBe(false);
    expect(w.spawnCalculator(true)).toBe(false);
    advance(w, 2600);
    expect(w.phase).toBe('intro');
    expect(w.canSummonCalculator).toBe(true);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    expect(w.spawnCalculator(true)).toBe(true);
    expect(w.phase).toBe('interrupted');
    expect(w.canSummonCalculator).toBe(false);
    expect(w.spawnCalculator(true)).toBe(false);
    advance(w, 1800);
    expect(w.encounter!.battling).toBe(true);
    expect(
      w.encounter!.vitality.statuses.isInvulnerable('sprout', w.time),
    ).toBe(true);
    expect(
      w.encounter!.controls(w.actors.find((a) => a.kind === 'ember')!),
    ).toBe(true);
    w.dispose();
  });
  it('keeps the hidden shortcut unavailable in unsupported stories and during peaceful coexistence', () => {
    for (const event of [
      'quiet-pair',
      'brothers-tug',
      'catch-a-star',
    ] as const) {
      const w = new PageCompanionWorld(() => 0.3, 'shared', event);
      w.resize(1200, 800, []);
      advance(w, 3000);
      expect(w.canSummonCalculator).toBe(false);
      expect(w.spawnCalculator(true)).toBe(false);
      expect(w.actors.some((a) => a.kind === 'calculator' && a.visible)).toBe(
        false,
      );
      w.dispose();
    }
    const w = new PageCompanionWorld(() => 0.3, 'shared', 'companion-battle');
    w.resize(1200, 800, []);
    advance(w, 2600);
    w.setPeaceful(true);
    expect(w.canSummonCalculator).toBe(false);
    expect(w.spawnCalculator(true)).toBe(false);
    w.dispose();
  });
  const create = (random = () => 0.1, mode: 'home' | 'workshop' = 'home') => {
    const w = new PageCompanionWorld(random, mode);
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
        roll < 0.12,
      );
      expect(w.spawnCalculator()).toBe(roll >= 0.12);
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
    // This case exercises death cleanup; explicitly remove any independently selected defensive skill.
    w.encounter!.combat.prisms.clear();
    w.encounter!.combat.shields.clear();
    health.apply('calculator', { kind: 'seeker', amount: 1e6 }, w.time);
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    expect(w.encounter!.battling).toBe(false);
    expect(w.encounter!.combat.attacks).toHaveLength(0);
    expect(w.spawnCalculator()).toBe(true);
    w.dispose();
    expect(health.get('calculator')).toBeUndefined();
  });
  it('finishes the lethal death wave after the intruder dies without restarting the battle', () => {
    const w = create(() => 0.3, 'workshop');
    const roster = new WorkshopCompanionRoster();
    roster.setScene('clay');
    w.configureWorkshop(roster);
    w.spawnCalculator();
    advance(w, 1200);
    const cloud = w.actors.find((a) => a.kind === 'cloud')!;
    const calc = w.actors.find((a) => a.kind === 'calculator')!;
    cloud.visible = true;
    Object.assign(cloud.body, { x: 700, y: 300, vx: 0, vy: 0 });
    Object.assign(calc.body, { x: 300, y: 300, vx: 0, vy: 0 });
    const health = w.encounter!.vitality;
    const life = health.ensure('cloud', 'cloud');
    health.apply(
      'cloud',
      {
        kind: 'collision',
        amount: (life.maxHp - 500) / companionDefense.cloud,
      },
      w.time,
    );
    w.encounter!.combat.prisms.clear();
    w.encounter!.combat.shields.clear();
    health.apply('calculator', { kind: 'collision', amount: 1e6 }, w.time);
    w.step(0.016);
    expect(w.encounter!.battling).toBe(false);
    expect(calc.visible).toBe(false);
    expect(cloud.visible).toBe(true);
    advance(w, 1800);
    expect(cloud.visible).toBe(false);
    expect(health.get('cloud')!.hp).toBe(0);
    expect(health.get('sprout')!.hp).toBe(battleAttributes.sprout.hp);
    expect(w.encounter!.battling).toBe(false);
    w.dispose();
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
