import { meteorAttributes } from '@snh/contracts/entity-attributes';
import {
  canHit,
  combatId,
  segmentDistance,
  type Combatant,
  type CombatPoint,
  type CombatTarget,
} from './model';
export type MeteorCircle = CombatPoint & {
  owner: string;
  team: number;
  size: number;
  start: number;
  release: number;
  end: number;
  nextVolley: number;
  visualEnd?: number;
};
export type FallingMeteor = CombatPoint & {
  owner: string;
  team: number;
  size: number;
  vx: number;
  vy: number;
  start: number;
  end: number;
  trail: CombatPoint[];
  updated: number;
};

/** Screen-edge emission, straight swept travel and per-owner lifetimes; no global ultimate lock. */
export class MeteorStorms {
  readonly circles: MeteorCircle[] = [];
  readonly meteors: FallingMeteor[] = [];
  private nextImpact = 0;
  private now = 0;
  has(owner: string, now: number) {
    return this.circles.some((c) => c.owner === owner && now < c.end);
  }
  charging(owner: string, now: number) {
    return this.circles.some(
      (c) => c.owner === owner && now < c.release && now < c.end,
    );
  }
  released(owner: string, now: number) {
    return this.circles.some(
      (c) => c.owner === owner && now >= c.release && now < c.end,
    );
  }
  start(owner: Combatant, now: number) {
    if (this.has(combatId(owner), now) || this.circles.length >= 8)
      return false;
    this.circles.push({
      x: owner.x,
      y: owner.y,
      owner: combatId(owner),
      team: owner.team,
      size: owner.size,
      start: now,
      release: now + meteorAttributes.charge,
      end: now + meteorAttributes.charge + meteorAttributes.duration,
      nextVolley: now + meteorAttributes.charge,
    });
    return true;
  }
  private emit(
    circle: MeteorCircle,
    now: number,
    width: number,
    height: number,
    random: () => number,
  ) {
    if (this.meteors.length >= meteorAttributes.maximum) return;
    const edge = random(),
      margin = circle.size * 0.25;
    const point =
      edge < 0.66
        ? { x: random() * width, y: -margin }
        : {
            x: edge < 0.83 ? -margin : width + margin,
            y: random() * height * 0.3,
          };
    const aim = {
        x: width * (-0.12 + random() * 1.24),
        y: height + circle.size,
      },
      dx = aim.x - point.x,
      dy = aim.y - point.y,
      distance = Math.hypot(dx, dy),
      speed = Math.max(circle.size * (28 + random() * 17), height * 1.4);
    this.meteors.push({
      ...point,
      owner: circle.owner,
      team: circle.team,
      size: circle.size * 0.82,
      vx: (dx / distance) * speed,
      vy: (dy / distance) * speed,
      start: now,
      end: now + Math.min(2200, (distance / speed) * 1000 + 150),
      updated: now,
      trail: [{ ...point }, { ...point }],
    });
  }
  step(
    dt: number,
    now: number,
    actors: readonly Combatant[],
    targets: readonly CombatTarget[],
    bounds: { width: number; height: number; held?: string },
    alive: (id: string) => boolean,
    random: () => number,
    hit: (target: CombatTarget, meteor: FallingMeteor, impact: boolean) => void,
  ) {
    this.now = now;
    for (let n = this.circles.length - 1; n >= 0; n--) {
      const circle = this.circles[n]!,
        owner = actors.find((a) => combatId(a) === circle.owner);
      if (!owner || !alive(circle.owner) || bounds.held === circle.owner) {
        this.retire(circle.owner);
        continue;
      }
      circle.x = owner.x;
      circle.y = owner.y;
      circle.size = owner.size;
      circle.team = owner.team;
      if (now >= circle.end) {
        circle.visualEnd ??=
          Math.max(
            now,
            ...this.meteors
              .filter((m) => m.owner === circle.owner)
              .map((m) => m.end),
          ) + 350;
        continue;
      }
      if (now < circle.release || now < circle.nextVolley) continue;
      circle.nextVolley = now + meteorAttributes.interval;
      for (let i = 0; i < meteorAttributes.volley; i++)
        this.emit(circle, now, bounds.width, bounds.height, random);
    }
    for (let n = this.meteors.length - 1; n >= 0; n--) {
      const meteor = this.meteors[n]!,
        previous = { x: meteor.x, y: meteor.y };
      if (now >= meteor.end) {
        this.meteors.splice(n, 1);
        continue;
      }
      this.advance(meteor, dt, now);
      let victim: CombatTarget | undefined,
        nearest = Infinity;
      for (const target of targets) {
        if (!canHit(meteor.team, target) || !alive(combatId(target))) continue;
        if (
          segmentDistance(target, previous, meteor) >
          target.size * 0.36 + meteor.size * 0.12
        )
          continue;
        const distance = Math.hypot(
          target.x - previous.x,
          target.y - previous.y,
        );
        if (distance < nearest) {
          nearest = distance;
          victim = target;
        }
      }
      if (victim) {
        const impact = now >= this.nextImpact;
        hit(victim, meteor, impact);
        if (impact) this.nextImpact = now + 85;
        this.meteors.splice(n, 1);
      }
    }
    this.pruneCircles(now);
  }
  private advance(meteor: FallingMeteor, dt: number, now: number) {
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    meteor.updated = now;
    const speed = Math.hypot(meteor.vx, meteor.vy),
      tail = Math.min(meteor.size * 3.8, speed * 0.055);
    meteor.trail[0] = {
      x: meteor.x - (meteor.vx / speed) * tail,
      y: meteor.y - (meteor.vy / speed) * tail,
    };
    meteor.trail[1] = { x: meteor.x, y: meteor.y };
  }
  retire(owner: string) {
    for (const circle of this.circles)
      if (circle.owner === owner) {
        circle.end = Math.min(circle.end, this.now);
        circle.visualEnd = Math.min(
          circle.visualEnd ?? Infinity,
          this.now + 350,
        );
        circle.nextVolley = Infinity;
      }
    for (const meteor of this.meteors)
      if (meteor.owner === owner)
        meteor.end = Math.min(meteor.end, this.now + 350);
  }
  interrupt(owner: string, explode: (point: FallingMeteor) => void) {
    for (let n = this.meteors.length - 1; n >= 0; n--)
      if (this.meteors[n]!.owner === owner) {
        explode(this.meteors[n]!);
        this.meteors.splice(n, 1);
      }
    for (let n = this.circles.length - 1; n >= 0; n--)
      if (this.circles[n]!.owner === owner) this.circles.splice(n, 1);
  }
  cease(now: number) {
    this.now = now;
    for (const c of this.circles) this.retire(c.owner);
  }
  private pruneCircles(now: number) {
    for (let n = this.circles.length - 1; n >= 0; n--)
      if (now >= (this.circles[n]!.visualEnd ?? Infinity))
        this.circles.splice(n, 1);
  }
  pruneVisual(now: number) {
    this.pruneCircles(now);
    for (let n = this.meteors.length - 1; n >= 0; n--)
      if (now >= this.meteors[n]!.end) this.meteors.splice(n, 1);
      else
        this.advance(
          this.meteors[n]!,
          Math.max(0, Math.min(0.05, (now - this.meteors[n]!.updated) / 1000)),
          now,
        );
  }
  clear() {
    this.circles.length = 0;
    this.meteors.length = 0;
    this.nextImpact = 0;
  }
}
