import type { CompanionCombat } from '../companion-combat';
import type { CombatPoint } from './model';

export type InterruptedEffect = CombatPoint & {
  start: number;
  size: number;
  color: 'green' | 'purple' | 'blue' | 'fire';
  large: boolean;
};
/** Cancels only one owner's active skills and retains a finite explosion for each released object. */
export class SkillInterruptions {
  readonly effects: InterruptedEffect[] = [];
  private mark(
    point: CombatPoint,
    size: number,
    now: number,
    color: InterruptedEffect['color'],
    large = false,
  ) {
    this.effects.push({
      x: point.x,
      y: point.y,
      size,
      start: now,
      color,
      large,
    });
    if (this.effects.length > 512)
      this.effects.splice(0, this.effects.length - 512);
  }
  interrupt(combat: CompanionCombat, owner: string, now: number) {
    for (let n = combat.attacks.length - 1; n >= 0; n--) {
      const attack = combat.attacks[n]!;
      if (attack.owner !== owner) continue;
      this.mark(
        attack,
        attack.size,
        now,
        attack.kind === 'seeker' || attack.kind === 'water'
          ? 'green'
          : attack.kind === 'flame'
            ? 'fire'
            : 'purple',
      );
      combat.attacks.splice(n, 1);
    }
    for (let n = combat.auras.length - 1; n >= 0; n--)
      if (combat.auras[n]!.owner === owner) combat.auras.splice(n, 1);
    for (let n = combat.waves.length - 1; n >= 0; n--)
      if (combat.waves[n]!.owner === owner) combat.waves.splice(n, 1);
    combat.meteors.interrupt(owner, (meteor) =>
      this.mark(meteor, meteor.size, now, 'green'),
    );
    combat.starNets.interrupt(owner, now, (node, size) =>
      this.mark(node, size, now, 'purple', true),
    );
    combat.infernos.interrupt(owner);
    combat.dashes.interrupt(owner);
    combat.pulses.retire(owner, now);
    for (const bolt of combat.calculators.units.get(owner)?.bolts.bolts ?? [])
      this.mark(bolt, bolt.size, now, 'blue');
    combat.calculators.retire(owner);
    for (let n = combat.shields.casts.length - 1; n >= 0; n--)
      if (combat.shields.casts[n]!.owner === owner)
        combat.shields.casts.splice(n, 1);
    for (const copy of combat.replicas.interrupt(owner)) {
      this.mark(copy, copy.size, now, 'blue', true);
      combat.retireEntity(copy.id);
    }
  }
  step(now: number) {
    for (let n = this.effects.length - 1; n >= 0; n--)
      if (now - this.effects[n]!.start >= 650) this.effects.splice(n, 1);
  }
  clear() {
    this.effects.length = 0;
  }
}
