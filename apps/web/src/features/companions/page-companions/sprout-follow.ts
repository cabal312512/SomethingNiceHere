import type { CompanionKind } from '@snh/contracts/companions';
import { traceProjectedTravel } from '../../../lib/projected-motion';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { PagePoint } from './obstacles';
import type { CompanionExpression } from '../companion-expressions';
import { lookAt } from './event-gaze';

const faces = ['happy', 'looking', 'excited', 'wink', 'twinkle'] as const;
const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

/** Continuous curved flight, with a moving orbit centre and independent mood beats. */
export class SproutFollow implements AuthoredPageEvent {
  stage = 'arriving';
  readonly offscreen = new Set<CompanionKind>(['sprout']);
  readonly cometDash = false;
  readonly finished = false;
  private entered = false;
  private centre?: PagePoint;
  private turn = 0;
  private direction = 1;
  private radius = 82;
  private radiusGoal = 82;
  private angularSpeed = 2.4;
  private angularGoal = 2.4;
  private nextTurn = 0;
  private nextFace = 0;
  private face: CompanionExpression = 'happy';

  step(f: Frame) {
    const leaf = f.actors[0]!;
    const b = leaf.body;
    const scale = leaf.size / 48;
    const pointer = f.pointer ?? { x: f.width * 0.5, y: f.height * 0.4 };
    leaf.visible = true;
    if (!this.centre) {
      this.centre = { ...pointer };
      b.x = f.random() < 0.5 ? -leaf.size : f.width + leaf.size;
      b.y = Math.max(leaf.size, f.height * (0.2 + f.random() * 0.35));
      b.vx = b.vy = 0;
      this.turn = Math.atan2(b.y - pointer.y, b.x - pointer.x);
      this.direction = f.random() < 0.5 ? -1 : 1;
      b.sync();
    }
    lookAt(leaf, pointer);
    const response = 1 - Math.exp(-f.dt * 9);
    const centreVx =
      ((pointer.x - this.centre.x) * response) / Math.max(f.dt, 0.001);
    const centreVy =
      ((pointer.y - this.centre.y) * response) / Math.max(f.dt, 0.001);
    this.centre.x += centreVx * f.dt;
    this.centre.y += centreVy * f.dt;
    if (f.time >= this.nextTurn) {
      // Change intent smoothly instead of hopping between stationary targets.
      this.radiusGoal = 65 + f.random() * 60 + (f.random() < 0.2 ? 40 : 0);
      this.angularGoal = 1.5 + f.random() * 2.8;
      this.nextTurn = f.time + 950 + f.random() * 1600;
    }
    this.radius +=
      (this.radiusGoal - this.radius) * (1 - Math.exp(-f.dt * 2.5));
    this.angularSpeed +=
      (this.angularGoal - this.angularSpeed) * (1 - Math.exp(-f.dt * 2.2));
    const tempo =
      1 +
      Math.sin(f.time * 0.0021) * 0.24 +
      Math.sin(f.time * 0.0047 + 1) * 0.12;
    const omega = this.direction * this.angularSpeed * tempo;
    this.turn += omega * f.dt;
    if (f.time >= this.nextFace) {
      const choices = faces.filter((face) => face !== this.face);
      this.face =
        choices[
          Math.min(choices.length - 1, Math.floor(f.random() * choices.length))
        ]!;
      this.nextFace = f.time + 1100 + f.random() * 1800;
    }
    if (f.held === b) return;

    const radius = this.radius * scale;
    const sin = Math.sin(this.turn),
      cos = Math.cos(this.turn);
    const goal = f.project(
      {
        x: this.centre.x + cos * radius,
        y:
          this.centre.y +
          sin * radius * 0.76 +
          Math.sin(f.time * 0.0033) * leaf.size * 0.12,
      },
      leaf.size,
      leaf.kind,
    );
    const target =
      this.entered && f.navigate
        ? f.navigate(b, b, goal, leaf.size, leaf.kind)
        : goal;
    const dx = target.x - b.x,
      dy = target.y - b.y;
    const direct =
      Math.hypot(target.x - goal.x, target.y - goal.y) < leaf.size * 0.5;
    // Tangent velocity keeps circling a still mouse; distance correction catches a moving one.
    let vx =
      dx * 6.5 +
      (direct ? clamp(centreVx, 650 * scale) - sin * radius * omega : 0);
    let vy =
      dy * 6.5 +
      (direct ? clamp(centreVy, 650 * scale) + cos * radius * omega * 0.76 : 0);
    const maxSpeed = (Math.hypot(dx, dy) > leaf.size * 3 ? 1100 : 650) * scale;
    const speed = Math.hypot(vx, vy);
    if (speed > maxSpeed) {
      vx *= maxSpeed / speed;
      vy *= maxSpeed / speed;
    }
    const dvx = (vx - b.vx) * response,
      dvy = (vy - b.vy) * response;
    const acceleration = Math.hypot(dvx, dvy);
    const blend = Math.min(
      1,
      (3300 * scale * f.dt) / Math.max(1, acceleration),
    );
    b.vx += dvx * blend;
    b.vy += dvy * blend;
    const next = { x: b.x + b.vx * f.dt, y: b.y + b.vy * f.dt };
    const point = this.entered
      ? traceProjectedTravel(b, next, leaf.size, (p, size) =>
          f.project(p, size, leaf.kind),
        ).point
      : next;
    const angle = b.angle;
    f.pose(
      leaf,
      point.x,
      point.y,
      f.time < leaf.reactionUntil ? 'surprised' : this.face,
    );
    const bank = clamp(b.vx * 0.0007 + (vy - b.vy) * 0.0001, 0.4);
    b.angle = angle + (bank - angle) * (1 - Math.exp(-f.dt * 7));
    b.sync();
    if (
      !this.entered &&
      b.x >= leaf.size * 0.55 &&
      b.x <= f.width - leaf.size * 0.55
    ) {
      this.entered = true;
      this.offscreen.clear();
      this.stage = 'following';
    }
  }
  paint() {}
}
