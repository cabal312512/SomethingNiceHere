import { combatId, canHit, type CombatId } from './model';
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
    bounds: { width: number; height: number },
    effects: DashEffects,
  ) {
    const progress = dash.index / Math.max(1, dash.count - 1);
    dash.flightMs = dash.combo
      ? dashTiming.firstFlight +
        (dashTiming.lastFlight - dashTiming.firstFlight) * progress
      : 175;
    if (dash.index > 0) {
      // Golden-angle steps avoid the same two sides, including near viewport edges.
      const margin = owner.size * 0.6,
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
    dash.to = {
      x: clamp(
        aim.x + Math.cos(dash.angle) * overshoot,
        owner.size * 0.55,
        bounds.width - owner.size * 0.55,
      ),
      y: clamp(
        aim.y + Math.sin(dash.angle) * overshoot,
        owner.size * 0.55,
        bounds.height - owner.size * 0.55,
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
    bounds: { width: number; height: number },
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
      owner.x = dash.from.x + (dash.to.x - dash.from.x) * p;
      owner.y = dash.from.y + (dash.to.y - dash.from.y) * p;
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
      if (p < 1) continue;
      this.traces.push({
        from: dash.from,
        to: { x: owner.x, y: owner.y },
        size: owner.size,
        start: now,
        combo: dash.combo,
      });
      if (this.traces.length > 8) this.traces.shift();
      dash.index++;
      owner.vx *= 0.12;
      owner.vy *= 0.12;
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
  clear() {
    this.active.length = this.traces.length = 0;
  }
}
