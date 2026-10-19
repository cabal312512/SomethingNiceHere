import type { PageEventId } from './event-selection';
import {
  BrothersTug,
  EndlessChase,
  type AuthoredPageEvent,
} from './authored-events';
import { CompanionBattle } from './battle-event';
import { CloudPatrol } from './cloud-patrol';
import { LanternWalk } from './lantern-walk';
import { QuietPair } from './quiet-pair';
import { CalculatorAmbush } from './calculator-ambush';

const scripts: Record<
  Exclude<PageEventId, 'bring-a-friend'>,
  () => AuthoredPageEvent
> = {
  'endless-chase': () => new EndlessChase(),
  'brothers-tug': () => new BrothersTug(),
  'companion-battle': () => new CompanionBattle(),
  'cloud-patrol': () => new CloudPatrol(),
  'lantern-walk': () => new LanternWalk(),
  'quiet-pair': () => new QuietPair(),
  'calculator-ambush': () => new CalculatorAmbush(),
};
export function createPageEvent(id: PageEventId) {
  return id === 'bring-a-friend' ? undefined : scripts[id]();
}
