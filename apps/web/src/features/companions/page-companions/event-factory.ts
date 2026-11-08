import { BringAFriend } from './bring-a-friend';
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
import { SoloVisit, PuddingHello, NoVisit } from './simple-visits';
import { CatchAStar } from './catch-a-star';
import { SproutFollow } from './sprout-follow';
import { MushroomWatch } from './mushroom-watch';
import { PlayfulBumps } from './playful-bumps';

const scripts: Record<PageEventId, () => AuthoredPageEvent> = {
  'bring-a-friend': () => new BringAFriend(),
  'endless-chase': () => new EndlessChase(),
  'brothers-tug': () => new BrothersTug(),
  'companion-battle': () => new CompanionBattle(),
  'cloud-patrol': () => new CloudPatrol(),
  'lantern-walk': () => new LanternWalk(),
  'quiet-pair': () => new QuietPair(),
  'calculator-ambush': () => new CalculatorAmbush(),
  'solo-visitor': () => new SoloVisit(),
  'pudding-hello': () => new PuddingHello(),
  'catch-a-star': () => new CatchAStar(),
  'sprout-follow': () => new SproutFollow(),
  'mushroom-watch': () => new MushroomWatch(),
  'playful-bumps': () => new PlayfulBumps(),
  none: () => new NoVisit(),
};
export function createPageEvent(id: PageEventId) {
  return scripts[id]();
}
