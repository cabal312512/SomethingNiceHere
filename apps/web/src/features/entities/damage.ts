import {
  clampDefense,
  skillDamage,
  companionAttributes,
  type DamageKind,
} from '@snh/contracts/entity-attributes';
import type { CompanionKind } from '@snh/contracts/companions';
import { EntityBuffs } from './buffs';
import { EntityProtection } from './protection';

export type DamagePacket = {
  kind: DamageKind;
  amount?: number;
  seconds?: number;
};
/** Accepted presentation hits and rounded fractional hits are distinct from protection. */
export type DamageResult = {
  readonly accepted: boolean;
  readonly damage: number;
  readonly mode: 'blocked' | 'damage' | 'presentation';
};
export const blockedDamage: DamageResult = {
  accepted: false,
  damage: 0,
  mode: 'blocked',
};
export const presentationDamage: DamageResult = {
  accepted: true,
  damage: 0,
  mode: 'presentation',
};
export type EntityLife = {
  readonly maxHp: number;
  readonly defense: number;
  readonly kind?: string;
  hp: number;
};
export type HealthDefinition = {
  maxHp: number;
  defense?: number;
  kind?: string;
  integral?: boolean;
};
type Binding = {
  target: { hp: number };
  life: EntityLife;
  integral: boolean;
  damageRemainder: number;
  healingRemainder: number;
};

/** One world's damage authority. Binds existing entity state rather than duplicating its HP. */
export class EntityDamage {
  readonly buffs = new EntityBuffs();
  readonly statuses = new EntityProtection();
  private readonly members = new Map<string, Binding>();
  private readonly changes = new Set<string>();
  private lastStep = -Infinity;
  constructor(public enabled = true) {}
  ensure(id: string, kind: CompanionKind) {
    const existing = this.get(id);
    if (existing) return existing;
    const stats = companionAttributes[kind];
    return this.bind(
      id,
      { hp: stats.hp },
      { maxHp: stats.hp, defense: stats.defense, kind },
    );
  }
  bind(id: string, target: { hp: number }, definition: HealthDefinition) {
    const { maxHp, defense = 1, kind, integral = false } = definition;
    if (!Number.isFinite(maxHp) || maxHp <= 0 || !Number.isFinite(defense))
      throw new RangeError('Invalid entity health definition');
    const old = this.members.get(id);
    if (old?.target === target) return old.life;
    const life: EntityLife = {
      maxHp,
      defense: clampDefense(defense),
      kind,
      get hp() {
        return target.hp;
      },
      set hp(value) {
        target.hp = value;
      },
    };
    this.members.set(id, {
      target,
      life,
      integral,
      damageRemainder: 0,
      healingRemainder: 0,
    });
    return life;
  }
  get(id: string) {
    return this.members.get(id)?.life;
  }
  alive(id: string) {
    return !this.enabled || (this.get(id)?.hp ?? 1) > 0;
  }
  defense(id: string, now: number) {
    return this.buffs.defense(id, this.get(id)?.defense ?? 1, now);
  }
  apply(id: string, packet: DamagePacket, now: number) {
    return this.settle(id, packet, now).damage;
  }
  settle(id: string, packet: DamagePacket, now: number): DamageResult {
    // Disabling numerical settlement is an explicit authored-performance mode.
    if (!this.enabled) return presentationDamage;
    const entry = this.members.get(id);
    if (!entry || entry.life.hp <= 0 || this.statuses.blocksHit(id, now))
      return blockedDamage;
    // A scene may protect HP while preserving the shared hit/buff/impulse path.
    // Full immunity from any other source still wins above (including real shields).
    if (this.statuses.isInvulnerable(id, now)) return presentationDamage;
    const base =
      packet.amount ??
      skillDamage[packet.kind as keyof typeof skillDamage] ??
      0;
    const amount =
      Math.max(0, base * (packet.seconds ?? 1)) * this.defense(id, now);
    if (!Number.isFinite(amount)) return blockedDamage;
    const accumulated = amount + (entry.integral ? entry.damageRemainder : 0);
    const damage = Math.min(
      entry.life.hp,
      entry.integral ? Math.floor(accumulated) : amount,
    );
    if (entry.integral)
      entry.damageRemainder = accumulated - Math.floor(accumulated);
    entry.life.hp -= damage;
    if (damage > 0) this.changes.add(id);
    return { accepted: true, damage, mode: 'damage' };
  }
  heal(id: string, amount: number) {
    const entry = this.members.get(id);
    if (
      !this.enabled ||
      !entry ||
      entry.life.hp <= 0 ||
      !Number.isFinite(amount)
    )
      return 0;
    if (entry.life.hp >= entry.life.maxHp) {
      entry.healingRemainder = 0;
      return 0;
    }
    const restored = Math.min(
      entry.life.maxHp - entry.life.hp,
      Math.max(0, amount),
    );
    const accumulated =
      restored + (entry.integral ? entry.healingRemainder : 0);
    const applied = Math.min(
      entry.life.maxHp - entry.life.hp,
      entry.integral ? Math.floor(accumulated) : restored,
    );
    if (entry.integral)
      entry.healingRemainder = accumulated - Math.floor(accumulated);
    entry.life.hp += applied;
    if (entry.life.hp >= entry.life.maxHp) {
      entry.healingRemainder = 0;
      entry.damageRemainder = 0;
    }
    if (applied > 0) this.changes.add(id);
    return applied;
  }
  step(now: number) {
    if (now === this.lastStep) return;
    this.lastStep = now;
    this.buffs.step(
      now,
      this.enabled
        ? (id, amount, _time, from, end) => {
            let start = from;
            while (start < end) {
              const to = this.statuses.nextExpiry(id, start, end);
              this.apply(
                id,
                {
                  kind: 'burning',
                  amount: (amount * (to - start)) / (end - from),
                },
                (start + to) / 2,
              );
              start = to;
            }
          }
        : undefined,
    );
    this.statuses.prune(now);
  }
  takeChanges() {
    const result = [...this.changes];
    this.changes.clear();
    return result;
  }
  forget(id: string) {
    this.members.delete(id);
    this.changes.delete(id);
    this.buffs.forget(id);
    this.statuses.forget(id);
  }
  clear() {
    this.lastStep = -Infinity;
    this.members.clear();
    this.changes.clear();
    this.buffs.clear();
    this.statuses.clear();
  }
}
