import { CompanionCombat } from '../companion-combat';
import type { CompanionParticle } from '../companion-effects';
import { CombatFighter, type BattleSpace } from './fighter';
import { combatId, type Combatant } from './model';

/** A reusable opt-in encounter: entity roster, independent brains, shared skill/hit policies. */
export class CombatSession {
  readonly combat = new CompanionCombat();
  private fighters = new Map<string, CombatFighter>();
  step(
    actors: Combatant[],
    now: number,
    dt: number,
    space: BattleSpace,
    particles: CompanionParticle[],
    random: () => number,
  ) {
    this.combat.replicas.step(
      actors,
      now,
      random,
      space.project,
      space.width,
      space.height,
    );
    const roster = [...actors, ...this.combat.replicas.actors];
    const present = new Set(roster.map(combatId));
    for (const id of this.fighters.keys())
      if (!present.has(id)) {
        this.fighters.delete(id);
        this.combat.retireEntity(id);
      }
    for (const actor of roster) {
      const id = combatId(actor);
      let brain = this.fighters.get(id);
      if (!brain) {
        brain = new CombatFighter(actor.kind, now, random);
        this.fighters.set(id, brain);
      }
      brain.move(actor, roster, this.combat, now, dt, space);
    }
    for (const actor of roster)
      this.fighters
        .get(combatId(actor))!
        .decide(actor, roster, this.combat, now, space.reduced);
    this.combat.step(dt, now, roster, particles, random, space.reduced, space);
  }
  angle(actor: Combatant, now: number) {
    return (
      this.fighters.get(combatId(actor))?.angle(actor, this.combat, now) ?? 0
    );
  }
  stop() {
    this.combat.stop();
    this.fighters.clear();
  }
}
