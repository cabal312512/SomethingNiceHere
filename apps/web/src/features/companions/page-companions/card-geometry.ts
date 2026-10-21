import type { Body } from '../../game/core/physics.js';
import {
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { outsideScenes, type PagePoint, type PageRect } from './obstacles';
import { FlightNavigation } from './flight-navigation';
import { reflectMotion } from '../../../lib/projected-motion';
import { boxContact, type CompanionContact } from '../companion-contact';

export type PageSurface = PageRect & {
  identity?: object;
  blocked?: boolean;
  scene?: 'gacha' | 'workshop' | 'core' | 'preview';
};
export type PairSeat = PagePoint & { support?: object; fraction?: number };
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
  private flights = new FlightNavigation();
  private contacts = new Map<CompanionKind, CompanionContact>();
  setContact(kind: CompanionKind, contact: CompanionContact) {
    this.contacts.set(kind, contact);
  }
  private contact(kind?: CompanionKind) {
    return (kind && this.contacts.get(kind)) || boxContact;
  }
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
          s.identity !== old.identity ||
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
    this.flights.resize(
      width,
      height,
      this.barriers,
      this.withoutGacha,
      this.version,
    );
    this.tops = surfaces.filter(
      (s) => !s.blocked && s.width > 30 && s.y >= 0 && s.y < height,
    );
  }
  project(
    point: PagePoint,
    size: number,
    passesGacha = false,
    kind?: CompanionKind,
  ) {
    const c = this.contact(kind);
    return outsideScenes(
      point,
      {
        left: c.left * size,
        right: c.right * size,
        top: c.top * size,
        bottom: c.bottom * size,
      },
      passesGacha ? this.withoutGacha : this.barriers,
      this.width,
      this.height,
    );
  }
  navigate(
    identity: object,
    from: PagePoint,
    goal: PagePoint,
    size: number,
    now: number,
    passesGacha = false,
    kind?: CompanionKind,
  ) {
    return this.flights.next(
      identity,
      from,
      this.project(goal, size, passesGacha, kind),
      size,
      now,
      passesGacha,
      this.overlapsScene(goal, size, passesGacha, kind),
      this.contact(kind),
    );
  }
  overlapsScene(
    point: PagePoint,
    size: number,
    passesGacha = false,
    kind?: CompanionKind,
  ) {
    const c = this.contact(kind);
    return (passesGacha ? this.withoutGacha : this.barriers).some(
      (s) =>
        point.x + c.right * size > s.x &&
        point.x - c.left * size < s.x + s.width &&
        point.y + c.bottom * size > s.y &&
        point.y - c.top * size < s.y + s.height,
    );
  }
  rebound(
    body: Body,
    size: number,
    passesGacha = false,
    kind?: CompanionKind,
    viewport = false,
    onImpact?: (normalSpeed: number) => void,
  ) {
    if (!viewport && !this.overlapsScene(body, size, passesGacha, kind))
      return false;
    const safe = this.project(body, size, passesGacha, kind),
      dx = safe.x - body.x,
      dy = safe.y - body.y,
      length = Math.hypot(dx, dy);
    if (!length) return false;
    // Feedback and retirement belong at the surface, never at the overshot position.
    body.x = safe.x;
    body.y = safe.y;
    body.sync();
    if (length >= 0.01) {
      onImpact?.(Math.max(0, -(body.vx * dx + body.vy * dy) / length));
      reflectMotion(body, { x: dx / length, y: dy / length }, 0.72);
    }
    return length >= 0.01;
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
  pairSeat(
    span: number,
    height: number,
    random: () => number,
    previous?: PairSeat,
  ): PairSeat {
    const slots: {
      left: number;
      right: number;
      y: number;
      support?: object;
    }[] = [];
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
            support: card.identity ?? card,
          });
    }
    if (!slots.length) return { x: this.width / 2, y: this.height - 6 };
    if (previous) {
      const support =
        previous.support &&
        slots.find((slot) => slot.support === previous.support);
      const slot =
        support ||
        slots.reduce((best, slot) =>
          Math.hypot(
            Math.max(slot.left, Math.min(slot.right, previous.x)) - previous.x,
            slot.y - previous.y,
          ) <
          Math.hypot(
            Math.max(best.left, Math.min(best.right, previous.x)) - previous.x,
            best.y - previous.y,
          )
            ? slot
            : best,
        );
      const fraction = support
        ? (previous.fraction ?? 0.5)
        : Math.max(
            0,
            Math.min(
              1,
              (previous.x - slot.left) / Math.max(1, slot.right - slot.left),
            ),
          );
      return {
        x: slot.left + (slot.right - slot.left) * fraction,
        y: slot.y,
        support: slot.support,
        fraction,
      };
    }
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
          support: slot.support,
          fraction:
            Math.min(ticket, slot.right - slot.left) /
            Math.max(1, slot.right - slot.left),
        };
      ticket -= length;
    }
    return { x: slots[0]!.left, y: slots[0]!.y };
  }
}
