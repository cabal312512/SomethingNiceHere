import { emitCompanionTransfer } from '../companion-transfer';
import type { CompanionParticle } from '../companion-particle';
import type { BattleSpace } from './fighter';
import { canAcquire, type Combatant, type CombatPoint } from './model';

/** Per-fighter retreat cooldown; authored trajectories never opt into this behaviour. */
export class SproutEvasion {
  private nextCheck: number;
  private retreatUntil = 0;
  private destination?: CombatPoint;
  constructor(now: number, random: () => number) {
    this.nextCheck = now + 3500 + random() * 2500;
  }
  goal(now: number) {
    return now < this.retreatUntil ? this.destination : undefined;
  }
  tryTeleport(
    self: Combatant,
    actors: readonly Combatant[],
    now: number,
    space: BattleSpace,
    particles: CompanionParticle[],
    random: () => number,
  ) {
    if (now < this.nextCheck) return false;
    this.nextCheck = now + 2500 + random() * 2200;
    if (random() >= 0.35) return false;
    const enemies = actors.filter((a) => canAcquire(self, a));
    if (!enemies.length) return false;
    const clearance = (p: CombatPoint) =>
      Math.min(...enemies.map((a) => Math.hypot(p.x - a.x, p.y - a.y)));
    const before = clearance(self);
    let best = before,
      destination: CombatPoint | undefined;
    for (let n = 0; n < 12; n++) {
      const point = space.project(
        {
          x: self.size + random() * Math.max(0, space.width - self.size * 2),
          y: self.size + random() * Math.max(0, space.height - self.size * 2),
        },
        self.size,
        self.kind,
      );
      const distance = clearance(point);
      if (
        distance > best &&
        Math.hypot(point.x - self.x, point.y - self.y) > self.size * 2.5
      ) {
        best = distance;
        destination = point;
      }
    }
    if (!destination || best - before < self.size * 1.5) return false;
    emitCompanionTransfer(
      particles,
      self,
      destination,
      self.size,
      'leaf',
      space.reduced,
    );
    if (particles.length > 300) particles.splice(0, particles.length - 300);
    self.x = destination.x;
    self.y = destination.y;
    self.vx = self.vy = 0;
    this.destination = destination;
    this.retreatUntil = now + 900;
    this.nextCheck = now + 8500 + random() * 4500;
    return true;
  }
}
