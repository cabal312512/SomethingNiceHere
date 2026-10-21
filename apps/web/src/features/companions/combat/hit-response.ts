import { companionHitWindow } from '../companion-reactions';
import {
  combatId,
  combatKnockback,
  type CombatId,
  type CombatPoint,
  type CombatTarget,
} from './model';

/** Owns only accepted-hit feedback and pending impulses, independent of skill lifetimes. */
export class CombatHitResponse {
  readonly hurt = new Map<CombatId, number>();
  readonly flash = new Map<CombatId, number>();
  private readonly impulses = new Map<CombatId, CombatPoint>();
  hit(target: CombatTarget, now: number, source?: CombatPoint, force = 0) {
    const id = combatId(target),
      window = companionHitWindow(now);
    this.hurt.set(id, window.hurtUntil);
    this.flash.set(id, window.flashUntil);
    if (!force || !source) return;
    const dx = target.x - source.x,
      dy = target.y - source.y;
    const distance = Math.hypot(dx, dy) || 1;
    const impulse = this.impulses.get(id) ?? { x: 0, y: 0 };
    impulse.x += (dx / distance) * force;
    impulse.y += (dy / distance) * force;
    const scale = Math.min(
      1,
      (target.size * combatKnockback.limit) /
        (Math.hypot(impulse.x, impulse.y) || 1),
    );
    impulse.x *= scale;
    impulse.y *= scale;
    this.impulses.set(id, impulse);
  }
  takeImpulse(id: CombatId) {
    const impulse = this.impulses.get(id);
    this.impulses.delete(id);
    return impulse;
  }
  forget(id: CombatId) {
    this.hurt.delete(id);
    this.flash.delete(id);
    this.impulses.delete(id);
  }
  clear() {
    this.hurt.clear();
    this.flash.clear();
    this.impulses.clear();
  }
}
