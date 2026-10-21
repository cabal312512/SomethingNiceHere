import { EntityDamage } from '../../apps/web/src/features/entities/damage';
import { ContactDamage } from '../../apps/web/src/features/entities/contact-damage';
import { advanceCombatMotion } from '../../apps/web/src/features/companions/combat/movement';
import { describe, expect, it } from 'vitest';
import { CompanionRain } from '../../apps/web/src/features/settings/companion-rain';
import { statementActivityTiming } from '../../apps/web/src/features/settings/statement-activities';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import {
  choosePageEvent,
  pageEventChoices,
} from '../../apps/web/src/features/companions/page-companions/event-selection';
import { WorkshopCompanionRoster } from '../../apps/web/src/features/game/workshop-companion-roster';
import { companionAttributes } from '../../packages/contracts/src/entity-attributes';

const advance = (world: { step(dt: number): void }, ms: number) => {
  for (let t = 0; t < ms; t += 16) world.step(0.016);
};

describe('statement activities', () => {
  const create = (width = 1200, height = 800) => {
    const rain = new CompanionRain(() => 0.1);
    rain.resize(width, height, {
      x: width * 0.2,
      y: height * 0.3,
      width: width * 0.6,
      height: height * 0.5,
    });
    advance(rain, 6000);
    return rain;
  };
  it('always starts the first photo after five seconds, handing back any active grip', () => {
    const rain = new CompanionRain(() => 0.99);
    rain.resize(1200, 800, { x: 240, y: 240, width: 720, height: 400 });
    advance(rain, 4900);
    expect(rain.activities.kind).toBeUndefined();
    const mushroom = rain.actors.find((a) => a.kind === 'moss')!;
    expect(rain.grab(1, 'moss', mushroom.body)).toBe(true);
    advance(rain, 120);
    expect(rain.activities.kind).toBe('photo');
    expect(rain.grips.size).toBe(0);
    rain.dispose();
  });
  it.each([320, 390, 1200])(
    'packs an organic happy group without intersecting solid bodies at width %s and holds them through interactions',
    (width) => {
      const rain = create(width),
        activity = rain.activities;
      const frame = {
        actors: rain.actors,
        width,
        height: 800,
        time: rain.time,
        dt: 0.016,
        held: false,
        particles: rain.particles,
      };
      expect(activity.kind).toBe('photo');
      const gathering = rain.gathering;
      advance(rain, 5500);
      expect(activity.locked).toBe(true);
      expect(rain.grab(1, 'sprout', rain.actors[0]!.body)).toBe(false);
      expect(rain.grips.size).toBe(0);
      expect(rain.gathering).toBe(gathering);
      for (const a of rain.actors) {
        expect(
          activity.vitality.statuses.isInvulnerable(a.kind, rain.time),
        ).toBe(true);
        expect(a.body.x - a.size / 2).toBeGreaterThanOrEqual(0);
        expect(a.body.x + a.size / 2).toBeLessThanOrEqual(width);
        for (const b of rain.actors) {
          if (a === b) continue;
          expect(
            Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y),
          ).toBeGreaterThan((a.body.circle + b.body.circle) * 0.98);
        }
      }
      advance(rain, 3700);
      expect(rain.actors.find((a) => a.kind === 'comet')!.expression).toBe(
        'twinkle',
      );
      expect(rain.actors.find((a) => a.kind === 'sprout')!.expression).toBe(
        'surprised',
      );
      advance(rain, 1100);
      expect(activity.combat.waves.length).toBe(1);
      expect(
        rain.actors.filter((a) => Math.hypot(a.body.vx, a.body.vy) > 300)
          .length,
      ).toBeGreaterThan(4);
      advance(rain, 2000);
      expect(activity.kind).toBeUndefined();
      expect(activity.start('photo', { ...frame, time: rain.time })).toBe(
        false,
      );
      expect(statementActivityTiming.photoCooldown).toBe(15000);
      rain.dispose();
    },
  );
  it('has one optional stationary calculator and cleans up every activity resource', () => {
    const rain = create();
    advance(rain, 14000);
    const calc = rain.actors.find((a) => a.kind === 'calculator')!;
    expect(rain.actors.filter((a) => a.kind === 'calculator')).toHaveLength(1);
    const before = { x: calc.body.x, y: calc.body.y };
    advance(rain, 1500);
    expect(
      Math.hypot(calc.body.x - before.x, calc.body.y - before.y),
    ).toBeLessThan(2);
    rain.dispose();
    expect(rain.world.bodies).toHaveLength(0);
    expect(rain.particles).toHaveLength(0);
  });
});

describe('page policies and shared edge damage', () => {
  it('selects peaceful events uniformly and suppresses every ambient encounter entry', () => {
    const count = (pageEventChoices.length - 2) * 100;
    const selected = Array.from({ length: count }, (_, n) =>
      choosePageEvent(() => (n + 0.5) / count, true),
    );
    expect(new Set(selected).size).toBe(pageEventChoices.length - 2);
    for (const event of new Set(selected))
      expect(selected.filter((id) => id === event)).toHaveLength(100);
    expect(selected).not.toContain('companion-battle');
    expect(selected).not.toContain('calculator-ambush');
    const w = new PageCompanionWorld(() => 0.1, 'home');
    w.resize(1200, 800, []);
    w.setPeaceful(true);
    expect(w.spawnCalculator()).toBe(false);
    w.time = 240000;
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    w.setPeaceful(false);
    expect(w.spawnCalculator()).toBe(true);
    w.dispose();
  });
  it('keeps the tug running while the younger brother is held and never pulls him back to his mark', () => {
    const w = new PageCompanionWorld(() => 0.5, 'shared', 'brothers-tug');
    w.resize(1200, 800, [{ x: 150, y: 500, width: 900, height: 280 }]);
    advance(w, 3000);
    const brother = w.actors.find((a) => a.kind === 'tide')!;
    w.grab('tide', brother.body);
    w.move({ x: 90, y: 120 }, 0.016);
    advance(w, 5000);
    expect(w.eventStage).toBe('pulling');
    expect(brother.body.x).toBeCloseTo(90);
    w.release(true);
    advance(w, 1000);
    expect(brother.body.y).toBeGreaterThan(120 + 30);
    expect(Math.abs(brother.body.x - 90)).toBeGreaterThan(5);
    expect(w.phase).toBe('intro');
    w.dispose();
  });
  it('settles battle knockback against the same edge without charging for tangential sliding', () => {
    const life = new EntityDamage(),
      contacts = new ContactDamage(life);
    const actor = {
      id: 'comet',
      kind: 'comet' as const,
      x: 25,
      y: 200,
      vx: 0,
      vy: 0,
      size: 48,
      team: 0,
    };
    life.ensure('comet', 'comet');
    const impulse = { x: -900, y: 0 };
    const space = {
      width: 1200,
      height: 800,
      project: (p: { x: number; y: number }) => p,
      onBoundaryImpact: (a: { id?: string; kind: string }, speed: number) =>
        contacts.hit(a.id ?? a.kind, speed, 1000),
    };
    advanceCombatMotion(actor, impulse, 0.04, space);
    const after = life.get('comet')!.hp;
    expect(after).toBeLessThan(companionAttributes.comet.hp);
    expect(impulse.x).toBeGreaterThan(0);
    actor.vx = 0;
    actor.vy = 900;
    impulse.x = 0;
    advanceCombatMotion(actor, impulse, 0.04, space);
    expect(life.get('comet')!.hp).toBe(after);
  });
  it('damages genuine normal impacts, keeps sliding harmless, and uses the same vitality as the encounter', () => {
    const w = new PageCompanionWorld(() => 0.8, 'workshop');
    w.resize(1200, 800, [
      { x: 400, y: 300, width: 400, height: 300, blocked: true },
    ]);
    const roster = new WorkshopCompanionRoster();
    roster.setScene('clay');
    w.configureWorkshop(roster);
    const star = w.actors.find((a) => a.kind === 'comet')!;
    star.visible = true;
    Object.assign(star.body, { x: 100, y: 200, vx: 0, vy: 0 });
    star.body.sync();
    const hp = w.vitality.get('comet')!.hp;
    w.grab('comet', star.body);
    w.move({ x: -10, y: 200 }, 0.016);
    expect(w.vitality).toBe(w.encounter!.vitality);
    const loss = hp - w.vitality.get('comet')!.hp;
    expect(loss).toBeGreaterThan(0);
    expect(loss).toBeLessThan(150);
    advance(w, 250);
    w.move({ x: star.body.x, y: 230 }, 0.016);
    expect(w.vitality.get('comet')!.hp).toBeCloseTo(hp - loss);
    w.release(true);
    w.configureWorkshop(roster);
    expect(w.vitality.get('comet')!.hp).toBe(companionAttributes.comet.hp);
    w.dispose();
  });
});
