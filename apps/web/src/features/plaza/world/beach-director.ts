import { paintCompanionLink } from '../../companions/companion-effects';
import type { CoreItem as Item } from './core-types';
import type { ActivityHost } from './activity-host';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Sandcastle choreography and the later player-assisted thank-you response. */
export class BeachDirector {
  constructor(private host: ActivityHost) {}
  initialize() {
    const castle = this.host.items.get('castle')!,
      sprout = this.host.items.get('actor-sprout')!;
    for (const [id, x] of [
      ['actor-pebble', castle.body.x - castle.w * 0.63],
      ['actor-tide', castle.body.x + castle.w * 0.63],
      [sprout.id, castle.body.x - castle.w * 0.83 - 65 * this.host.size],
    ] as const) {
      const actor = this.host.items.get(id)!;
      actor.body.x = actor.homeX = x;
      if (actor === sprout) {
        actor.body.y = Math.min(
          this.host.height * 0.5,
          this.host.floor - 270 * this.host.size,
        );
        actor.mode = 'hover';
        actor.expression = 'looking';
      }
      actor.homeY = actor.body.y;
      actor.body.sync();
    }
    sprout.body.group = 91;
    this.host.items.get('shell')!.body.group = 91;
  }
  get controllingSprout() {
    return (
      this.host.activity === 'playing' &&
      this.host.time >= 2200 &&
      this.host.time < 27400
    );
  }
  control(item: Item) {
    if (
      this.host.activity === 'playing' &&
      item.id === 'shell' &&
      this.host.time >= 2200 &&
      this.host.time < 12800
    )
      return { from: 2200, until: 12800 };
  }
  paintLink(ctx: CanvasRenderingContext2D, scale: number) {
    const sprout = this.host.items.get('actor-sprout');
    if (
      this.host.activity === 'playing' &&
      this.host.cues.has(21) &&
      this.host.time < 27400 &&
      sprout
    ) {
      const partner = this.host.items.get('actor-tide');
      if (partner)
        paintCompanionLink(
          ctx,
          {
            x: sprout.body.x * scale,
            y: (sprout.body.y + sprout.h * 0.24) * scale,
          },
          {
            x: partner.body.x * scale,
            y: (partner.body.y - partner.h * 0.32) * scale,
          },
          this.host.time,
        );
    }
  }
  direct() {
    const sprout = this.host.items.get('actor-sprout');
    const castle = this.host.items.get('castle');
    if (!castle) {
      this.host.interrupt();
      return;
    }
    const partner = this.host.items.get('actor-tide'),
      left = this.host.items.get('actor-pebble'),
      rightX = castle.body.x + castle.w * 0.63,
      roof = castle.body.y - castle.h * 0.43;
    this.host.cue(2, 650, () => {
      this.host.speak(left, 14, true);
      this.host.hop([left], 330, 'excited');
    });
    this.host.cue(3, 1600, () => this.host.hop([left], 330, 'excited'));
    if (this.host.time >= 12800 && sprout && partner) {
      this.host.cue(20, 12800, () => {
        const shell = this.host.items.get('shell');
        if (shell) {
          shell.body.group = 0;
          shell.body.vx = 0;
        }
        sprout.mode = 'fly';
        this.host.expression(sprout, 'flying');
      });
      if (this.host.time < 20000) {
        const t = clamp((this.host.time - 15400) / 4200, 0, 1),
          horizontal = clamp(t / 0.55, 0, 1),
          descent = clamp((t - 0.55) / 0.45, 0, 1);
        this.host.guide(
          sprout.id,
          castle.body.x + (rightX - castle.body.x) * horizontal,
          (roof - 100 * this.host.size) * (1 - descent) +
            (this.host.floor - 145 * this.host.size) * descent,
        );
        this.host.guide(partner.id, rightX);
      } else {
        this.host.cue(21, 20000, () => {
          partner.body.group = 91;
          sprout.body.group = 91;
          this.host.expression(partner, 'looking');
        });
        const t = clamp((this.host.time - 20000) / 6500, 0, 1),
          rise = clamp(t / 0.45, 0, 1),
          across = clamp((t - 0.45) / 0.55, 0, 1),
          x = rightX + (castle.body.x + 10 * this.host.size - rightX) * across,
          y =
            (this.host.floor - partner.h * 0.38) * (1 - rise) +
            (roof - partner.h * 0.38 - 10 * this.host.size) * rise;
        this.host.guide(partner.id, x, y);
        this.host.guide(
          sprout.id,
          x - 28 * this.host.size,
          y - 105 * this.host.size,
        );
        this.host.cue(22, 26000, () => {
          this.host.expression(partner, 'happy');
          this.host.expression(sprout, 'happy');
          this.host.effect(partner);
        });
      }
      this.host.cue(23, 15400, () => {
        this.host.speak(partner, 13, true);
        this.host.hop([partner], 350, 'excited');
      });
      this.host.cue(24, 16400, () => this.host.hop([partner], 350, 'excited'));
      if (left) {
        const attemptX = castle.body.x - castle.w * 0.5 - left.w * 0.32;
        this.host.guide(
          left.id,
          this.host.time < 26600
            ? castle.body.x - castle.w * 0.63
            : this.host.time < 30400
              ? attemptX
              : attemptX - 55 * this.host.size,
        );
        for (const [cue, at] of [
          [25, 26600],
          [26, 27700],
          [27, 28800],
        ] as const)
          this.host.cue(cue, at, () => {
            this.host.hop([left], 410, 'determined');
            left.body.vx = 75 * this.host.size;
          });
        this.host.cue(28, 30400, () => {
          this.host.expression(left, 'disappointed');
          left.until = this.host.time + 7000;
        });
      }
      if (this.host.time > 32000) this.host.finish({ pebble: 'disappointed' });
      return;
    }
    const t = clamp((this.host.time - 2200) / 10000, 0, 1),
      startX =
        sprout?.homeX ?? castle.body.x - castle.w * 0.83 - 65 * this.host.size,
      startY = sprout?.homeY ?? this.host.height * 0.5,
      shell = this.host.items.get('shell');
    this.host.guide('actor-pebble', castle.body.x - castle.w * 0.63);
    this.host.guide('actor-tide', castle.body.x + castle.w * 0.63);
    this.host.guide(
      'actor-sprout',
      startX + (castle.body.x - startX) * t,
      (1 - t) * startY +
        t * (roof - 100 * this.host.size) -
        Math.sin(t * Math.PI) * 65 * this.host.size,
    );
    if (this.host.time >= 2200)
      this.host.guide(
        'shell',
        (shell?.homeX ?? 300) + (castle.body.x - (shell?.homeX ?? 300)) * t,
        (1 - t) * (shell?.homeY ?? this.host.floor - 30 * this.host.size) +
          t * (roof - 20 * this.host.size) -
          Math.sin(t * Math.PI) * 140 * this.host.size,
      );
    if (this.host.time > 2500 && this.host.time < 7500)
      this.host.guide('bucket', 760);
    this.host.cue(0, 3600, () => this.host.speak(sprout, 2, true));
    this.host.cue(1, 8000, () =>
      this.host.speak(this.host.items.get('actor-pebble'), 3, true),
    );
    for (const at of [5500, 7000, 9300])
      this.host.cue(at, at, () => {
        const p = this.host.items.get('actor-pebble');
        if (p) {
          p.body.vy = -105;
          this.host.expression(p, 'determined');
        }
        this.host.burst(
          castle.body.x - castle.w * 0.35,
          this.host.floor - 15,
          '#efce91',
          8,
          75,
        );
      });
  }

  moved(item: Item) {
    if (item.prop !== 'castle' || item.fixed || item.displaced) return;
    if (
      Math.hypot(item.body.x - item.homeX, item.body.y - item.homeY) >
        Math.max(18 * this.host.size, item.w * 0.1) ||
      Math.abs(item.body.angle) > 0.18
    )
      item.displaced = true;
  }
  dropped(item: Item) {
    if (
      item.actor !== 'pebble' ||
      !this.host.cues.has(25) ||
      this.host.cues.has(40)
    )
      return;
    const castle = this.host.items.get('castle');
    if (!castle || castle.displaced) return;
    const roof = castle.body.y - castle.h * 0.43,
      feet = item.body.y + item.h * 0.38;
    if (
      Math.abs(item.body.x - castle.body.x) < castle.w * 0.19 &&
      feet < roof + 12 * this.host.size &&
      feet > roof - item.h
    ) {
      item.placedAt = this.host.time;
      item.restingAt = undefined;
      item.next = Math.max(item.next, this.host.time + 4000);
    }
  }
  afterPhysics() {
    const castle = this.host.items.get('castle'),
      left = this.host.items.get('actor-pebble');
    if (!castle || !left) return;
    this.moved(castle);
    if (left.placedAt === undefined) return;
    if (
      !this.host.cues.has(25) ||
      castle.displaced ||
      this.host.cues.has(40) ||
      this.host.time - left.placedAt > 3500
    ) {
      left.placedAt = left.restingAt = undefined;
      return;
    }
    const roof = castle.body.y - castle.h * 0.43,
      feet = left.body.y + left.h * 0.38;
    // The shell can still be resting on the roof after the activity. Standing
    // on it also counts as being helped onto the castle, without widening the
    // trigger to companions merely passing above the roof.
    const shell = this.host.items.get('shell'),
      shellBounds = shell?.body.aabb,
      landing =
        shellBounds &&
        Math.abs(shellBounds.maxY - roof) < 8 * this.host.size &&
        left.body.x > shellBounds.minX &&
        left.body.x < shellBounds.maxX
          ? shellBounds.minY
          : roof;
    if (
      this.host.held(left) ||
      Math.abs(left.body.x - castle.body.x) > castle.w * 0.19 ||
      Math.abs(feet - landing) > 12 * this.host.size ||
      Math.abs(left.body.vy) > 50 * this.host.size
    ) {
      left.restingAt = undefined;
      return;
    }
    left.restingAt ??= this.host.time;
    if (this.host.time - left.restingAt < 180) return;
    // This deliberate response takes priority over the earlier pickup chatter.
    for (const actor of this.host.items.values()) {
      actor.bubble = undefined;
      actor.bubbleUntil = 0;
    }
    this.host.clearReply();
    // Player-earned gratitude must still work if pickup chatter used the scripted line budget.
    if (this.host.speak(left, 15, true) || this.host.speak(left, 15)) {
      this.host.cues.add(40);
      this.host.expression(left, 'happy');
      left.until = this.host.time + 3400;
      left.next = this.host.time + 5000;
      this.host.delaySpeech(this.host.time + 18000);
      this.host.hop([left], 260);
    }
    left.placedAt = left.restingAt = undefined;
  }
}
