import type { CompanionKind } from '@snh/contracts/companions';
import type { AuthoredPageEvent, Frame } from './authored-events';
import { lookAt } from './event-gaze';

export const mushroomWatchDelay = { minimum: 120_000, spread: 60_000 } as const;

/** The page must stay active for a while before its quiet corner visitor arrives. */
export class MushroomWatch implements AuthoredPageEvent {
  stage = 'waiting';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  private arrival?: number;
  private nextSurprise = 0;
  private surprisedUntil = 0;
  interact() {
    if (this.stage === 'waiting') return;
    this.finished = true;
    this.offscreen.clear();
    this.stage = 'released';
  }
  step(f: Frame) {
    const mushroom = f.actors[0]!;
    this.arrival ??=
      mushroomWatchDelay.minimum + f.random() * mushroomWatchDelay.spread;
    mushroom.visible = f.time >= this.arrival;
    if (!mushroom.visible) return;
    const progress = Math.min(1, (f.time - this.arrival) / 1900);
    const p = progress * progress * (3 - 2 * progress);
    const left =
      Math.max(
        mushroom.body.circle,
        mushroom.size * (mushroom.contact?.left ?? 0.45),
      ) + 8;
    const floor =
      f.height -
      6 -
      Math.max(
        mushroom.body.circle,
        mushroom.size * (mushroom.contact?.bottom ?? 0.45),
      );
    if (progress < 1) {
      this.stage = 'peeking';
      this.offscreen.add('moss');
    } else {
      this.stage = 'watching';
      this.offscreen.clear();
    }
    if (f.time >= this.nextSurprise) {
      this.nextSurprise = f.time + 5500 + f.random() * 8000;
      this.surprisedUntil = f.time + 650 + f.random() * 500;
    }
    if (f.held !== mushroom.body)
      f.pose(
        mushroom,
        -mushroom.size + (left + mushroom.size) * p,
        floor + mushroom.size * 0.3 * (1 - p),
        f.time < this.surprisedUntil ? 'surprised' : 'idle',
      );
    mushroom.body.angle = 0;
    mushroom.body.sync();
    lookAt(mushroom, f.pointer);
  }
  paint() {}
}
