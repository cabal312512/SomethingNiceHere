import type { CompanionKind } from '@snh/contracts/companions';
import type { AuthoredPageEvent, Frame } from './authored-events';

/** A quiet, stationary pair share one uninterrupted card edge until the user joins them. */
export class QuietPair implements AuthoredPageEvent {
  stage = 'together';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  private seat?: { x: number; y: number };
  private layoutVersion = -1;
  private interruptedAt?: number;
  interact(time: number) {
    this.interruptedAt ??= time;
  }
  step(f: Frame) {
    const fire = f.actors.find((a) => a.kind === 'ember')!,
      plum = f.actors.find((a) => a.kind === 'plum')!;
    if (!this.seat || f.layoutVersion !== this.layoutVersion) {
      this.layoutVersion = f.layoutVersion;
      this.seat = f.pairSeat(fire.size * 2.55, fire.size * 1.1);
    }
    for (const [n, a] of [fire, plum].entries()) {
      a.visible = true;
      const face =
        this.interruptedAt !== undefined
          ? 'surprised'
          : (Math.floor(f.time / 2100) + n) % 4 === 0
            ? 'wink'
            : n
              ? 'shy'
              : 'content';
      if (f.held !== a.body)
        f.pose(
          a,
          this.seat.x + (n ? 1 : -1) * fire.size * 0.65,
          this.seat.y - a.body.circle - 1,
          face,
        );
      a.expression = face;
      a.body.angle =
        this.interruptedAt !== undefined
          ? 0
          : Math.sin(f.time * 0.0013 + n) * 0.035;
      a.body.sync();
    }
    if (this.interruptedAt !== undefined) {
      this.stage = 'surprised';
      if (f.time - this.interruptedAt > 850) {
        this.stage = 'released';
        this.finished = true;
      }
    }
  }
  paint() {
    /* The shared SVG expressions provide the whole presentation. */
  }
}
