import type { CompanionKind } from '@snh/contracts/companions';
import type { AuthoredPageEvent, Frame } from './authored-events';

/** A deliberate quiet draw finishes immediately without introducing any actors. */
export class NoVisit implements AuthoredPageEvent {
  readonly stage = 'quiet';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  readonly finished = true;
  readonly allowsEncounter = false;
  step() {}
  paint() {}
}

/** These visits hand ownership straight back to the ordinary page behaviours. */
export class SoloVisit implements AuthoredPageEvent {
  stage = 'visiting';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  allowsEncounter = false;
  step(f: Frame) {
    if (this.finished) return;
    const kind = f.random() < 0.5 ? 'sprout' : 'cloud';
    for (const a of f.actors) {
      a.visible = a.kind === kind;
      if (!a.visible) continue;
      const point = f.randomPosition(a.size);
      f.pose(a, point.x, point.y, 'content');
      if (a.cloud) {
        a.cloud.x = point.x;
        a.cloud.y = point.y;
        a.cloud.mode = 'float';
        a.cloud.until = f.time + 4500;
      }
    }
    this.allowsEncounter = kind === 'sprout';
    this.stage = 'released';
    this.finished = true;
  }
  paint() {}
}

export class PuddingHello implements AuthoredPageEvent {
  stage = 'greeting';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  step(f: Frame) {
    if (this.finished) return;
    const pudding = f.actors[0]!;
    const seat = f.pairSeat(pudding.size * 1.1, pudding.size);
    if (!seat.support) {
      pudding.visible = false;
      return;
    }
    pudding.visible = true;
    f.pose(pudding, seat.x, seat.y - pudding.body.circle - 1, 'happy');
    pudding.speech = { line: 'here', until: f.time + 2400 };
    this.stage = 'released';
    this.finished = true;
  }
  paint() {}
}
