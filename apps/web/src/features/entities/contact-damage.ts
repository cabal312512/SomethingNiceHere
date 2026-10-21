import { impactDamage, physicalDamage } from '@snh/contracts/entity-attributes';
import { blockedDamage, type EntityDamage } from './damage';

/** Shared physical hit admission; each adapter still owns collision detection and its effects. */
export function settleContactDamage(
  vitality: EntityDamage,
  id: string,
  speed: number,
  now: number,
  material: Parameters<typeof impactDamage>[1] = 'companion',
  options: Parameters<typeof impactDamage>[2] = {},
) {
  const amount = impactDamage(speed, material, options);
  return amount > 0
    ? vitality.settle(id, { kind: 'collision', amount }, now)
    : blockedDamage;
}

/** Contacts report incoming normal speed; sliding speed never counts as a new impact. */
export class ContactDamage {
  private readonly last = new Map<string, number>();
  constructor(private readonly vitality: EntityDamage) {}
  hit(id: string, speed: number, now: number, scale = 1) {
    return this.settle(id, speed, now, scale).damage;
  }
  settle(id: string, speed: number, now: number, scale = 1) {
    if (now - (this.last.get(id) ?? -Infinity) < physicalDamage.contactCooldown)
      return blockedDamage;
    const result = settleContactDamage(
      this.vitality,
      id,
      speed,
      now,
      'companion',
      { scale },
    );
    if (result.accepted) this.last.set(id, now);
    return result;
  }
  clear() {
    this.last.clear();
  }
}
