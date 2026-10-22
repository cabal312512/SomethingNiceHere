import { combatId, canHit, type CombatId } from './model';
import { sweepCombatTravel } from './travel';
import { reboundCombatEdges } from './movement';
import { boxContact } from '../companion-contact';
import {
  clamp,
  segmentDistance,
  type Combatant,
  type CombatPoint,
} from './model';

export const dashTiming = {
  charge: 520,
  hits: 12,
  firstFlight: 180,
  lastFlight: 75,
  firstPause: 130,
  lastPause: 42,
  finish: 220,
  overshoot: 3.6,
} as const;
export type DashStrike = CombatPoint & {
  owner: CombatId;
  target: CombatId;
  team: number;
  size: number;
  combo: boolean;
  start: number;
  phase: 'charge' | 'flight' | 'pause' | 'finish';
  phaseAt: number;
  flightMs: number;
  index: number;
  count: number;
  from: CombatPoint;
  to: CombatPoint;
  previous: CombatPoint;
  lock: CombatPoint;
  angle: number;
  hit: Set<CombatId>;
};
export type DashTrace = {
  owner?: CombatId;
  from: CombatPoint;
  to: CombatPoint;
  size: number;
  start: number;
  combo: boolean;
};
export type DashEffects = {
  impact(
    owner: Combatant,
    target: Combatant,
    direction: CombatPoint,
    final: boolean,
  ): void;
  teleport(from: CombatPoint, to: CombatPoint, size: number): void;
  finish(owner: Combatant): void;
};

/** Single straight dash, composed into a faster teleport-and-strike sequence. No scene knowledge. */
export class CometDashes {
  readonly active: DashStrike[] = [];
  readonly traces: DashTrace[] = [];
  has(kind: CombatId) {
    return this.active.some((dash) => dash.owner === kind);
  }
  finishing(kind: CombatId) {
    return this.active.some(
      (dash) => dash.owner === kind && dash.phase === 'finish',
    );
  }
  start(owner: Combatant, target: Combatant, now: number, combo: boolean) {
    this.active.push({
      ...owner,
      owner: combatId(owner),
      target: combatId(target),
      combo,
      start: now,
      phase: 'charge',
      phaseAt: now,
      flightMs: 0,
      index: 0,
      count: combo ? dashTiming.hits : 1,
      from: { ...owner },
      to: { ...target },
      previous: { ...owner },
      lock: { ...target },
      angle: 0,
      hit: new Set(),
    });
  }
  private launch(
    dash: DashStrike,
    owner: Combatant,
    target: Combatant,
    now: number,
    bounds: {
      width: number;
      height: number;
      project?: (
        point: CombatPoint,
        size: number,
        kind?: Combatant['kind'],
      ) => CombatPoint;
      held?: string;
    },
    effects: DashEffects,
  ) {
    const progress = dash.index / Math.max(1, dash.count - 1);
    dash.flightMs = dash.combo
      ? dashTiming.firstFlight +
        (dashTiming.lastFlight - dashTiming.firstFlight) * progress
      : 175;
    if (dash.index > 0) {
      // Golden-angle steps avoid the same two sides, including near viewport edges.
      const margin = owner.size * 0.5,
        distance = Math.min(bounds.width * 0.36, owner.size * 5.5);
      let point = { x: owner.x, y: owner.y };
      for (let attempt = 0; attempt < 8; attempt++) {
        const angle = dash.index * 2.399 + attempt * 0.85;
        point = {
          x: clamp(
            target.x + Math.cos(angle) * distance,
            margin,
            bounds.width - margin,
          ),
          y: clamp(
            target.y + Math.sin(angle) * distance,
            margin,
            bounds.height - margin,
          ),
        };
        if (
          Math.hypot(point.x - target.x, point.y - target.y) >
          owner.size * 1.8
        )
          break;
      }
      effects.teleport(owner, point, owner.size);
      owner.x = point.x;
      owner.y = point.y;
    }
    dash.from = { x: owner.x, y: owner.y };
    const lead = (dash.flightMs / 1000) * 0.7;
    const aim = {
      x: target.x + target.vx * lead,
      y: target.y + target.vy * lead,
    };
    dash.angle = Math.atan2(aim.y - owner.y, aim.x - owner.x);
    const overshoot = owner.size * dashTiming.overshoot;
    const contact = owner.contact ?? boxContact;
    dash.to = {
      x: clamp(
        aim.x + Math.cos(dash.angle) * overshoot,
        owner.size * contact.left,
        bounds.width - owner.size * contact.right,
      ),
      y: clamp(
        aim.y + Math.sin(dash.angle) * overshoot,
        owner.size * contact.top,
        bounds.height - owner.size * contact.bottom,
      ),
    };
    dash.previous = { ...dash.from };
    dash.angle = Math.atan2(dash.to.y - dash.from.y, dash.to.x - dash.from.x);
    dash.phase = 'flight';
    dash.phaseAt = now;
    dash.hit.clear();
    Object.assign(dash, { x: owner.x, y: owner.y, size: owner.size });
  }
  step(
    now: number,
    actors: readonly Combatant[],
    bounds: {
      width: number;
      height: number;
      project?: (
        point: CombatPoint,
        size: number,
        kind?: Combatant['kind'],
      ) => CombatPoint;
      held?: string;
    },
    effects: DashEffects,
  ) {
    this.traces.splice(
      0,
      this.traces.length,
      ...this.traces.filter((trace) => now - trace.start < 240),
    );
    for (const dash of [...this.active]) {
      const owner = actors.find((a) => combatId(a) === dash.owner),
        target = actors.find(
          (a) => combatId(a) === dash.target && a.team !== dash.team,
        );
      if (!owner || !target) {
        this.remove(dash);
        continue;
      }
      dash.team = owner.team;
      if (bounds.held === dash.owner) continue;
      dash.lock = { x: target.x, y: target.y };
      const age = now - dash.phaseAt;
      if (dash.phase === 'finish') {
        if (age >= dashTiming.finish) this.remove(dash);
        continue;
      }
      if (dash.phase === 'charge' || dash.phase === 'pause') {
        owner.vx = owner.vy = 0;
        const pause =
          dashTiming.firstPause +
          ((dashTiming.lastPause - dashTiming.firstPause) * dash.index) /
            Math.max(1, dash.count - 1);
        if (
          age <
          (dash.phase === 'charge'
            ? dash.combo
              ? dashTiming.charge
              : 70
            : pause)
        )
          continue;
        this.launch(dash, owner, target, now, bounds, effects);
      }
      if (dash.phase !== 'flight') continue;
      const p = clamp((now - dash.phaseAt) / dash.flightMs, 0, 1);
      const intended = {
        x: dash.from.x + (dash.to.x - dash.from.x) * p,
        y: dash.from.y + (dash.to.y - dash.from.y) * p,
      };
      const next = bounds.project
        ? sweepCombatTravel(dash.previous, intended, owner.size, (p, s) =>
            bounds.project!(p, s, owner.kind),
          )
        : intended;
      owner.x = next.x;
      owner.y = next.y;
      const blocked =
        Math.hypot(next.x - intended.x, next.y - intended.y) > 0.1;
      owner.vx = ((dash.to.x - dash.from.x) / dash.flightMs) * 1000;
      owner.vy = ((dash.to.y - dash.from.y) / dash.flightMs) * 1000;
      for (const enemy of actors) {
        if (!canHit(dash.team, enemy) || dash.hit.has(combatId(enemy)))
          continue;
        if (
          segmentDistance(enemy, dash.previous, owner) >
          (owner.size + enemy.size) * 0.43
        )
          continue;
        dash.hit.add(combatId(enemy));
        effects.impact(
          owner,
          enemy,
          { x: Math.cos(dash.angle), y: Math.sin(dash.angle) },
          dash.combo && dash.index === dash.count - 1,
        );
      }
      dash.previous = { x: owner.x, y: owner.y };
      Object.assign(dash, { x: owner.x, y: owner.y });
      if (p < 1 && !blocked) continue;
      this.traces.push({
        owner: dash.owner,
        from: dash.from,
        to: { x: owner.x, y: owner.y },
        size: owner.size,
        start: now,
        combo: dash.combo,
      });
      if (this.traces.length > 8) this.traces.shift();
      dash.index++;
      const bounced = reboundCombatEdges(owner, { x: 0, y: 0 }, bounds);
      owner.vx *= bounced ? 0.55 : 0.12;
      owner.vy *= bounced ? 0.55 : 0.12;
      dash.phaseAt = now;
      if (dash.index >= dash.count) {
        if (dash.combo) effects.finish(owner);
        dash.phase = 'finish';
      } else dash.phase = 'pause';
    }
  }
  private remove(dash: DashStrike) {
    this.active.splice(this.active.indexOf(dash), 1);
  }
  retire(id: CombatId) {
    for (let n = this.active.length - 1; n >= 0; n--)
      if (this.active[n]!.owner === id || this.active[n]!.target === id)
        this.active.splice(n, 1);
  }
  interrupt(owner: CombatId) {
    for (let n = this.active.length - 1; n >= 0; n--)
      if (this.active[n]!.owner === owner) this.active.splice(n, 1);
    for (let n = this.traces.length - 1; n >= 0; n--)
      if (this.traces[n]!.owner === owner) this.traces.splice(n, 1);
  }
  cease(now: number) {
    for (const dash of this.active) {
      dash.phase = 'finish';
      dash.phaseAt = now;
    }
  }
  clear() {
    this.active.length = this.traces.length = 0;
  }
}
