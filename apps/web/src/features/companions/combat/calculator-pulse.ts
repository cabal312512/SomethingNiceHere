import { calculatorPulseAttributes } from '@snh/contracts/entity-attributes';
import {
  canHit,
  combatId,
  type Combatant,
  type CombatPoint,
  type CombatTarget,
} from './model';

export type CalculatorPulseWave = CombatPoint & {
  owner: string;
  team: number;
  size: number;
  index: number;
  final: boolean;
  start: number;
  end: number;
  radius: number;
  speed: number;
  previous: number;
  hit: Set<string>;
  stopped?: number;
};
type PulseCast = {
  owner: string;
  start: number;
  emitted: number;
  next: number;
  end: number;
  x: number;
  y: number;
  size: number;
};

/** Accelerating radial fronts, each with its own swept annulus and once-per-target hit set. */
export class CalculatorPulses {
  readonly casts: PulseCast[] = [];
  readonly waves: CalculatorPulseWave[] = [];
  private time = 0;
  has(owner: string, now: number) {
    return this.casts.some((c) => c.owner === owner && now < c.end);
  }
  start(owner: Combatant, now: number) {
    if (
      owner.decoyOf ||
      this.has(combatId(owner), now) ||
      this.casts.length >= 4
    )
      return false;
    this.casts.push({
      owner: combatId(owner),
      start: now,
      emitted: 0,
      next: now + calculatorPulseAttributes.charge,
      end: now + 10000,
      x: owner.x,
      y: owner.y,
      size: owner.size,
    });
    return true;
  }
  step(
    now: number,
    actors: readonly Combatant[],
    targets: readonly CombatTarget[],
    bounds: { width: number; height: number; held?: string },
    alive: (id: string) => boolean,
    hit: (target: CombatTarget, wave: CalculatorPulseWave) => void,
  ) {
    this.time = now;
    for (let n = this.casts.length - 1; n >= 0; n--) {
      const cast = this.casts[n]!,
        owner = actors.find((a) => combatId(a) === cast.owner);
      if (!owner || !alive(cast.owner) || bounds.held === cast.owner) {
        this.retire(cast.owner, now);
        continue;
      }
      cast.x = owner.x;
      cast.y = owner.y;
      cast.size = owner.size;
      if (
        cast.emitted < calculatorPulseAttributes.ranges.length &&
        now >= cast.next
      ) {
        const index = cast.emitted++,
          final = index === calculatorPulseAttributes.ranges.length - 1,
          fullRadius =
            Math.hypot(
              Math.max(owner.x, bounds.width - owner.x),
              Math.max(owner.y, bounds.height - owner.y),
            ) + owner.size,
          radius = final
            ? fullRadius
            : Math.min(
                owner.size * calculatorPulseAttributes.ranges[index]!,
                fullRadius * (0.14 + index * 0.12),
              ),
          speed = final
            ? Math.max(
                radius * 1.6,
                owner.size * (3 + index * index * 0.55) * 1.15,
              )
            : owner.size * (3 + index * index * 0.55);
        this.waves.push({
          owner: cast.owner,
          team: owner.team,
          size: owner.size,
          x: owner.x,
          y: owner.y,
          index,
          final,
          start: now,
          end:
            now +
            (radius / speed) * 1000 +
            (final ? 1500 : calculatorPulseAttributes.fade),
          radius,
          speed,
          previous: 0,
          hit: new Set(),
        });
        cast.next =
          now +
          Math.max(
            calculatorPulseAttributes.minimumInterval,
            calculatorPulseAttributes.interval *
              calculatorPulseAttributes.acceleration ** index,
          );
        if (final) cast.end = this.waves.at(-1)!.end;
      }
    }
    for (const wave of this.waves) {
      if (wave.stopped !== undefined || now >= wave.end) continue;
      const owner = actors.find((a) => combatId(a) === wave.owner);
      if (owner) wave.team = owner.team;
      const radius = Math.min(
        wave.radius,
        Math.max(0, ((now - wave.start) / 1000) * wave.speed),
      );
      for (const target of targets) {
        const id = combatId(target);
        if (!canHit(wave.team, target) || !alive(id) || wave.hit.has(id))
          continue;
        const distance = Math.hypot(target.x - wave.x, target.y - wave.y);
        if (
          distance <= radius + target.size * 0.45 &&
          distance >= wave.previous - target.size * 0.45
        ) {
          wave.hit.add(id);
          hit(target, wave);
        }
      }
      wave.previous = radius;
    }
    this.pruneVisual(now);
  }
  retire(owner: string, now = this.time) {
    for (let n = this.casts.length - 1; n >= 0; n--)
      if (this.casts[n]!.owner === owner) this.casts.splice(n, 1);
    for (const wave of this.waves)
      if (wave.owner === owner && wave.stopped === undefined) {
        wave.stopped = now;
        wave.end = Math.min(wave.end, now + 350);
      }
  }
  cease(now: number) {
    for (const owner of this.casts.map((c) => c.owner)) this.retire(owner, now);
  }
  pruneVisual(now: number) {
    for (let n = this.casts.length - 1; n >= 0; n--)
      if (now >= this.casts[n]!.end) this.casts.splice(n, 1);
    for (let n = this.waves.length - 1; n >= 0; n--)
      if (now >= this.waves[n]!.end) this.waves.splice(n, 1);
  }
  clear() {
    this.casts.length = this.waves.length = 0;
    this.time = 0;
  }
}
