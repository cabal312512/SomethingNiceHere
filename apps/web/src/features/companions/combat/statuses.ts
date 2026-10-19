import type { CombatId } from './model';

/** Independent state, never encoded as infinite HP. Each owner can revoke only its own grant. */
export class CombatStatuses {
  private invulnerable = new Map<CombatId, Map<string, number>>();
  grantInvulnerability(id: CombatId, reason: string, until = Infinity) {
    let grants = this.invulnerable.get(id);
    if (!grants) this.invulnerable.set(id, (grants = new Map()));
    grants.set(reason, until);
  }
  revokeInvulnerability(id: CombatId, reason: string) {
    const grants = this.invulnerable.get(id);
    grants?.delete(reason);
    if (!grants?.size) this.invulnerable.delete(id);
  }
  isInvulnerable(id: CombatId, now: number) {
    const grants = this.invulnerable.get(id);
    if (!grants) return false;
    for (const [reason, until] of grants)
      if (now >= until) grants.delete(reason);
    if (!grants.size) this.invulnerable.delete(id);
    return grants.size > 0;
  }
  forget(id: CombatId) {
    this.invulnerable.delete(id);
  }
  clear() {
    this.invulnerable.clear();
  }
}
