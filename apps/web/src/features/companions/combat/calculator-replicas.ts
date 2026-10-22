import {
  combatId,
  type Combatant,
  type CombatId,
  type CombatPoint,
} from './model';

export type CalculatorReplica = Combatant & {
  id: CombatId;
  born: number;
  end: number;
  decoyOf: CombatId;
  intangible: true;
};
export type ReplicaFlash = CombatPoint & {
  owner?: CombatId;
  to: CombatPoint;
  size: number;
  start: number;
};
type Split = { owner: CombatId; left: number; next: number; end: number };
/** Identity and lifetime belong to the summoning group, never to character kind. */
export class CalculatorReplicas {
  readonly actors: CalculatorReplica[] = [];
  readonly flashes: ReplicaFlash[] = [];
  private splits: Split[] = [];
  private serial = 0;
  active(owner: CombatId) {
    return (
      this.splits.some((s) => s.owner === owner) ||
      this.actors.some((a) => a.decoyOf === owner)
    );
  }
  start(owner: Combatant, now: number) {
    if (owner.decoyOf || this.active(combatId(owner))) return false;
    this.splits.push({
      owner: combatId(owner),
      left: 1,
      next: now + 600,
      end: now + 11200,
    });
    this.flashes.push({
      owner: combatId(owner),
      ...owner,
      to: { ...owner },
      size: owner.size,
      start: now,
    });
    return true;
  }
  step(
    actors: readonly Combatant[],
    now: number,
    random: () => number,
    project: (p: CombatPoint, size: number) => CombatPoint,
    width: number,
    height: number,
  ) {
    for (const split of this.splits) {
      const owner = actors.find((a) => combatId(a) === split.owner);
      if (!owner || now < split.next || !split.left) continue;
      let to = { x: owner.x, y: owner.y },
        clearance = -1;
      const occupied = [owner, ...this.actors];
      for (let attempt = 0; attempt < 12; attempt++) {
        const a = (this.serial + attempt) * 2.399;
        const point = project(
          {
            x:
              width * (0.16 + random() * 0.68) +
              Math.cos(a) * owner.size * attempt * 0.45,
            y:
              height * (0.2 + random() * 0.6) +
              Math.sin(a) * owner.size * attempt * 0.45,
          },
          owner.size,
        );
        const distance = Math.min(
          ...occupied.map((p) => Math.hypot(point.x - p.x, point.y - p.y)),
        );
        if (distance > clearance) {
          to = point;
          clearance = distance;
        }
        if (distance > owner.size * 2.2) break;
      }
      this.actors.push({
        ...owner,
        visualKey: {},
        id: `${split.owner}:echo:${++this.serial}`,
        decoyOf: split.owner,
        intangible: true,
        born: now,
        end: split.end,
        vx: 0,
        vy: 0,
      });
      this.flashes.push({
        owner: split.owner,
        x: owner.x,
        y: owner.y,
        to,
        size: owner.size,
        start: now,
      });
      Object.assign(owner, to, { vx: 0, vy: 0 });
      split.left--;
      split.next = now + 190;
    }
    for (let n = this.splits.length - 1; n >= 0; n--)
      if (!this.splits[n]!.left || now >= this.splits[n]!.end)
        this.splits.splice(n, 1);
    for (let n = this.actors.length - 1; n >= 0; n--)
      if (
        now >= this.actors[n]!.end ||
        !actors.some((a) => combatId(a) === this.actors[n]!.decoyOf)
      )
        this.actors.splice(n, 1);
    for (let n = this.flashes.length - 1; n >= 0; n--)
      if (now - this.flashes[n]!.start > 900) this.flashes.splice(n, 1);
    if (this.flashes.length > 12)
      this.flashes.splice(0, this.flashes.length - 12);
  }
  clear() {
    this.actors.length = this.flashes.length = this.splits.length = 0;
  }
  interrupt(owner: CombatId) {
    const removed = this.actors.filter((a) => a.decoyOf === owner);
    for (let n = this.actors.length - 1; n >= 0; n--)
      if (this.actors[n]!.decoyOf === owner) this.actors.splice(n, 1);
    for (let n = this.splits.length - 1; n >= 0; n--)
      if (this.splits[n]!.owner === owner) this.splits.splice(n, 1);
    for (let n = this.flashes.length - 1; n >= 0; n--)
      if (this.flashes[n]!.owner === owner) this.flashes.splice(n, 1);
    return removed;
  }
}
