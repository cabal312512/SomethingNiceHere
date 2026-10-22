import { calculatorMount } from '../calculator-behavior';
import { CalculatorReaction } from '../calculator-reaction';
import { ElectricBolts, electricShockChance } from './electric-bolts';
import type { EntityBuffs } from '../../entities/buffs';
import type { PrismShields } from './prism-shields';
import {
  aimCalculatorWeapon,
  clearCalculatorWeapon,
  turnCalculatorWeapon,
} from '../calculator-weapon';
import {
  combatId,
  canAcquire,
  canHit,
  segmentDistance,
  type Combatant,
  type CombatObject,
  type CombatTarget,
  type CombatId,
  type CombatPoint,
} from './model';

export type CalculatorUnit = {
  visualKey?: object;
  weaponUntil: number;
  id: CombatId;
  angle: number;
  previousAngle: number;
  target?: CombatId;
  burstLeft: number;
  nextShot: number;
  scan?: { start: number; end: number; lock?: CombatId; lockedAt?: number };
  bolts: ElectricBolts;
  force: Map<object, number>;
  fault: CalculatorReaction;
};
export class CalculatorWeapons {
  constructor(private readonly buffs?: EntityBuffs) {}
  readonly units = new Map<CombatId, CalculatorUnit>();
  unit(actor: Combatant) {
    const id = combatId(actor);
    let unit = this.units.get(id);
    if (!unit) {
      unit = {
        visualKey: actor.visualKey,
        weaponUntil: 0,
        id,
        angle: Math.PI,
        previousAngle: Math.PI,
        burstLeft: 0,
        nextShot: 0,
        bolts: new ElectricBolts(this.buffs),
        force: new Map(),
        fault: new CalculatorReaction(),
      };
      this.units.set(id, unit);
    }
    return unit;
  }
  burst(actor: Combatant, target: Combatant, now: number) {
    const u = this.unit(actor);
    if (u.scan || u.fault.active(now)) return false;
    u.target = combatId(target);
    u.burstLeft = 3;
    u.nextShot = now;
    return true;
  }
  scan(actor: Combatant, now: number) {
    const u = this.unit(actor);
    if (u.scan || u.fault.active(now)) return false;
    u.burstLeft = 0;
    u.scan = { start: now, end: now + 5000 };
    return true;
  }
  step(
    dt: number,
    now: number,
    actors: readonly Combatant[],
    hit: (
      target: CombatTarget,
      source: CombatPoint,
      force: number,
      kind: 'scan' | 'electric-burst',
    ) => boolean,
    prisms?: PrismShields,
    viewport?: { width: number; height: number },
    random: () => number = Math.random,
    objects: readonly CombatObject[] = [],
  ) {
    const targets: readonly CombatTarget[] = objects.length
      ? [...actors, ...objects]
      : actors;
    for (const [id, u] of this.units) {
      const self = actors.find((a) => combatId(a) === id);
      if (!self) {
        this.retire(id);
        continue;
      }
      u.previousAngle = u.angle;
      let target = actors.find(
        (a) =>
          combatId(a) === (u.scan?.lock ?? u.target) && canAcquire(self, a),
      );
      const fault = u.fault.active(now);
      u.visualKey = self.visualKey ?? u.visualKey;
      if (u.scan?.lock && !target) u.scan = undefined;
      if (u.scan && (now >= u.scan.end || fault)) u.scan = undefined;
      if (fault) u.burstLeft = 0;
      let desiredAngle = u.angle;
      if (u.scan && !u.scan.lock) {
        desiredAngle =
          Math.PI +
          Math.sin((now - u.scan.start) * 0.0033) * 2.25 +
          Math.sin((now - u.scan.start) * 0.007) * 0.18;
      } else if (target) {
        desiredAngle = Math.atan2(target.y - self.y, target.x - self.x);
      }
      u.angle =
        u.visualKey && !fault
          ? aimCalculatorWeapon(
              u.visualKey,
              desiredAngle,
              now,
              u.scan || u.burstLeft ? now + 180 : u.weaponUntil,
            )
          : turnCalculatorWeapon(u.angle, desiredAngle, dt);
      if (fault && u.visualKey) clearCalculatorWeapon(u.visualKey);
      if (u.scan && !u.scan.lock) {
        if (now - u.scan.start > 380) {
          const candidates = actors
            .filter((a) => canAcquire(self, a))
            .map((a) => {
              const dx = a.x - self.x,
                dy = a.y - self.y;
              return {
                actor: a,
                along: dx * Math.cos(u.angle) + dy * Math.sin(u.angle),
                across: Math.abs(
                  dx * Math.sin(u.angle) - dy * Math.cos(u.angle),
                ),
              };
            })
            .filter((a) => a.along > 0 && a.across < a.actor.size * 0.55)
            .sort((a, b) => a.along - b.along);
          if (candidates[0]) {
            target = candidates[0].actor;
            u.scan.lock = combatId(target);
            u.scan.lockedAt = now;
            u.scan.end = now + 3300;
            u.nextShot = now + 180;
          }
        }
      }
      if (
        !fault &&
        target &&
        now >= u.nextShot &&
        (u.burstLeft > 0 || u.scan?.lock)
      ) {
        const origin = calculatorMount(self, u.angle);
        const to = u.scan?.lock
          ? target
          : {
              x: origin.x + Math.cos(u.angle) * 1500,
              y: origin.y + Math.sin(u.angle) * 1500,
            };
        u.bolts.launch(
          origin,
          to,
          self.size * (u.scan?.lock ? 1.35 : 1),
          now,
          origin,
          {
            shockProbability: electricShockChance,
            random,
            travelDistance: Math.max(
              2200,
              Math.hypot(
                viewport?.width ??
                  Math.max(1, ...actors.map((a) => a.x + a.size)),
                viewport?.height ??
                  Math.max(1, ...actors.map((a) => a.y + a.size)),
              ) +
                self.size * 2,
            ),
          },
        );
        const bolt = u.bolts.bolts.at(-1)!;
        bolt.owner = id;
        bolt.team = self.team;
        u.force.set(bolt, u.scan?.lock ? self.size * 7 : 0);
        u.nextShot = now + (u.scan?.lock ? 68 : 88);
        u.weaponUntil = now + 180;
        if (!u.scan?.lock) u.burstLeft--;
      }
      let currentForce = 0;
      let currentSource: CombatPoint = self;
      u.bolts.step(
        dt,
        now,
        (from, to, bolt) => {
          currentForce = u.force.get(from) ?? 0;
          currentSource = from;
          const faction = bolt.team ?? self.team,
            sourceId = bolt.owner ?? id;
          const path =
            (bolt.reflections ?? 0) < 3 &&
            prisms?.active.some(
              (shield) => shield.team !== faction && now < shield.end,
            )
              ? prisms.trace(
                  from,
                  Math.atan2(bolt.vy, bolt.vx),
                  sourceId,
                  faction,
                  now,
                  viewport?.width ??
                    Math.max(1, ...actors.map((a) => a.x + a.size)),
                  viewport?.height ??
                    Math.max(1, ...actors.map((a) => a.y + a.size)),
                  Math.hypot(to.x - from.x, to.y - from.y),
                )
              : undefined;
          const first = path?.[0],
            end = first
              ? {
                  x: first.x + Math.cos(first.angle) * first.length,
                  y: first.y + Math.sin(first.angle) * first.length,
                }
              : to;
          let target: CombatTarget | undefined,
            nearest = Infinity;
          for (const a of targets) {
            if (
              !canHit(faction, a) ||
              combatId(a) === sourceId ||
              segmentDistance(a, from, end) >= a.size * 0.43 + self.size * 0.06
            )
              continue;
            const squared = (a.x - from.x) ** 2 + (a.y - from.y) ** 2;
            if (squared < nearest) {
              nearest = squared;
              target = a;
            }
          }
          if (!target && path?.[1])
            return { ...path[1], deflection: true as const };
          return target
            ? {
                x: target.x,
                y: target.y,
                actor: target.kind,
                entity: combatId(target),
              }
            : undefined;
        },
        (contact) => {
          const target = targets.find((a) => combatId(a) === contact.entity);
          return target
            ? hit(
                target,
                currentSource,
                currentForce,
                currentForce ? 'scan' : 'electric-burst',
              )
            : false;
        },
      );
      for (const bolt of u.force.keys())
        if (!u.bolts.bolts.some((live) => live === bolt)) u.force.delete(bolt);
      for (const shock of u.bolts.shocks) {
        const target = actors.find((a) => combatId(a) === shock.entity);
        if (target) {
          shock.x = target.x;
          shock.y = target.y;
        }
      }
    }
  }
  retire(id: CombatId) {
    const unit = this.units.get(id);
    if (!unit) return;
    unit.bolts.clear();
    unit.force.clear();
    if (unit.visualKey) clearCalculatorWeapon(unit.visualKey);
    this.units.delete(id);
  }
  clear() {
    for (const id of this.units.keys()) this.retire(id);
  }
}
