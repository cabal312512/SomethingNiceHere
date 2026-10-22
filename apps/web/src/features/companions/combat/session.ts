import { CompanionCombat } from '../companion-combat';
import type { CompanionParticle } from '../companion-effects';
import { CombatFighter, type BattleSpace } from './fighter';
import { combatId, type Combatant } from './model';
import type { CombatVitality } from './vitality';
import { easeCombatAngle } from './movement';
/** A reusable opt-in encounter: entity roster, independent brains, shared skill/hit policies. */
export class CombatSession {
  readonly combat: CompanionCombat;
  private fighters = new Map<string, CombatFighter>();
  constructor(private readonly vitality?: CombatVitality) {
    this.combat = new CompanionCombat(vitality);
  }
  step(
    actors: Combatant[],
    now: number,
    dt: number,
    space: BattleSpace,
    particles: CompanionParticle[],
    random: () => number,
  ) {
    if (this.vitality?.enabled) {
      for (const a of actors) this.vitality.ensure(combatId(a), a.kind);
      this.combat.prepare(actors, now);
      actors = actors.filter((a) => this.vitality!.alive(combatId(a)));
    }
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
      brain.move(actor, roster, this.combat, now, dt, space, particles);
    }
    for (const actor of roster)
      this.fighters
        .get(combatId(actor))!
        .decide(actor, roster, this.combat, now);
    this.combat.step(dt, now, roster, particles, random, space);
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
  orient(actor: Combatant, current: number, now: number, dt: number) {
    return easeCombatAngle(
      current,
      this.angle(actor, now),
      dt,
      this.combat.isParalyzed(combatId(actor), now),
    );
  }
}
