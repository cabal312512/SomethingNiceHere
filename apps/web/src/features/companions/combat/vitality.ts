import type { CompanionKind } from '@snh/contracts/companions';
import {
  battleAttributes,
  skillDamage,
  type DamageKind,
} from './battle-attributes';
import { CombatStatuses } from './statuses';
import type { CombatId } from './model';

export type BattleLife = {
  readonly kind: CompanionKind;
  readonly maxHp: number;
  hp: number;
};
export type DamagePacket = {
  kind: DamageKind;
  amount?: number;
  seconds?: number;
};

/** One local encounter's health. Hit detection and temporary shields remain upstream. */
export class CombatVitality {
  readonly statuses = new CombatStatuses();
  private members = new Map<CombatId, BattleLife>();
  constructor(public enabled = true) {}
  ensure(id: CombatId, kind: CompanionKind): BattleLife {
    let life = this.members.get(id);
    if (!life) {
      const hp = battleAttributes[kind].hp;
      this.members.set(id, (life = { kind, hp, maxHp: hp }));
    }
    return life;
  }
  get(id: CombatId): Readonly<BattleLife> | undefined {
    return this.members.get(id);
  }
  alive(id: CombatId) {
    return !this.enabled || (this.members.get(id)?.hp ?? 1) > 0;
  }
  apply(id: CombatId, packet: DamagePacket, now: number) {
    if (!this.enabled) return 0;
    const life = this.members.get(id);
    if (!life || !life.hp || this.statuses.isInvulnerable(id, now)) return 0;
    const amount =
      packet.amount ??
      (packet.kind === 'collision' ? 0 : skillDamage[packet.kind]);
    const damage = Math.min(
      life.hp,
      Math.max(0, amount * (packet.seconds ?? 1)),
    );
    life.hp -= damage;
    return damage;
  }
  forget(id: CombatId) {
    this.members.delete(id);
    this.statuses.forget(id);
  }
  clear() {
    this.members.clear();
    this.statuses.clear();
  }
}
