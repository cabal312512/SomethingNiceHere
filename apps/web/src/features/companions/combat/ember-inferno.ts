import {
  canAcquire,
  canHit,
  combatId,
  type Combatant,
  type CombatTarget,
  type CombatPoint,
} from './model';
import { advanceCombatMotion } from './movement';
import { boxContact } from '../companion-contact';
import type { EntityBuffs } from '../../entities/buffs';
import type { BattleSpace } from './fighter';
import { infernoAttributes } from '@snh/contracts/entity-attributes';
import { touchesFlame } from './flame-contact';

export const infernoTiming = {
  approach: infernoAttributes.approach,
  sustain: infernoAttributes.duration,
  fade: infernoAttributes.fade,
} as const;
export type EmberInferno = CombatPoint & {
  owner: string;
  target: string;
  team: number;
  size: number;
  start: number;
  ignited?: number;
  angle: number;
  length: number;
  impact: number;
  end: number;
  phase: 'approach' | 'burning' | 'ending';
  side: CombatPoint;
  lastTick: number;
};
function edge(actor: Combatant, direction: CombatPoint) {
  const c = actor.contact ?? boxContact,
    x = actor.size * (direction.x < 0 ? c.left : c.right),
    y = actor.size * (direction.y < 0 ? c.top : c.bottom);
  return (
    1 / Math.hypot(direction.x / Math.max(1, x), direction.y / Math.max(1, y))
  );
}

/** Rapid approach, then follow at a clear gap and sustain a single focused flame channel. */
export class EmberInfernos {
  readonly active: EmberInferno[] = [];
  constructor(private buffs: EntityBuffs) {}
  has(owner: string, now: number) {
    return this.active.some(
      (s) => s.owner === owner && s.phase !== 'ending' && now < s.end,
    );
  }
  start(owner: Combatant, target: Combatant, now: number) {
    if (
      !canAcquire(owner, target) ||
      this.has(combatId(owner), now) ||
      this.active.length >= 12
    )
      return false;
    for (const old of [...this.active])
      if (old.owner === combatId(owner)) this.remove(old);
    const dx = owner.x - target.x,
      dy = owner.y - target.y,
      distance = Math.hypot(dx, dy) || 1;
    this.active.push({
      owner: combatId(owner),
      target: combatId(target),
      team: owner.team,
      x: owner.x,
      y: owner.y,
      size: owner.size,
      start: now,
      angle: Math.atan2(-dy, -dx),
      length: 0,
      impact: 0,
      end: now + infernoTiming.approach + infernoTiming.sustain,
      phase: 'approach',
      side:
        Math.hypot(dx, dy) > 0.001
          ? { x: dx / distance, y: dy / distance }
          : { x: -1, y: 0 },
      lastTick: now,
    });
    this.buffs.add(combatId(owner), 'inferno-guard', now);
    return true;
  }
  move(
    owner: Combatant,
    actors: readonly Combatant[],
    now: number,
    dt: number,
    space: BattleSpace,
    impulse: CombatPoint,
  ) {
    const state = this.active.find(
      (s) => s.owner === combatId(owner) && s.phase !== 'ending' && now < s.end,
    );
    if (!state) return false;
    const target = actors.find(
      (a) => combatId(a) === state.target && canAcquire(owner, a),
    );
    if (!target) return true;
    const separation = Math.max(
      1,
      edge(owner, { x: -state.side.x, y: -state.side.y }) +
        edge(target, state.side) +
        owner.size * infernoAttributes.followGap,
    );
    const goal = {
      x: target.x + state.side.x * separation,
      y: target.y + state.side.y * separation,
    };
    const point =
      space.navigate?.(this, owner, goal, owner.size, owner.kind) ??
      space.project(goal, owner.size, owner.kind);
    const dx = point.x - owner.x,
      dy = point.y - owner.y,
      distance = Math.hypot(dx, dy) || 1;
    const speed = Math.min(
      owner.size * infernoAttributes.speed,
      distance / Math.max(dt, 0.001),
    );
    owner.vx = (dx / distance) * speed;
    owner.vy = (dy / distance) * speed;
    advanceCombatMotion(owner, impulse, dt, space);
    impulse.x *= Math.exp(-dt * 12);
    impulse.y *= Math.exp(-dt * 12);
    if (
      state.phase === 'approach' &&
      Math.hypot(owner.x - goal.x, owner.y - goal.y) < owner.size * 0.3
    ) {
      state.phase = 'burning';
      state.ignited = now;
      state.lastTick = now;
      state.end = now + infernoTiming.sustain;
    }
    state.x = owner.x;
    state.y = owner.y;
    state.size = owner.size;
    return true;
  }
  step(
    now: number,
    actors: readonly Combatant[],
    targets: readonly CombatTarget[],
    held: string | undefined,
    alive: (id: string) => boolean,
    hit: (target: CombatTarget, state: EmberInferno, seconds: number) => void,
  ) {
    for (const state of [...this.active]) {
      const owner = actors.find((a) => combatId(a) === state.owner),
        target = actors.find((a) => combatId(a) === state.target);
      if (state.phase === 'ending') {
        if (owner) {
          state.x = owner.x;
          state.y = owner.y;
        }
        if (now >= state.end) this.remove(state);
        continue;
      }
      if (
        !owner ||
        !target ||
        !alive(state.owner) ||
        !alive(state.target) ||
        held === state.owner ||
        !canAcquire(owner, target)
      ) {
        this.end(state, now);
        continue;
      }
      state.x = owner.x;
      state.y = owner.y;
      state.size = owner.size;
      state.team = owner.team;
      state.angle = Math.atan2(target.y - owner.y, target.x - owner.x);
      state.length = Math.min(
        owner.size * infernoAttributes.range,
        Math.hypot(target.x - owner.x, target.y - owner.y) + target.size * 0.3,
      );
      state.impact = Math.min(
        state.length,
        Math.max(
          owner.size * 0.5,
          Math.hypot(target.x - owner.x, target.y - owner.y) -
            edge(target, state.side),
        ),
      );
      if (state.phase === 'approach') {
        if (now - state.start >= infernoTiming.approach) this.end(state, now);
        continue;
      }
      const until = Math.min(now, state.end),
        seconds = Math.max(0, Math.min(0.04, (until - state.lastTick) / 1000));
      state.lastTick = until;
      if (seconds > 0)
        for (const victim of targets)
          if (
            canHit(state.team, victim) &&
            alive(combatId(victim)) &&
            touchesFlame(
              { ...state, range: state.length },
              victim,
              0,
              state.size * 0.035,
            )
          )
            hit(victim, state, seconds);
      if (now >= state.end || !alive(state.target)) this.end(state, now);
    }
  }
  private end(state: EmberInferno, now: number) {
    if (state.phase === 'ending') return;
    state.phase = 'ending';
    state.end = now + infernoTiming.fade;
    this.buffs.remove(state.owner, 'inferno-guard');
  }
  private remove(state: EmberInferno) {
    const index = this.active.indexOf(state);
    if (index >= 0) this.active.splice(index, 1);
  }
  retire(id: string) {
    for (const state of [...this.active])
      if (state.owner === id || state.target === id) {
        this.buffs.remove(state.owner, 'inferno-guard');
        this.remove(state);
      }
  }
  interrupt(owner: string) {
    for (const state of [...this.active])
      if (state.owner === owner) {
        this.buffs.remove(owner, 'inferno-guard');
        this.remove(state);
      }
  }
  cease(now: number) {
    for (const state of this.active) this.end(state, now);
  }
  clear() {
    for (const state of this.active)
      this.buffs.remove(state.owner, 'inferno-guard');
    this.active.length = 0;
  }
}
