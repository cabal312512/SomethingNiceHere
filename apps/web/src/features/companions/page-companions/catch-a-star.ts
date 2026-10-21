import type { CompanionKind } from '@snh/contracts/companions';
import { traceProjectedTravel } from '../../../lib/projected-motion';
import { EntityDamage } from '../../entities/damage';
import { CompanionCombat, type Combatant } from '../companion-combat';
import { paintCompanionCombat } from '../companion-combat-paint';
import { emitCometBlink } from '../comet-effects';
import { emitCompanionBurst } from '../companion-effects';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { PagePoint } from './obstacles';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const starChaseTiming = {
  escapes: 100,
  dash: 240,
  cooldown: 180,
  thanks: 1900,
} as const;

/** A pointer game with local choreography; blink, dash trail and final wave use shared art. */
export class CatchAStar implements AuthoredPageEvent {
  stage = 'waiting';
  readonly offscreen = new Set<CompanionKind>();
  finished = false;
  escapes = 0;
  private frame?: Frame;
  private position?: PagePoint;
  private flight?: { from: PagePoint; to: PagePoint; start: number };
  private nextEscape = 0;
  private caughtAt?: number;
  private explosionAt?: number;
  private readonly combat = new CompanionCombat(new EntityDamage(false));
  get cometDash() {
    return !!this.flight;
  }
  pointer(point: PagePoint, time: number, pressed: boolean) {
    const f = this.frame,
      star = f?.actors[0];
    if (!f || !star?.visible) return false;
    if (this.flight) return true;
    if (this.escapes >= starChaseTiming.escapes) return false;
    if (
      !pressed &&
      Math.hypot(point.x - star.body.x, point.y - star.body.y) >
        star.size * 1.35
    )
      return false;
    // Holding the pointer nearby cannot consume the whole game in one frame.
    if (time < this.nextEscape) return true;
    this.nextEscape = time + starChaseTiming.cooldown;
    const from = { x: star.body.x, y: star.body.y };
    const candidates = [
      ...Array.from({ length: 6 }, () => f.randomPosition(star.size)),
      ...[
        [0.12, 0.18],
        [0.88, 0.18],
        [0.12, 0.85],
        [0.88, 0.85],
      ].map(([x, y]) =>
        f.project({ x: f.width * x!, y: f.height * y! }, star.size, 'comet'),
      ),
    ];
    const score = (p: PagePoint) =>
      Math.min(
        Math.hypot(p.x - point.x, p.y - point.y),
        Math.hypot(p.x - from.x, p.y - from.y),
      );
    const distant = candidates
      .slice(0, 6)
      .filter((p) => score(p) > Math.min(f.width, f.height) * 0.32);
    const to = distant.length
      ? distant[
          Math.min(distant.length - 1, Math.floor(f.random() * distant.length))
        ]!
      : candidates.reduce((best, p) => (score(p) > score(best) ? p : best));
    const path = traceProjectedTravel(from, to, star.size, (p, size) =>
      f.project(p, size, 'comet'),
    );
    this.escapes++;
    star.speech = undefined;
    if (f.random() < 0.55 || path.normal) {
      for (const particle of f.particles)
        if (particle.cometTrail) particle.life = 0;
      emitCometBlink(f.particles, from, to, star.size);
      this.position = to;
      f.pose(star, to.x, to.y, this.escapes % 2 ? 'wink' : 'excited');
      star.body.vx = star.body.vy = star.body.angle = 0;
      star.body.sync();
      this.stage =
        this.escapes === starChaseTiming.escapes ? 'tired' : 'waiting';
    } else {
      this.flight = { from, to, start: time };
      this.stage = 'dashing';
    }
    return true;
  }
  interact(time: number) {
    if (
      this.escapes < starChaseTiming.escapes ||
      this.flight ||
      this.caughtAt !== undefined
    )
      return;
    this.caughtAt = time;
    this.stage = 'caught';
    const star = this.frame!.actors[0]!;
    star.speech = { line: 'persistence', until: time + starChaseTiming.thanks };
    star.expression = 'hurt';
  }
  step(f: Frame) {
    this.frame = f;
    const star = f.actors[0]!;
    if (!this.position) {
      this.position = f.project(
        { x: f.width * 0.16, y: Math.max(90, f.height * 0.16) },
        star.size,
        'comet',
      );
      star.visible = true;
      star.speech = { line: 'catch-me', until: f.time + 2600 };
    }
    if (this.explosionAt !== undefined) {
      this.combat.step(f.dt, f.time, [], f.particles, f.random, {
        width: f.width,
        height: f.height,
      });
      if (!this.combat.waves.length) {
        this.finished = true;
        this.stage = 'gone';
      }
      return;
    }
    if (
      this.caughtAt !== undefined &&
      f.time >= this.caughtAt + starChaseTiming.thanks
    ) {
      const owner: Combatant = {
        ...star.body,
        kind: 'comet',
        size: star.size,
        team: 0,
      };
      this.combat.releaseWave(owner, f.time, [], f);
      emitCompanionBurst(
        f.particles,
        star.body.x,
        star.body.y,
        '#d3b3ff',
        48,
        2.8,
        f.random,
      );
      for (const particle of f.particles)
        if (particle.cometTrail) particle.life = 0;
      f.defeat(star);
      star.speech = undefined;
      this.explosionAt = f.time;
      this.stage = 'exploding';
      return;
    }
    if (this.caughtAt !== undefined && f.held === star.body)
      this.position = { x: star.body.x, y: star.body.y };
    let point = this.position;
    if (this.flight) {
      const { from, to, start } = this.flight;
      const t = clamp((f.time - start) / starChaseTiming.dash);
      const ease = 1 - (1 - t) ** 3;
      point = {
        x: from.x + (to.x - from.x) * ease,
        y: from.y + (to.y - from.y) * ease,
      };
      if (t >= 1) {
        this.position = to;
        this.flight = undefined;
        this.stage =
          this.escapes === starChaseTiming.escapes ? 'tired' : 'waiting';
      }
    }
    const face =
      this.caughtAt !== undefined
        ? 'hurt'
        : this.escapes >= starChaseTiming.escapes
          ? Math.floor(f.time / 1300) % 2
            ? 'straining'
            : 'yawning'
          : (['excited', 'wink', 'happy', 'twinkle'] as const)[
              (this.escapes + Math.floor(f.time / 1800)) % 4
            ]!;
    if (f.held !== star.body) {
      point = f.project(point, star.size, 'comet');
      f.pose(star, point.x, point.y, face);
      if (!this.flight) star.body.vx = star.body.vy = star.body.angle = 0;
      star.body.sync();
    }
    star.expression = face;
  }
  paint(
    ctx: CanvasRenderingContext2D,
    time: number,
    foreground?: CanvasRenderingContext2D,
  ) {
    if (this.frame)
      paintCompanionCombat(
        ctx,
        this.combat,
        time,
        this.frame.width,
        this.frame.height,
        foreground,
      );
  }
  dispose() {
    this.combat.stop();
    this.frame = undefined;
    this.flight = undefined;
  }
}
