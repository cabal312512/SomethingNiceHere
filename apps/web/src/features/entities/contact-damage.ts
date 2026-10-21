import { impactDamage, physicalDamage } from '@snh/contracts/entity-attributes';
import type { EntityDamage } from './damage';

/** Contacts report incoming normal speed; sliding speed never counts as a new impact. */
export class ContactDamage {
  private readonly last = new Map<string, number>();
  constructor(private readonly vitality: EntityDamage) {}
  hit(id: string, speed: number, now: number, scale = 1) {
    if (now - (this.last.get(id) ?? -Infinity) < physicalDamage.contactCooldown)
      return 0;
    const amount = impactDamage(speed, 'companion', { scale });
    if (!amount) return 0;
    const applied = this.vitality.apply(id, { kind: 'collision', amount }, now);
    if (applied) this.last.set(id, now);
    return applied;
  }
  clear() {
    this.last.clear();
  }
}
