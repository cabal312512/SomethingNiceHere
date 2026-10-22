import { describe, it, expect } from 'vitest';
import {
  CompanionCombat,
  combatId,
  canAcquire,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CalculatorReaction } from '../../apps/web/src/features/companions/calculator-reaction';
import { CalculatorReplicas } from '../../apps/web/src/features/companions/combat/calculator-replicas';
import {
  ElectricBolts,
  electricShockChance,
} from '../../apps/web/src/features/companions/combat/electric-bolts';
import { PrismShields } from '../../apps/web/src/features/companions/combat/prism-shields';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { turnCalculatorWeapon } from '../../apps/web/src/features/companions/calculator-weapon';
const actor = (
  kind: Combatant['kind'],
  x: number,
  team: number,
  id?: string,
): Combatant => ({ kind, id, x, y: 250, size: 50, vx: 0, vy: 0, team });
const bounds = { width: 1200, height: 800 };
describe('calculator combat policies', () => {
  it('keeps page leaf HP protected while ordinary and scan bullets produce real hit feedback, unless a shield blocks them', () => {
    for (const mode of ['home', 'shared'] as const)
      for (const attack of ['electric-burst', 'scan'] as const)
        for (const shield of ['none', 'verdant', 'prism'] as const) {
          const world = new PageCompanionWorld(() => 0.3, mode, 'solo-visitor');
          world.resize(1200, 800, []);
          if (mode === 'home') world.enterHome({ x: 400, y: 200 });
          for (let now = 0; now < 2600; now += 16) world.step(0.016);
          expect(world.spawnCalculator(true)).toBe(true);
          for (let now = 0; now < 1200; now += 16) world.step(0.016);
          const vitality = world.encounter!.vitality;
          world.encounter!.combat.shields.clear();
          world.encounter!.combat.prisms.clear();
          const combat = new CompanionCombat(vitality);
          const leaf = actor('sprout', 400, 0),
            calc = actor('calculator', 100, 1);
          const start = world.time;
          const hp = vitality.get('sprout')!.hp;
          expect(vitality.statuses.isInvulnerable('sprout', start)).toBe(true);
          expect(vitality.statuses.blocksHit('sprout', start)).toBe(false);
          if (shield === 'verdant') combat.shields.grant(leaf, leaf, start);
          if (shield === 'prism') combat.prisms.grant(leaf, start);
          const unit = combat.calculators.unit(calc);
          unit.angle = 0;
          if (attack === 'electric-burst')
            combat.calculators.burst(calc, leaf, start);
          else {
            unit.scan = {
              start,
              end: start + 3000,
              lock: 'sprout',
              lockedAt: start,
            };
            unit.nextShot = start;
          }
          let flash = false,
            hurt = false,
            impact = false,
            pushed = false;
          for (let age = 0; age < 800; age += 8) {
            const now = start + age;
            combat.step(0.008, now, [leaf, calc], [], () => 0.9, bounds);
            flash ||= combat.flashUntil('sprout') > now;
            hurt ||= combat.feedback('sprout', now) === 'hurt';
            impact ||= unit.bolts.impacts.some(
              (hit) => hit.entity === 'sprout',
            );
            pushed ||= !!combat.takeImpulse('sprout');
          }
          expect(
            vitality.get('sprout')!.hp,
            `${mode}/${attack}/${shield}`,
          ).toBe(hp);
          expect(flash).toBe(shield === 'none');
          expect(hurt).toBe(shield === 'none');
          expect(impact).toBe(shield === 'none');
          expect(pushed).toBe(shield === 'none' && attack === 'scan');
          combat.stop();
          world.dispose();
        }
  });
  it('keeps ordinary and rapid shots alive across a wide viewport without evicting earlier bullets', () => {
    for (const rapid of [false, true]) {
      const combat = new CompanionCombat(),
        calc = actor('calculator', 80, 0),
        target = actor('comet', 3000, 1);
      const unit = combat.calculators.unit(calc);
      unit.angle = 0;
      if (rapid) {
        unit.scan = { start: 0, end: 5000, lock: 'comet', lockedAt: 0 };
        unit.nextShot = 0;
      } else combat.calculators.burst(calc, target, 0);
      let first: (typeof unit.bolts.bolts)[number] | undefined;
      for (let now = 0; now <= 2200; now += 16) {
        combat.calculators.step(
          0.016,
          now,
          [calc, target],
          () => true,
          undefined,
          { width: 3400, height: 1400 },
        );
        first ??= unit.bolts.bolts[0];
      }
      expect(first).toBeDefined();
      expect(unit.bolts.bolts).toContain(first);
      expect(first!.x).toBeGreaterThan(2000);
      if (rapid) expect(unit.bolts.bolts.length).toBeGreaterThan(12);
      for (let now = 2224; now < 11000; now += 16)
        combat.calculators.step(
          0.016,
          now,
          [calc, target],
          () => true,
          undefined,
          { width: 3400, height: 1400 },
        );
      expect(unit.bolts.bolts).toHaveLength(0);
      combat.stop();
    }
  });
  it('orbits along the shortest arc without teleporting across a target change or angle wrap', () => {
    let angle = 0;
    for (let n = 0; n < 60; n++) {
      const next = turnCalculatorWeapon(angle, Math.PI, 1 / 60);
      expect(next - angle).toBeGreaterThanOrEqual(0);
      expect(next - angle).toBeLessThanOrEqual(12 / 60 + 1e-8);
      angle = next;
    }
    expect(angle).toBeCloseTo(Math.PI, 4);
    const from = Math.PI - 0.05;
    const wrapped = turnCalculatorWeapon(from, -Math.PI + 0.05, 1 / 60);
    expect(wrapped).toBeGreaterThan(from);
    expect(wrapped - from).toBeLessThan(0.05);
    expect(turnCalculatorWeapon(wrapped, 0, 0)).toBe(wrapped);
  });
  it('always paints an impact, randomly adds ordinary electric shock, and guarantees scripted shocks', () => {
    for (const roll of [0.04, 0.05, 0.9]) {
      const normal = new ElectricBolts();
      normal.launch({ x: 0, y: 0 }, { x: 100, y: 0 }, 50, 0, undefined, {
        shockProbability: electricShockChance,
        random: () => roll,
      });
      normal.step(
        0.016,
        0,
        () => ({ x: 10, y: 0 }),
        () => true,
      );
      expect(normal.impacts).toHaveLength(1);
      expect(normal.shocks).toHaveLength(roll < electricShockChance ? 1 : 0);
    }
    const scripted = new ElectricBolts(),
      shockStarts = new Set<number>();
    scripted.burst({ x: 0, y: 0 }, [{ x: 100, y: 0 }], 50, 0);
    for (let now = 0; now < 2000; now += 16) {
      scripted.step(
        0.016,
        now,
        () => ({ x: 10, y: 0 }),
        () => true,
      );
      for (const shock of scripted.shocks) shockStarts.add(shock.start);
    }
    expect(shockStarts.size).toBe(3);
    scripted.clear();
    expect(scripted.impacts).toHaveLength(0);
    expect(scripted.shocks).toHaveLength(0);
  });
  it('reflects from the actual diagonal corner facets rather than an invisible square corner', () => {
    const p = new PrismShields(),
      calc = { ...actor('calculator', 600, 1), size: 100 };
    p.grant(calc, 0);
    const rays = p.trace({ x: 100, y: 180 }, 0, 'comet', 0, 100, 1200, 800);
    expect(rays).toHaveLength(2);
    expect(rays[0]!.length).toBeGreaterThan(600 - 74 - 100);
    expect(Math.abs(rays[1]!.angle)).toBeCloseTo(Math.PI / 2);
  });
  it('gives each instance independent ability cooldowns and prevents recursive replication', () => {
    const c = new CompanionCombat(),
      main = actor('calculator', 600, 1),
      echo = { ...main, id: 'echo', decoyOf: 'calculator', intangible: true },
      star = actor('comet', 100, 0);
    expect(c.request('electric-burst', main, star, 0)).toBe(true);
    expect(c.request('electric-burst', echo, star, 0)).toBe(true);
    expect(c.request('electric-burst', main, star, 100)).toBe(false);
    expect(c.calculators.units.size).toBe(2);
    expect(c.request('replicas', echo, echo, 0)).toBe(false);
  });
  it('emits charge and pulse from the same orbiting muzzle instead of the body center', () => {
    const combat = new CompanionCombat();
    const calc = { ...actor('calculator', 600, 1), visualKey: {} };
    const star = actor('comet', 100, 0);
    combat.request('electric-burst', calc, star, 0);
    combat.step(1 / 60, 0, [calc, star], [], () => 0.9, bounds);
    const flash = combat.calculators.units.get('calculator')!.bolts.flashes[0]!;
    expect(flash.source).toEqual({ x: flash.x, y: flash.y });
    expect(Math.hypot(flash.x - calc.x, flash.y - calc.y)).toBeCloseTo(
      calc.size * 0.87,
    );
    combat.stop();
  });
  it('lets the leaf identify decoys while the star and fire can acquire them', () => {
    const ghost = {
      ...actor('calculator', 300, 1, 'echo'),
      intangible: true,
      decoyOf: 'calculator',
    };
    for (const kind of ['sprout', 'comet', 'ember'] as const)
      expect(canAcquire(actor(kind, 100, 0), ghost)).toBe(kind !== 'sprout');
    ghost.team = 0;
    expect(canAcquire(actor('comet', 100, 0), ghost)).toBe(false);
  });
  for (const virtual of [false, true]) {
    it(`reflects lasers from a ${virtual ? 'virtual' : 'real'} shield using the reflector faction, including neutral hits`, () => {
      const c = new CompanionCombat(),
        star = actor('comet', 150, 0),
        shield = {
          ...actor('calculator', 600, 1, virtual ? 'echo' : undefined),
          intangible: virtual,
          decoyOf: virtual ? 'calculator' : undefined,
        },
        friend = actor('pudding', 80, 1),
        neutral = { ...actor('tide', 35, 1), neutral: true };
      expect(c.request('prism', shield, shield, 0)).toBe(true);
      expect(c.request('laser', star, shield, 0)).toBe(true);
      c.step(
        0.016,
        600,
        [star, shield, friend, neutral],
        [],
        () => 0.5,
        bounds,
      );
      const ray = c.attacks[0]!;
      expect(ray.kind).toBe('laser');
      if (ray.kind !== 'laser') throw new Error('expected ray');
      expect(ray.segments).toHaveLength(2);
      expect(ray.segments![1]!.owner).toBe(combatId(shield));
      expect(ray.segments![1]!.team).toBe(1);
      expect(c.feedback('comet', 600)).toBe('hurt');
      expect(c.feedback(combatId(shield), 600)).not.toBe('hurt');
      expect(c.feedback('pudding', 600)).not.toBe('hurt');
      expect(c.feedback('tide', 600)).toBe('hurt');
      star.team = 1;
      c.step(0.016, 1100, [star, shield, friend], [], () => 0.5, bounds);
      expect(ray.segments).toHaveLength(1);
      expect(c.feedback('comet', 1100)).not.toBe('hurt');
    });
  }
  it('passes attacks through a bare virtual body and still hits a solid entity behind it', () => {
    const c = new CompanionCombat(),
      star = actor('comet', 100, 0),
      ghost = {
        ...actor('calculator', 350, 1, 'echo'),
        intangible: true,
        decoyOf: 'calculator',
      },
      body = actor('calculator', 600, 1);
    c.request('laser', star, ghost, 0);
    c.step(0.016, 600, [star, ghost, body], [], () => 0.5, bounds);
    expect(c.feedback('echo', 600)).not.toBe('hurt');
    expect(c.feedback('calculator', 600)).toBe('hurt');
  });
  it('fires three rapid ordinary pulses without knockback, and a sustained locked stream with knockback', () => {
    for (const action of ['electric-burst', 'scan'] as const) {
      const c = new CompanionCombat(),
        calc = actor('calculator', 700, 1),
        star = actor('comet', 100, 0),
        starts = new Set<number>();
      c.request(action, calc, star, 0);
      let pushed = false,
        locked = false;
      for (let now = 0; now < 4400; now += 16) {
        c.step(0.016, now, [calc, star], [], () => 0.5, bounds);
        const u = c.calculators.units.get('calculator')!;
        for (const flash of u.bolts.flashes) starts.add(flash.start);
        pushed ||= !!c.takeImpulse('comet');
        locked ||= !!u.scan?.lock;
      }
      if (action === 'electric-burst') expect(starts.size).toBe(3);
      if (action === 'scan') expect(starts.size).toBeGreaterThan(20);
      expect(pushed).toBe(action === 'scan');
      expect(locked).toBe(action === 'scan');
    }
  });
  it('lets a virtual shield reflect travelling electric pulses too', () => {
    const c = new CompanionCombat(),
      shooter = actor('calculator', 800, 0, 'hostile'),
      shield = {
        ...actor('calculator', 300, 1, 'echo'),
        intangible: true,
        decoyOf: 'calculator',
      };
    c.request('prism', shield, shield, 0);
    c.request('electric-burst', shooter, shield, 0);
    let reflected = false;
    for (let now = 0; now < 1500; now += 16) {
      c.step(0.016, now, [shooter, shield], [], () => 0.5, bounds);
      reflected ||= c.calculators.units
        .get('hostile')!
        .bolts.bolts.some((b) => b.owner === 'echo' && b.team === 1);
    }
    expect(reflected).toBe(true);
    expect(c.flashUntil('echo')).toBe(0);
  });
  it('creates exactly one unique timed replica and expires the entire group', () => {
    for (const roll of [0, 0.5, 0.999]) {
      const copies = new CalculatorReplicas(),
        main = actor('calculator', 700, 1);
      expect(copies.start(main, 0)).toBe(true);
      for (let now = 0; now < 1800; now += 16)
        copies.step(
          [main],
          now,
          () => roll,
          (p) => p,
          1200,
          800,
        );
      expect(copies.actors).toHaveLength(1);
      expect(new Set(copies.actors.map(combatId)).size).toBe(
        copies.actors.length,
      );
      expect(copies.start(main, 2000)).toBe(false);
      expect(copies.start(copies.actors[0]!, 2000)).toBe(false);
      copies.step(
        [main],
        12000,
        () => roll,
        (p) => p,
        1200,
        800,
      );
      expect(copies.actors).toHaveLength(0);
    }
  });
  it('occasionally loses propulsion for exactly one second without rerolling every hit frame', () => {
    const fault = new CalculatorReaction();
    expect(fault.hit(0, () => 0.04)).toBe(true);
    expect(fault.active(999)).toBe(true);
    expect(fault.hit(100, () => 0)).toBe(false);
    expect(fault.active(1000)).toBe(false);
    expect(fault.hit(1100, () => 0.5)).toBe(false);
  });
  it('keeps the nonlethal ambush bounded during long combat and cleans every skill on interaction', () => {
    let seed = 42;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const w = new PageCompanionWorld(random, 'shared', 'calculator-ambush');
    w.resize(1200, 800, []);
    for (let n = 0; n < 4200; n++) {
      w.step(1 / 60);
      expect(w.replicas.length).toBeLessThanOrEqual(1);
      expect(w.particles.length).toBeLessThanOrEqual(180);
      for (const a of w.actors)
        expect(Number.isFinite(a.body.x + a.body.y)).toBe(true);
    }
    expect(w.eventStage).toBe('battling');
    expect(w.actors.every((a) => a.visible)).toBe(true);
    w.grab('calculator', w.actors[2]!.body);
    w.step(1 / 60);
    expect(w.actors.every((a) => a.expression === 'surprised')).toBe(true);
    for (let n = 0; n < 70; n++) w.step(1 / 60);
    expect(w.phase).toBe('roam');
    expect(w.activeSkills).toHaveLength(0);
    expect(w.replicas).toHaveLength(0);
    w.dispose();
  });
});
