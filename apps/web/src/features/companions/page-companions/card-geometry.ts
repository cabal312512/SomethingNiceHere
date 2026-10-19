import type { Body } from '../../game/core/physics.js';
import {
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { outsideScenes, type PagePoint, type PageRect } from './obstacles';

export type PageSurface = PageRect & {
  blocked?: boolean;
  scene?: 'gacha' | 'workshop' | 'core' | 'preview';
};
export function walksOnCardTops(
  kind: CompanionKind,
  temporaryPassThrough?: ReadonlySet<CompanionKind>,
) {
  return (
    !defaultFlyingCompanions.includes(kind) && !temporaryPassThrough?.has(kind)
  );
}

/** Ordinary cards expose only one-way top edges. Independent scenes remain solid exclusions. */
export class PageCardGeometry {
  tops: PageSurface[] = [];
  private barriers: PageSurface[] = [];
  private withoutGacha: PageSurface[] = [];
  private previous = new WeakMap<Body, PagePoint>();
  width = 1;
  height = 1;
  version = 0;
  private layout: readonly PageSurface[] = [];
  get hasBarriers() {
    return this.barriers.length > 0;
  }
  resize(width: number, height: number, surfaces: readonly PageSurface[]) {
    if (
      width !== this.width ||
      height !== this.height ||
      surfaces.length !== this.layout.length ||
      surfaces.some((s, i) => {
        const old = this.layout[i]!;
        return (
          s.x !== old.x ||
          s.y !== old.y ||
          s.width !== old.width ||
          s.height !== old.height ||
          s.blocked !== old.blocked ||
          s.scene !== old.scene
        );
      })
    )
      this.version++;
    this.layout = surfaces.map((s) => ({ ...s }));
    this.width = width;
    this.height = height;
    this.barriers = surfaces.filter((s) => s.blocked);
    this.withoutGacha = this.barriers.filter((s) => s.scene !== 'gacha');
    this.tops = surfaces.filter(
      (s) => !s.blocked && s.width > 30 && s.y >= 0 && s.y < height,
    );
  }
  project(point: PagePoint, size: number, passesGacha = false) {
    return outsideScenes(
      point,
      size * 0.58,
      passesGacha ? this.withoutGacha : this.barriers,
      this.width,
      this.height,
    );
  }
  overlapsScene(point: PagePoint, size: number, passesGacha = false) {
    const r = size * 0.58;
    return (passesGacha ? this.withoutGacha : this.barriers).some(
      (s) =>
        point.x + r > s.x &&
        point.x - r < s.x + s.width &&
        point.y + r > s.y &&
        point.y - r < s.y + s.height,
    );
  }
  before(body: Body) {
    let previous = this.previous.get(body);
    if (!previous) {
      previous = { x: body.x, y: body.y };
      this.previous.set(body, previous);
    }
    previous.x = body.x;
    previous.y = body.y;
  }
  supports(body: Body) {
    if (body.vy < -5) return false;
    return (
      body.y + body.circle >= this.height - 8 ||
      this.tops.some(
        (s) =>
          Math.abs(body.y + body.circle - s.y) < 1.5 &&
          body.x >= s.x &&
          body.x <= s.x + s.width,
      )
    );
  }
  land(body: Body) {
    const old = this.previous.get(body);
    if (!old || body.vy < 0) return;
    const r = body.circle,
      before = old.y + r,
      after = body.y + r;
    let top = Infinity;
    for (const card of this.tops) {
      if (before > card.y + 0.8 || after < card.y || card.y >= top) continue;
      const t = Math.max(
          0,
          Math.min(1, (card.y - before) / Math.max(0.001, after - before)),
        ),
        x = old.x + (body.x - old.x) * t;
      if (
        x < card.x ||
        x > card.x + card.width ||
        body.x < card.x ||
        body.x > card.x + card.width
      )
        continue;
      top = card.y;
    }
    if (!Number.isFinite(top)) return;
    body.y = top - r;
    body.vy = body.vy > 150 ? -body.vy * 0.18 : 0;
    body.sync();
  }
  /** A whole pair must fit on one continuous visible ledge, never across a gap. */
  pairSeat(span: number, height: number, random: () => number): PagePoint {
    const slots: { left: number; right: number; y: number }[] = [];
    for (const card of this.tops) {
      if (card.y < height + 8 || card.y > this.height - 12) continue;
      let intervals = [
        {
          left: Math.max(8, card.x),
          right: Math.min(this.width - 8, card.x + card.width),
        },
      ];
      for (const barrier of this.barriers) {
        if (
          barrier.y >= card.y + 2 ||
          barrier.y + barrier.height <= card.y - height
        )
          continue;
        intervals = intervals.flatMap((slot) => {
          if (barrier.x >= slot.right || barrier.x + barrier.width <= slot.left)
            return [slot];
          return [
            { left: slot.left, right: barrier.x - 8 },
            { left: barrier.x + barrier.width + 8, right: slot.right },
          ].filter((s) => s.right > s.left);
        });
      }
      for (const slot of intervals)
        if (slot.right - slot.left >= span + 16)
          slots.push({
            left: slot.left + span / 2 + 8,
            right: slot.right - span / 2 - 8,
            y: card.y,
          });
    }
    if (!slots.length) return { x: this.width / 2, y: this.height - 6 };
    const total = slots.reduce(
      (sum, s) => sum + Math.max(1, s.right - s.left),
      0,
    );
    let ticket = Math.min(0.999999, random()) * total;
    for (const slot of slots) {
      const length = Math.max(1, slot.right - slot.left);
      if (ticket <= length)
        return {
          x: slot.left + Math.min(ticket, slot.right - slot.left),
          y: slot.y,
        };
      ticket -= length;
    }
    return { x: slots[0]!.left, y: slots[0]!.y };
  }
}
