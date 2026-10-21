import type { CoreItem } from './core-types';
import type { SceneHost } from './scene-host';
import { updateCordStrain } from './elastic-cord';
import { emitCompanionBurst } from '../../companions/companion-effects';
import type { CompanionParticle } from '../../companions/companion-effects';

export type CloudCord = {
  id: string;
  cloud: string;
  target: string;
  offset: number;
  length: number;
  sway: number;
  speed: number;
  strain: number;
  broken: boolean;
};
type CordHost = Pick<
  SceneHost,
  'items' | 'time' | 'dt' | 'world' | 'random' | 'changed'
> & { readonly particles: CompanionParticle[]; held(item: CoreItem): boolean };
/** Soft, non-colliding suspension. Passing through excites the line, pulling its load can tear it. */
export class CloudRoomCords {
  readonly lines: CloudCord[] = [];
  private previous = new Map<string, { x: number; y: number }>();
  constructor(
    private readonly host: CordHost,
    private readonly released: (item: CoreItem) => void,
  ) {}
  anchor(line: CloudCord) {
    const cloud = this.host.items.get(line.cloud);
    if (!cloud) return;
    const a = cloud.body.angle;
    return {
      x:
        cloud.body.x + Math.cos(a) * line.offset - Math.sin(a) * cloud.h * 0.27,
      y:
        cloud.body.y + Math.sin(a) * line.offset + Math.cos(a) * cloud.h * 0.27,
    };
  }
  end(item: CoreItem) {
    const lift = item.actor ? item.h * 0.36 : item.h * 0.43;
    return {
      x: item.body.x + Math.sin(item.body.angle) * lift,
      y: item.body.y - Math.cos(item.body.angle) * lift,
    };
  }
  attached(item: CoreItem) {
    return this.lines.some(
      (line) =>
        !line.broken &&
        line.target === item.id &&
        this.host.items.has(line.cloud),
    );
  }
  break(line: CloudCord, sparkle = true) {
    if (line.broken) return;
    line.broken = true;
    const item = this.host.items.get(line.target);
    if (item) {
      if (!this.host.held(item)) {
        item.body.static = false;
        item.body.invMass = item.mass;
        item.body.invInertia = item.inertia;
        item.body.wake();
      }
      if (sparkle) {
        const p = this.end(item);
        emitCompanionBurst(
          this.host.particles,
          p.x,
          p.y,
          '#f6efd7',
          8,
          0.48,
          this.host.random,
        );
      }
      this.released(item);
    }
    this.host.changed();
  }
  removeCloud(id: string) {
    for (const line of this.lines)
      if (line.cloud === id) this.break(line, false);
  }
  step() {
    const h = this.host,
      dt = h.dt;
    const movers: CoreItem[] = [];
    for (const item of h.items.values()) {
      const old = this.previous.get(item.id),
        b = item.body;
      if (
        !item.away &&
        item.prop !== 'cloud' &&
        (Math.abs(b.vx) + Math.abs(b.vy) > 18 ||
          (old && Math.abs(old.x - b.x) + Math.abs(old.y - b.y) > 1))
      )
        movers.push(item);
    }
    for (const line of this.lines) {
      if (line.broken) continue;
      const anchor = this.anchor(line),
        item = h.items.get(line.target);
      if (!anchor || !item) {
        this.break(line, false);
        continue;
      }
      const end = this.end(item),
        dx = end.x - anchor.x,
        dy = end.y - anchor.y;
      const distance = Math.hypot(dx, dy) || 1;
      line.strain = updateCordStrain(
        line.strain,
        distance,
        line.length,
        Math.max(26, line.length * 0.16),
        dt,
      );
      if (line.strain > 0.16) {
        this.break(line);
        continue;
      }
      if (!h.held(item)) {
        const b = item.body;
        if (item.actor === 'sprout') {
          b.x = anchor.x;
          b.y = anchor.y + line.length + item.h * 0.36;
          b.vx = b.vy = b.omega = b.angle = 0;
          b.sync();
        } else {
          // No idle wind or scripted wobble. External pushes retain a short, damped swing.
          if (b.static) {
            b.static = false;
            b.invMass = item.mass;
            b.invInertia = item.inertia;
          }
          b.force(0, -h.world.gravity / item.mass);
          b.vx += ((anchor.x - end.x) * 70 - b.vx * 10.5) * dt;
          b.vy += ((anchor.y + line.length - end.y) * 65 - b.vy * 15) * dt;
          b.omega += (-b.angle * 35 - b.omega * 8.5) * dt;
        }
      }
      // Line contact is visual only: neither a collider nor a source of damage/impulse.
      for (const other of movers) {
        if (other === item || other.prop === 'cloud' || other.away) continue;
        const old = this.previous.get(other.id),
          b = other.body;
        const u = Math.max(
          0.04,
          Math.min(
            0.96,
            ((b.x - anchor.x) * dx + (b.y - anchor.y) * dy) /
              (distance * distance),
          ),
        );
        const gap = Math.hypot(
          b.x - anchor.x - u * dx,
          b.y - anchor.y - u * dy,
        );
        const crossed =
          old &&
          (old.x - anchor.x - u * dx) * (b.x - anchor.x - u * dx) < 0 &&
          Math.abs(old.x - b.x) < 180 &&
          b.y > anchor.y &&
          b.y < end.y;
        if (gap < Math.min(other.w, other.h) * 0.32 || crossed)
          line.speed += Math.max(-120, Math.min(120, b.vx * 0.15)) * dt;
      }
      line.speed += (-line.sway * 90 - line.speed * 16) * dt;
      line.sway = Math.max(-4.5, Math.min(4.5, line.sway + line.speed * dt));
    }
    for (const id of this.previous.keys())
      if (!h.items.has(id)) this.previous.delete(id);
    for (const item of h.items.values()) {
      let old = this.previous.get(item.id);
      if (!old) this.previous.set(item.id, (old = { x: 0, y: 0 }));
      old.x = item.body.x;
      old.y = item.body.y;
    }
  }
  paint(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const line of this.lines) {
      if (line.broken) continue;
      const a = this.anchor(line),
        item = this.host.items.get(line.target);
      if (!a || !item) continue;
      const b = this.end(item),
        bow = line.sway;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2 + bow, (a.y + b.y) / 2, b.x, b.y);
      ctx.strokeStyle = '#f4f4ecbb';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = '#9eacb65e';
      ctx.lineWidth = 0.45;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y + 2, 2.5, -0.9 * Math.PI, 0.7 * Math.PI);
      ctx.strokeStyle = '#f7dfab';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#f5e8c9';
      ctx.fill();
    }
    ctx.restore();
  }
  dispose() {
    this.lines.length = 0;
    this.previous.clear();
  }
}
