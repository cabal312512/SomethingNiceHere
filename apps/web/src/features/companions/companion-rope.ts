import { paintCompanionLink } from './companion-effects';

type Point = { x: number; y: number };
type Node = Point & { previousX: number; previousY: number };
type Passenger = Point & {
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  sync(): void;
};

/** A kinematic carrier pulls a weighted passenger through a short elastic rope. */
export class CompanionRope {
  readonly points: Node[];
  private anchor: Point;
  constructor(
    from: Point,
    to: Point,
    readonly color: string,
  ) {
    this.anchor = { ...from };
    this.points = Array.from({ length: 9 }, (_, i) => {
      const x = from.x + ((to.x - from.x) * i) / 8,
        y = from.y + ((to.y - from.y) * i) / 8;
      return { x, y, previousX: x, previousY: y };
    });
  }
  step(
    from: Point,
    passenger: Passenger,
    attachment: number,
    length: number,
    dt: number,
    floor: number,
    { pinnedPassenger = false, freeSwing = false } = {},
  ) {
    dt = Math.max(1 / 240, Math.min(0.05, dt));
    // Two pinned ends with no slack form a taut constraint. Discard the old
    // swinging nodes so they cannot leave a bend from the carrying phase.
    if (
      pinnedPassenger &&
      Math.hypot(from.x - passenger.x, from.y - passenger.y + attachment) >=
        length
    ) {
      for (const [i, node] of this.points.entries()) {
        const p = i / (this.points.length - 1);
        node.x = node.previousX = from.x + (passenger.x - from.x) * p;
        node.y = node.previousY =
          from.y + (passenger.y - attachment - from.y) * p;
      }
      this.anchor = { ...from };
      return;
    }
    const substeps = Math.ceil(dt * 120),
      h = dt / substeps,
      segment = Math.max(3, length / 8);
    const oldX = passenger.x,
      oldY = passenger.y;
    const pinEnd = () => {
      if (!pinnedPassenger) return;
      const end = this.points[8]!;
      end.x = oldX;
      end.y = oldY - attachment;
    };
    for (let sub = 0; sub < substeps; sub++) {
      const t = (sub + 1) / substeps,
        head = this.points[0]!;
      const anchor = {
        x: this.anchor.x + (from.x - this.anchor.x) * t,
        y: this.anchor.y + (from.y - this.anchor.y) * t,
      };
      for (let i = 1; i < this.points.length; i++) {
        const node = this.points[i]!,
          vx = (node.x - node.previousX) * Math.exp(-h * 1.8),
          vy = (node.y - node.previousY) * Math.exp(-h * 1.8);
        node.previousX = node.x;
        node.previousY = node.y;
        node.x += vx;
        node.y += vy + 550 * h * h;
      }
      for (let iteration = 0; iteration < 14; iteration++) {
        head.x = anchor.x;
        head.y = anchor.y;
        pinEnd();
        for (let i = 1; i < this.points.length; i++) {
          const a = this.points[i - 1]!,
            b = this.points[i]!;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            distance = Math.hypot(dx, dy) || 1;
          const weightA = i === 1 ? 0 : 1,
            weightB = i === 8 ? (pinnedPassenger ? 0 : 0.22) : 1;
          const correction =
            (((distance - segment) / distance) * 0.94) / (weightA + weightB);
          a.x += dx * correction * weightA;
          a.y += dy * correction * weightA;
          b.x -= dx * correction * weightB;
          b.y -= dy * correction * weightB;
        }
        const end = this.points[8]!;
        // Keep a carried friend below the attachment rather than whipping over
        // the carrier and out of view during the authored high-speed return.
        const lowestRise = Math.min(
          floor - attachment,
          anchor.y + Math.min(12, length * 0.18),
        );
        if (!pinnedPassenger && !freeSwing && end.y < lowestRise) {
          end.y = lowestRise;
          end.previousY = Math.min(end.previousY, end.y);
        }
        if (end.y + attachment > floor) {
          end.y = floor - attachment;
          end.previousX += (end.x - end.previousX) * 0.12;
        }
      }
      head.x = anchor.x;
      head.y = anchor.y;
      pinEnd();
    }
    this.anchor = { ...from };
    if (pinnedPassenger) return;
    const end = this.points[8]!;
    passenger.x = end.x;
    passenger.y = end.y + attachment;
    passenger.vx = (passenger.x - oldX) / dt;
    passenger.vy = (passenger.y - oldY) / dt;
    const tilt = Math.max(
      -0.32,
      Math.min(0.32, ((end.x - from.x) / Math.max(20, length)) * 0.25),
    );
    passenger.angle += (tilt - passenger.angle) * (1 - Math.exp(-dt * 6));
    passenger.omega = 0;
    passenger.sync();
  }
  paint(ctx: CanvasRenderingContext2D, time: number) {
    paintCompanionLink(
      ctx,
      this.points[0]!,
      this.points[8]!,
      time,
      this.color,
      this.points,
    );
  }
}
