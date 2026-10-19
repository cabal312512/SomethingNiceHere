import { describe, it, expect } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { battleAttributes } from '../../apps/web/src/features/companions/combat/battle-attributes';
import type { PageEventId } from '../../apps/web/src/features/companions/page-companions/event-selection';
const advance = (world: PageCompanionWorld, ms: number) => {
  for (let t = 0; t < ms; t += 16) world.step(0.016);
};
const create = (event: PageEventId) => {
  const w = new PageCompanionWorld(false, () => 0.01, 'shared', event);
  w.resize(1200, 800, [{ x: 150, y: 500, width: 900, height: 280 }]);
  return w;
};

describe('encounters after authored page events', () => {
  it('starts the full two-minute wait when the arrival finishes, without letting the intruder join the performance', () => {
    const w = create('bring-a-friend');
    advance(w, 15500);
    expect(w.encounter!.enabled).toBe(false);
    expect(w.spawnCalculator()).toBe(false);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    advance(w, 1000);
    expect(w.encounter!.enabled).toBe(true);
    w.time += 118000;
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(false);
    w.time += 2000;
    w.step(0.016);
    expect(w.actors.find((a) => a.kind === 'calculator')!.visible).toBe(true);
    w.dispose();
  });
  it('does not tick the encounter while an untouched chase continues', () => {
    const w = create('endless-chase');
    for (let t = 0; t < 125000; t += 250) w.step(0.25);
    expect(w.eventStage).toBe('chasing');
    expect(w.encounter!.enabled).toBe(false);
    const cloud = w.actors.find((a) => a.kind === 'cloud')!;
    w.grab('cloud', cloud.body);
    advance(w, 900);
    w.release(true);
    expect(w.phase).toBe('interrupted');
    expect(w.encounter!.enabled).toBe(true);
    expect(w.spawnCalculator()).toBe(true);
    advance(w, 1000);
    expect(w.encounter!.battling).toBe(true);
    w.dispose();
  });
  it('never enables an uninterrupted tug, but even an early interruption can expose the two harmless brothers to danger', () => {
    const finished = create('brothers-tug');
    advance(finished, 15000);
    expect(finished.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual(
      ['tide'],
    );
    expect(finished.encounter!.enabled).toBe(false);
    expect(finished.spawnCalculator()).toBe(false);
    finished.dispose();
    const w = create('brothers-tug');
    advance(w, 500);
    const pebble = w.actors.find((a) => a.kind === 'pebble')!;
    w.grab('pebble', pebble.body);
    advance(w, 1000);
    w.release(true);
    expect(w.encounter!.enabled).toBe(true);
    w.spawnCalculator();
    advance(w, 900);
    expect(w.encounter!.battling).toBe(true);
    const tide = w.actors.find((a) => a.kind === 'tide')!;
    expect(w.encounter!.keepsPhysics(tide)).toBe(true);
    expect(w.physics.bodies.includes(tide.body)).toBe(true);
    expect(['scared', 'looking', 'straining', 'hurt', 'surprised']).toContain(
      tide.expression,
    );
    expect(w.encounter!.vitality.get('tide')!.hp).toBeGreaterThan(0);
    w.encounter!.vitality.apply(
      'tide',
      { kind: 'seeker', amount: 100000 },
      w.time,
    );
    w.step(0.016);
    expect(tide.visible).toBe(false);
    expect(w.physics.bodies.includes(tide.body)).toBe(false);
    w.dispose();
  });
  it('lets three attackers fight, keeps the bystander physical, and restores flight rules when the lifted fire dies', () => {
    const w = create('bring-a-friend');
    advance(w, 16500);
    w.spawnCalculator();
    advance(w, 700);
    const fire = w.actors.find((a) => a.kind === 'ember')!,
      leaf = w.actors.find((a) => a.kind === 'sprout')!,
      star = w.actors.find((a) => a.kind === 'comet')!,
      calc = w.actors.find((a) => a.kind === 'calculator')!,
      plum = w.actors.find((a) => a.kind === 'plum')!;
    for (const [a, x, y] of [
      [leaf, 200, 200],
      [star, 300, 200],
      [fire, 350, 200],
      [calc, 450, 200],
    ] as const) {
      Object.assign(a.body, { x, y, vx: 0, vy: 0 });
      a.body.sync();
    }
    const owners = new Set<string>();
    for (let t = 0; t < 4500; t += 16) {
      w.step(0.016);
      for (const a of w.encounter!.combat.attacks) owners.add(a.owner);
    }
    expect(owners.has('ember')).toBe(true);
    expect(owners.has('sprout')).toBe(true);
    expect(owners.has('comet')).toBe(true);
    expect(w.controllingSprout).toBe(true);
    expect(w.encounter!.cardPassThrough.has('ember')).toBe(true);
    expect(w.physics.bodies.includes(fire.body)).toBe(false);
    expect(w.physics.bodies.includes(plum.body)).toBe(true);
    expect(w.encounter!.combat.attacks.some((a) => a.owner === 'plum')).toBe(
      false,
    );
    const hp = w.encounter!.vitality;
    hp.apply('sprout', { kind: 'collision', amount: 100000 }, w.time);
    expect(hp.get('sprout')!.hp).toBe(battleAttributes.sprout.hp);
    hp.apply('ember', { kind: 'seeker', amount: 100000 }, w.time);
    w.step(0.016);
    expect(fire.visible).toBe(false);
    expect(w.controllingSprout).toBe(false);
    expect(w.encounter!.cardPassThrough.size).toBe(0);
    w.dispose();
  });
});
