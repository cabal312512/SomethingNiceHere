import { calculatorReaction } from './calculator-reaction';
import {
  driveCompanionRoll,
  isRollingCompanion,
} from './companion-locomotion.js';
import { CometFlight } from './comet-behavior';
import { chooseCloudMotion, steerCloud } from './cloud-behavior';
import { sproutTints } from '@snh/contracts/companions';
import {
  chooseSproutExcursion,
  advanceSproutExcursion,
} from './sprout-behavior';
import { emitSproutTrail, type CompanionParticle } from './companion-effects';
import type { HabitatItem } from './habitat-types';
type MotionFrame = {
  time: number;
  width: number;
  height: number;
  scale: number;
  gravity: number;
  reduced: boolean;
  random: () => number;
  particles: CompanionParticle[];
  items: ReadonlyMap<string, HabitatItem>;
  trick(item: HabitatItem): void;
  spark(x: number, y: number, color: string, count: number): void;
};
/** Keep the original 60 Hz pull/damping, integrating the same response over elapsed time. */
export function steerHabitatHover(
  body: { x: number; y: number; vx: number; vy: number },
  targetY: number,
  targetX: number | undefined,
  gravity: number,
  dt: number,
  time: number,
) {
  const blendY = -Math.expm1(Math.log1p(-0.025) * dt * 60);
  body.vy +=
    ((targetY - body.y) * (0.035 / 0.025) - body.vy) * blendY - gravity * dt;
  if (targetX !== undefined) {
    const blendX = -Math.expm1(Math.log1p(-0.035) * dt * 60);
    body.vx += ((targetX - body.x) * (0.018 / 0.035) - body.vx) * blendX;
  } else body.vx += Math.sin(time * 0.0014) * 0.7 * dt * 60;
}
/** Decisions and motion only: registration, hatching, damage, speech, rendering and saving stay with the habitat. */
export class HabitatCompanionMotion {
  private cometFlight = new CometFlight();
  step(item: HabitatItem, f: MotionFrame, elapsed: number) {
    const b = item.body;
    let updated = false;
    const kind = item.member!.kind;
    if (kind === 'calculator') {
      const face = calculatorReaction(b).active(f.time)
        ? 'crying'
        : 'unimpressed';
      if (item.expression !== face) {
        item.expression = face;
        updated = true;
      }
      return updated;
    }
    if (kind === 'cloud' && item.cloud) {
      const c = item.cloud;
      chooseCloudMotion(c, f.time, f.width, f.height, f.random);
      if (
        c.mode !== 'sleep' &&
        item.nextTrick < f.time &&
        item.emoteUntil < f.time &&
        item.thrownUntil < f.time
      ) {
        f.trick(item);
        updated = true;
      }
      const expression = c.mode === 'sleep' ? 'sleepy' : 'content';
      if (f.time > item.emoteUntil && item.expression !== expression) {
        item.expression = expression;
        updated = true;
      }
      if (c.mode !== 'land' && item.thrownUntil < f.time) {
        b.wake();
        if (c.mode === 'sleep') {
          b.vx *= Math.exp((-6 * elapsed) / 1000);
          b.vy *= Math.exp((-6 * elapsed) / 1000);
        } else {
          steerCloud(b, c, f.time, elapsed / 1000, Math.max(0.45, f.scale));
        }
        b.vy -= (f.gravity * elapsed) / 1000;
      } else if (c.mode === 'land' && item.nextHop < f.time) {
        if (b.y > f.height - item.h - 25) b.vy = -65 * f.scale;
        item.nextHop = f.time + 3000;
      }
      b.omega += ((-b.angle * 5 - b.omega * 2) * elapsed) / 1000;
      return updated;
    }
    if (kind === 'comet' && item.thrownUntil < f.time) {
      if (item.nextTrick < f.time && item.emoteUntil < f.time) {
        f.trick(item);
        updated = true;
      }
      const expression = this.cometFlight.update(
        b,
        item.w,
        f.time,
        elapsed / 1000,
        {
          width: f.width,
          height: f.height,
          floor: f.height - 15,
        },
        f.particles,
        f.reduced,
        f.random,
      );
      b.vy -= (f.gravity * elapsed) / 1000;
      if (f.time > item.emoteUntil && item.expression !== expression) {
        item.expression = expression;
        updated = true;
      }
      return updated;
    }
    if (kind === 'sprout' && (item.nextTint ?? 0) < f.time) {
      item.tone =
        ((item.tone ?? 0) +
          1 +
          Math.floor(f.random() * (sproutTints.length - 1))) %
        sproutTints.length;
      item.nextTint = f.time + 6500 + f.random() * 5500;
      updated = true;
    }
    if (kind === 'sprout' && f.time > item.thrownUntil) {
      const space = {
        width: f.width,
        height: f.height,
        floor: f.height - 15,
        gravity: f.gravity,
      };
      if (!item.excursion && f.time > item.nextHop) {
        item.excursion = chooseSproutExcursion(
          { x: b.x, y: b.y, w: item.w },
          f.time,
          space,
          f.random,
        );
        if (item.excursion) {
          item.nextHop = item.excursion.end + 1800 + f.random() * 2200;
          item.flyUntil = item.hoverUntil = 0;
        }
      }
      if (item.excursion) {
        const motion = advanceSproutExcursion(
          item.excursion,
          b,
          f.time,
          elapsed / 1000,
          space,
        );
        if (motion) {
          if (motion.levitating) b.vy -= (f.gravity * elapsed) / 1000;
          if (item.expression !== motion.expression) {
            item.expression = motion.expression;
            updated = true;
          }
          item.emoteUntil = item.excursion.end;
          if (!f.reduced)
            emitSproutTrail(
              f.particles,
              {
                x: b.x,
                y: b.y,
                vx: b.vx,
                vy: b.vy,
                w: item.w,
                h: item.h,
                dashing: item.excursion?.kind === 'dash',
                expression: item.expression,
              },
              f.time,
              elapsed,
              motion.hovering,
              f.random,
            );
          return updated;
        }
        item.excursion = undefined;
        item.emoteUntil = f.time;
      }
    }
    if (item.emoteUntil < f.time && item.expression !== 'idle') {
      item.expression = 'idle';
      updated = true;
    }
    const grounded = b.y > f.height - item.h * 0.8 - 14 || b.sleeping;
    if (
      kind !== 'sprout' &&
      item.nextTrick < f.time &&
      item.emoteUntil < f.time &&
      item.thrownUntil < f.time &&
      (grounded || kind === 'cloud')
    ) {
      f.trick(item);
      updated = true;
    }
    if (item.nextHop < f.time) {
      item.nextHop =
        f.time +
        (kind === 'pudding' || kind === 'pebble'
          ? 4200
          : kind === 'moss'
            ? 5600
            : kind === 'plum'
              ? 3500
              : kind === 'ember'
                ? 1700
                : 2400) +
        f.random() * 2000;
      if (grounded) {
        b.wake();
        b.vy =
          -(kind === 'ember'
            ? 150
            : kind === 'comet'
              ? 145
              : kind === 'moss'
                ? 48
                : kind === 'pudding'
                  ? 62
                  : 85) * f.scale;
        b.vx =
          (f.random() - 0.5) *
          (kind === 'tide'
            ? 105
            : kind === 'moss'
              ? 15
              : kind === 'plum'
                ? 32
                : 55) *
          f.scale;
        if (kind === 'pebble' || kind === 'tide') {
          b.vy = Math.min(0, b.vy + 85 * f.scale);
          const sibling = [...f.items.values()].find(
            (i) => i.member?.kind === (kind === 'pebble' ? 'tide' : 'pebble'),
          );
          if (sibling)
            b.vx +=
              Math.sign(sibling.body.x - b.x) *
              (kind === 'pebble' ? 12 : 24) *
              f.scale;
        }
        if (kind === 'lantern') {
          item.expression = 'happy';
          item.emoteUntil = f.time + 1000;
          f.spark(b.x, b.y, '#ffdf8d', 4);
          updated = true;
        }
      }
      if (kind === 'sprout') {
        const choice = f.random();
        item.flyUntil = 0;
        item.hoverUntil = 0;
        item.targetX = f.width * (0.18 + f.random() * 0.63);
        item.targetY = f.height * (0.23 + f.random() * 0.35);
        if (choice < 0.42) {
          if (grounded) {
            b.vy = -(95 + f.random() * 65) * f.scale;
            b.vx = (f.random() - 0.5) * 110 * f.scale;
          }
          item.expression = 'idle';
          item.emoteUntil = f.time + 500;
          item.nextHop = f.time + 2500 + f.random() * 2700;
        } else if (choice < 0.73) {
          item.hoverUntil = f.time + 2700 + f.random() * 2500;
          item.expression = 'looking';
          item.emoteUntil = item.hoverUntil;
          item.nextHop = item.hoverUntil + 1000 + f.random() * 1500;
        } else {
          item.flyUntil = f.time + 1700 + f.random() * 1900;
          item.expression = 'flying';
          item.emoteUntil = item.flyUntil;
          item.nextHop = item.flyUntil + 1300 + f.random() * 1800;
        }
        updated = true;
      } else if (kind === 'cloud' && f.random() < 0.4) {
        item.flyUntil = f.time + 900;
        item.expression = 'flying';
        item.emoteUntil = item.flyUntil;
        updated = true;
      }
    }
    if (item.flyUntil > f.time || (item.hoverUntil ?? 0) > f.time) {
      b.wake();
      const hovering = (item.hoverUntil ?? 0) > f.time;
      const targetY =
        kind === 'sprout'
          ? (item.targetY ?? f.height * 0.4) +
            Math.sin(f.time * (hovering ? 0.0015 : 0.002)) * (hovering ? 6 : 18)
          : f.height * 0.46 + Math.sin(f.time * 0.002) * f.height * 0.12;
      steerHabitatHover(
        b,
        targetY,
        kind === 'sprout'
          ? (item.targetX ?? f.width * 0.5) +
              Math.sin(f.time * 0.0012) * (hovering ? 10 : 30)
          : undefined,
        f.gravity,
        elapsed / 1000,
        f.time,
      );
      if (kind === 'sprout' && !f.reduced)
        emitSproutTrail(
          f.particles,
          {
            x: b.x,
            y: b.y,
            vx: b.vx,
            vy: b.vy,
            w: item.w,
            h: item.h,
            expression: item.expression,
          },
          f.time,
          elapsed,
          hovering,
          f.random,
        );
    }
    if (isRollingCompanion(kind)) driveCompanionRoll(b, elapsed / 1000);
    else b.omega += ((-b.angle * 5 - b.omega * 2) * elapsed) / 1000;

    return updated;
  }
}
