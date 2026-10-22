import { starNetAttributes } from '@snh/contracts/entity-attributes';
import type { BattleSpace } from './fighter';
import {
  canHit,
  combatId,
  segmentDistance,
  type Combatant,
  type CombatPoint,
  type CombatTarget,
} from './model';
import { emitCompanionTransfer } from '../companion-transfer';
import type { CompanionParticle } from '../companion-particle';

export type StarNodeWave = {
  start: number;
  end: number;
  radius: number;
  previous: number;
  hit: Set<string>;
  stopped?: number;
};
export type StarNode = CombatPoint & { start: number; wave?: StarNodeWave };
export function starNodeWaveRadius(wave: StarNodeWave, now: number) {
  const p = Math.max(
    0,
    Math.min(1, ((wave.stopped ?? now) - wave.start) / starNetAttributes.burst),
  );
  return wave.radius * (1 - (1 - p) ** 3);
}
export type StarNet = {
  owner: string;
  team: number;
  size: number;
  nodes: StarNode[];
  start: number;
  next: number;
  phase: 'placing' | 'holding' | 'bursting' | 'ending';
  end: number;
  lastTick: number;
  burstAt?: number;
};
type NetHit = (
  target: CombatTarget,
  source: CombatPoint,
  explosion: boolean,
  seconds: number,
  strength: number,
) => void;

/** Fixed nodes, complete graph contacts and one-shot explosions; no rendering or global skill lock. */
export class StarNets {
  readonly active: StarNet[] = [];
  has(owner: string, now: number) {
    return this.active.some(
      (n) =>
        n.owner === owner &&
        now < n.end &&
        (n.phase === 'placing' || n.phase === 'holding'),
    );
  }
  placing(owner: string, now: number) {
    return this.active.some(
      (n) => n.owner === owner && n.phase === 'placing' && now < n.end,
    );
  }
  start(owner: Combatant, now: number) {
    if (this.has(combatId(owner), now) || this.active.length >= 4) return false;
    this.active.push({
      owner: combatId(owner),
      team: owner.team,
      size: owner.size,
      nodes: [],
      start: now,
      next: now,
      phase: 'placing',
      end:
        now +
        starNetAttributes.interval * starNetAttributes.nodes +
        starNetAttributes.hold,
      lastTick: now,
    });
    return true;
  }
  private destination(
    net: StarNet,
    owner: Combatant,
    space: BattleSpace,
    random: () => number,
  ) {
    const margin = owner.size * 0.65;
    let best: CombatPoint | undefined,
      clearance = -Infinity;
    // Farthest-candidate sampling spreads random positions without imposing rows or a grid.
    for (let n = 0; n < 24; n++) {
      const point = space.project(
        {
          x: margin + random() * Math.max(0, space.width - margin * 2),
          y: margin + random() * Math.max(0, space.height - margin * 2),
        },
        owner.size,
        owner.kind,
      );
      const distance = net.nodes.length
        ? Math.min(
            ...net.nodes.map((p) => Math.hypot(p.x - point.x, p.y - point.y)),
          )
        : Math.hypot(owner.x - point.x, owner.y - point.y);
      if (distance > clearance) {
        clearance = distance;
        best = point;
      }
    }
    return best!;
  }
  step(
    now: number,
    actors: readonly Combatant[],
    targets: readonly CombatTarget[],
    space: BattleSpace,
    alive: (id: string) => boolean,
    random: () => number,
    particles: CompanionParticle[],
    hit: NetHit,
  ) {
    for (const net of this.active) {
      if (net.phase === 'ending') continue;
      const owner = actors.find((a) => combatId(a) === net.owner);
      if (!owner || !alive(net.owner) || space.held === net.owner) {
        this.finish(net, now);
        continue;
      }
      net.size = owner.size;
      net.team = owner.team;
      if (net.phase === 'bursting') {
        this.stepBursts(net, now, targets, alive, hit);
        continue;
      }
      if (net.phase === 'placing' && now >= net.next) {
        const point = this.destination(net, owner, space, random);
        emitCompanionTransfer(particles, owner, point, owner.size, 'star');
        if (particles.length > 300) particles.splice(0, particles.length - 300);
        owner.x = point.x;
        owner.y = point.y;
        owner.vx = owner.vy = 0;
        net.nodes.push({ ...point, start: now });
        net.next = now + starNetAttributes.interval;
        if (net.nodes.length === starNetAttributes.nodes) {
          net.phase = 'holding';
          net.end = now + starNetAttributes.hold;
        }
      }
      if (net.phase === 'holding' && now >= net.end) {
        net.phase = 'bursting';
        net.burstAt = now;
        net.end =
          now +
          starNetAttributes.burst +
          Math.max(0, net.nodes.length - 1) * starNetAttributes.burstInterval;
        for (const [index, node] of net.nodes.entries()) {
          const start = now + index * starNetAttributes.burstInterval;
          node.wave = {
            start,
            end: start + starNetAttributes.burst,
            radius:
              Math.hypot(
                Math.max(node.x, space.width - node.x),
                Math.max(node.y, space.height - node.y),
              ) + net.size,
            previous: 0,
            hit: new Set(),
          };
        }
        this.stepBursts(net, now, targets, alive, hit);
        continue;
      }
      const seconds = Math.max(0, Math.min(0.04, (now - net.lastTick) / 1000));
      net.lastTick = now;
      if (seconds <= 0) continue;
      for (const target of targets) {
        if (!canHit(net.team, target) || !alive(combatId(target))) continue;
        let touching = false;
        for (let a = 0; a < net.nodes.length && !touching; a++)
          for (let b = a + 1; b < net.nodes.length; b++)
            if (
              segmentDistance(target, net.nodes[a]!, net.nodes[b]!) <=
              target.size * 0.3 + net.size * starNetAttributes.beamRadius
            ) {
              touching = true;
              break;
            }
        // Crossing several links still counts as one exposure.
        if (touching) hit(target, target, false, seconds, 1);
      }
    }
    this.pruneVisual(now);
  }
  private stepBursts(
    net: StarNet,
    now: number,
    targets: readonly CombatTarget[],
    alive: (id: string) => boolean,
    hit: NetHit,
  ) {
    for (const node of net.nodes) {
      const wave = node.wave;
      if (
        !wave ||
        now < wave.start ||
        now >= wave.end ||
        wave.stopped !== undefined
      )
        continue;
      const radius = starNodeWaveRadius(wave, now);
      for (const target of targets) {
        const id = combatId(target),
          distance = Math.hypot(target.x - node.x, target.y - node.y);
        if (!canHit(net.team, target) || !alive(id) || wave.hit.has(id))
          continue;
        if (
          distance <= radius + target.size * 0.45 &&
          distance >= wave.previous - target.size * 0.45
        ) {
          wave.hit.add(id);
          hit(target, node, true, 1, 1);
        }
      }
      wave.previous = radius;
    }
  }
  private finish(net: StarNet, now: number) {
    if (net.phase === 'ending') return;
    net.phase = 'ending';
    net.end = now + 350;
    for (const node of net.nodes)
      if (node.wave) {
        node.wave.stopped = now;
        node.wave.end = Math.min(node.wave.end, now + 350);
      }
  }
  retire(owner: string) {
    for (let i = this.active.length - 1; i >= 0; i--)
      if (this.active[i]!.owner === owner) this.active.splice(i, 1);
  }
  interrupt(
    owner: string,
    now: number,
    explode: (point: StarNode, size: number) => void,
  ) {
    for (const net of this.active)
      if (net.owner === owner)
        for (const node of net.nodes)
          if (!node.wave || now < node.wave.start) explode(node, net.size);
    this.retire(owner);
  }
  cease(now: number) {
    for (const net of this.active) this.finish(net, now);
  }
  pruneVisual(now: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const net = this.active[i]!;
      if (
        (net.phase === 'ending' || net.phase === 'bursting') &&
        now >= net.end
      )
        this.active.splice(i, 1);
    }
  }
  clear() {
    this.active.length = 0;
  }
}
