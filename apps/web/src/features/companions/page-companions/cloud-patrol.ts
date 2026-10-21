import { steerCloud, wakeCloud } from '../cloud-behavior';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { CompanionKind } from '@snh/contracts/companions';
import { eventStage } from './event-stage';
// Contact coordinates follow the shared 100 × 110 artwork: cloud crown y=28,
// sprout bottom y=95. Account for the SVG's vertical padding, not its box edges.
export function cloudSeatOffset(cloudSize: number, riderSize: number) {
  return (cloudSize * 27 + riderSize * 40) / 110 - 1;
}
const route = [
  [0.14, 0.2],
  [0.48, 0.13],
  [0.84, 0.23],
  [0.88, 0.62],
  [0.64, 0.86],
  [0.18, 0.81],
  [0.13, 0.48],
  [0.5, 0.46],
] as const;
/** A seated tour, with the shared cloud flight and normal roaming after interaction. */
export class CloudPatrol implements AuthoredPageEvent {
  stage = 'patrolling';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  private initialized = false;
  private waypoint = 0;
  private stalled = 0;
  private frame?: Frame;
  interact(time: number) {
    if (this.finished) return;
    this.finished = true;
    this.stage = 'released';
    for (const a of this.frame?.actors ?? []) {
      a.plan = undefined;
      a.reactionUntil = time + 700;
      a.expression = 'happy';
      a.body.vx = a.body.vy = a.body.angle = 0;
      a.body.sync();
      if (a.cloud) wakeCloud(a.cloud, time);
    }
  }
  step(f: Frame) {
    this.frame = f;
    if (this.finished) return;
    const cloud = f.actors.find((a) => a.kind === 'cloud')!;
    const leaf = f.actors.find((a) => a.kind === 'sprout')!;
    const offset = cloudSeatOffset(cloud.size, leaf.size);
    // Project the whole seated pair as one envelope so card barriers cannot
    // separate the passenger from the cloud at a corner or after resizing.
    const envelope =
      (Math.max(offset + leaf.size / 2, cloud.size / 2) + 4) / 0.5;
    if (!this.initialized) {
      this.initialized = true;
      this.waypoint = Math.floor(f.random() * route.length);
      const start = f.randomPosition(envelope);
      Object.assign(cloud.body, start, { vx: 0, vy: 0 });
      Object.assign(leaf.body, {
        x: start.x,
        y: start.y - offset,
        vx: 0,
        vy: 0,
      });
    }
    cloud.visible = leaf.visible = true;
    if (cloud.cloud) {
      cloud.cloud.mode = 'float';
      cloud.cloud.until = Infinity;
    }
    const [rx, ry] = route[this.waypoint]!;
    const stage = eventStage(f.width, f.height);
    const target = f.project(
      { x: f.width * rx, y: stage.top + stage.height * ry },
      envelope,
    );
    if (
      Math.hypot(target.x - cloud.body.x, target.y - cloud.body.y) <
      Math.max(12, cloud.size * 0.35)
    )
      this.waypoint = (this.waypoint + 1) % route.length;
    steerCloud(
      cloud.body,
      f.navigate?.(cloud.body, cloud.body, target, envelope) ?? target,
      f.time,
      f.dt,
      (f.width < 700 ? 1.15 : 1.65) * 1,
    );
    const next = f.project(
      {
        x: cloud.body.x + cloud.body.vx * f.dt,
        y: cloud.body.y + cloud.body.vy * f.dt,
      },
      envelope,
    );
    this.stalled =
      Math.hypot(next.x - cloud.body.x, next.y - cloud.body.y) < f.dt * 3
        ? this.stalled + f.dt
        : 0;
    if (this.stalled > 2.5) {
      this.waypoint = (this.waypoint + 1) % route.length;
      this.stalled = 0;
    }
    f.pose(
      cloud,
      next.x,
      next.y,
      Math.floor(f.time / 8500) % 3 === 1 ? 'happy' : 'content',
    );
    f.pose(
      leaf,
      next.x,
      next.y - offset,
      Math.floor(f.time / 6200) % 4 === 2 ? 'content' : 'looking',
    );
    cloud.body.angle = leaf.body.angle = 0;
    cloud.body.sync();
    leaf.body.sync();
  }
  paint() {
    /* The shared bodies and ambient effects are the complete presentation. */
  }
}
