import {
  companionAttributes,
  objectHealth,
} from '@snh/contracts/entity-attributes';
import { habitatV2Health } from '@snh/contracts/companions';
import type { CoreSnapshot } from './core-types';

/** Legacy in-memory scene snapshots may survive a development hot reload. Never rescale twice. */
export function restoreCoreHealth(saved: CoreSnapshot['items'][number]) {
  if (saved.fragment)
    return (saved.maxHp ?? 1) <= 1
      ? {
          ...saved,
          hp: saved.hp > 0 ? objectHealth.fragment : 0,
          maxHp: objectHealth.fragment,
        }
      : saved;
  if (saved.actor) {
    const maxHp = companionAttributes[saved.actor].hp;
    if (saved.maxHp === maxHp) return saved;
    const ratio = Math.min(
      1,
      Math.max(0, saved.hp / (saved.maxHp ?? habitatV2Health[saved.actor])),
    );
    return { ...saved, hp: ratio * maxHp, maxHp };
  }
  if (saved.maxHp !== undefined) return saved;
  // Authored scenery was migrated from the previous scale before adopting shared damage units.
  return { ...saved, hp: saved.hp * 8, maxHp: Math.max(1, saved.hp * 8) };
}
