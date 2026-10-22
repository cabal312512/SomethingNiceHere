import { ContactDamage } from '../../entities/contact-damage';
import {
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { CombatSession } from '../combat/session';
import { CombatAftermath } from '../combat/aftermath';
import { paintEntityBuffs } from '../../entities/buff-paint';
import { CombatVitality } from '../combat/vitality';
import { type Combatant, type CombatPoint } from '../combat/model';
import { paintCompanionCombat } from '../companion-combat-paint';
import { paintSproutLift, type CompanionParticle } from '../companion-effects';
import {
  emitCalculatorArrival,
  emitCalculatorArrivalPulse,
} from '../calculator-effects';
import { clearCalculatorWeapon } from '../calculator-weapon';
import type { PageActor } from './world';
import { canCompanionAttack } from '../combat/battle-attributes';
import { GroundCompanionMotion } from '../ground-behavior';
import { easeCombatAngle } from '../combat/movement';
import {
  advanceParalyzedMotion,
  paralysisAngle,
} from '../combat/paralysis-motion';
export const pageEncounterTiming = {
  interval: 120000,
  chance: 0.12,
  arrival: 600,
} as const;
export type EncounterFrame = {
  time: number;
  dt: number;
  width: number;
  height: number;
  actors: readonly PageActor[];
  held?: object;
  onBoundaryImpact?: (actor: Combatant, speed: number) => void;
  onDefeat(actor: PageActor): void;
  particles: CompanionParticle[];
  random: () => number;
  randomPosition(size: number): CombatPoint;
  project(point: CombatPoint, size: number, kind?: CompanionKind): CombatPoint;
  supports?(actor: PageActor): boolean;
  navigate?(
    identity: object,
    from: CombatPoint,
    goal: CombatPoint,
    size: number,
    kind?: CompanionKind,
  ): CombatPoint;
};
/** Ambient encounters own only battle lifetime; existing page adapters retain actor identity. */
export class PageEncounter {
  readonly vitality = new CombatVitality();
  readonly contacts = new ContactDamage(this.vitality);
  private session = new CombatSession(this.vitality);
  private readonly aftermath = new CombatAftermath();
  private buffActors: readonly PageActor[] = [];
  private nextCheck = Infinity;
  private armed = false;
  private suppressed = false;
  private controlled = new Set<PageActor>();
  private fighting = false;
  private arrivalFlash = false;
  private peaceful = false;
  private groundActors = new Set<string>();
  private groundMotion = new GroundCompanionMotion();
  private lifted = new Set<CompanionKind>();
  private caster?: PageActor;
  private passenger?: PageActor;
  private orbit = { next: Infinity, until: 0 };
  constructor(active = true) {
    if (active) this.arm(0);
  }
  setPeaceful(value: boolean, f: EncounterFrame) {
    if (value === this.suppressed) return;
    this.suppressed = value;
    this.nextCheck = f.time + pageEncounterTiming.interval;
    if (value) this.interrupt(f);
  }
  get enabled() {
    return this.armed && !this.suppressed;
  }
  get permitted() {
    return !this.suppressed;
  }
  get cardPassThrough(): ReadonlySet<CompanionKind> {
    return this.lifted;
  }
  get controllingSprout() {
    return !!this.passenger;
  }
  keepsPhysics(actor: PageActor) {
    return this.groundActors.has(actor.kind);
  }
  arm(now: number) {
    if (this.armed) return;
    this.armed = true;
    this.nextCheck = now + pageEncounterTiming.interval;
  }
  private end(now = 0, fade = false) {
    if (fade) this.aftermath.retain(this.session, now);
    else this.session.stop();
    this.session = new CombatSession(this.vitality);
    this.fighting = false;
    for (const a of this.controlled) this.groundMotion.reset(a.body);
    this.controlled.clear();
    this.groundActors.clear();
    this.lifted.clear();
    this.caster = this.passenger = undefined;
    this.orbit.until = 0;
  }
  retire(actor: PageActor, f: EncounterFrame) {
    if (!actor.visible) return;
    if (actor.kind === 'calculator')
      this.combat.detonateCalculator(
        this.sample(actor),
        f.time,
        f.actors.filter((a) => a.visible).map((a) => this.sample(a)),
        f,
        f.particles,
        f.random,
      );
    if (actor.kind !== 'calculator') this.combat.retireEntity(actor.kind);
    f.onDefeat(actor);
    // A manually defeated idle intruder still gets a complete death wave.
    if (actor.kind === 'calculator' && !this.fighting) this.end(f.time, true);
  }
  get combat() {
    return this.session.combat;
  }
  get battling() {
    return this.fighting;
  }
  get foregroundActive() {
    return this.fighting || this.aftermath.active;
  }
  controls(actor: PageActor) {
    return this.controlled.has(actor);
  }
  get replicas() {
    return this.combat.replicas.actors;
  }
  get activeSkills() {
    return [
      ...this.combat.auras.map((a) => a.kind),
      ...(this.combat.meteors.circles.length ? ['meteorstorm'] : []),
      ...(this.combat.starNets.active.length ? ['starnet'] : []),
      ...(this.combat.pulses.casts.length ? ['pulse'] : []),
      ...(this.combat.infernos.active.some((a) => a.phase !== 'ending')
        ? ['inferno']
        : []),
      ...(this.battling ? ['encounter'] : []),
    ];
  }
  spawn(f: EncounterFrame) {
    if (!this.enabled) return false;
    const calc = f.actors.find((a) => a.kind === 'calculator');
    if (!calc || calc.visible) return false;
    this.vitality.forget('calculator');
    this.vitality.ensure('calculator', 'calculator');
    const point = f.randomPosition(calc.size);
    Object.assign(calc.body, point, { vx: 0, vy: 0, angle: 0, omega: 0 });
    calc.body.sync();
    calc.visible = true;
    calc.expression = 'unimpressed';
    calc.appearAt = f.time + pageEncounterTiming.arrival;
    calc.reactionUntil = 0;
    this.arrivalFlash = false;
    this.peaceful = false;
    emitCalculatorArrival(f.particles, {
      ...point,
      w: calc.size,
      h: calc.size,
    });
    return true;
  }
  /** Scene handoffs revive the cohort without reviving a defeated intruder. */
  resetCohort(actors: readonly PageActor[]) {
    this.end();
    this.aftermath.clear();
    this.contacts.clear();
    for (const a of actors)
      if (a.kind !== 'calculator') this.vitality.forget(a.kind);
  }
  interrupt(f: EncounterFrame) {
    if (!this.fighting) return false;
    this.peaceful = true;
    this.end(f.time, true);
    for (const a of f.actors) {
      if (!a.visible) continue;
      clearCalculatorWeapon(a.body);
      a.hitUntil = 0;
      a.expression = 'surprised';
      a.reactionUntil = f.time + 900;
      a.plan = undefined;
      a.body.vx *= 0.25;
      a.body.vy *= 0.25;
    }
    return true;
  }
  step(f: EncounterFrame) {
    if (!this.armed) return;
    this.buffActors = f.actors;
    if (!this.fighting && !this.aftermath.active) this.vitality.step(f.time);
    if (this.aftermath.active) {
      const living = f.actors.filter(
        (a) => a.visible && this.vitality.alive(a.kind),
      );
      const impulses = this.aftermath.step(
        living.map((a) => this.sample(a)),
        f.time,
        f.particles,
        f.random,
      );
      for (const a of living) {
        const impulse = impulses.get(a.kind);
        if (impulse && a.body !== f.held) {
          a.body.vx += impulse.x;
          a.body.vy += impulse.y;
          a.expression = 'hurt';
          a.reactionUntil = f.time + 420;
          a.hitUntil = f.time + 150;
        }
      }
    }
    this.controlled.clear();
    if (!this.fighting) {
      this.groundActors.clear();
      for (const a of f.actors)
        if (a.visible && this.combat.isParalyzed(a.kind, f.time)) {
          this.controlled.add(a);
          a.expression = 'hurt';
          if (a.body !== f.held) {
            const sample = this.sample(a);
            advanceParalyzedMotion(sample, f.dt, {
              width: f.width,
              height: f.height,
              project: f.project,
            });
            Object.assign(a.body, {
              x: sample.x,
              y: sample.y,
              vx: sample.vx,
              vy: sample.vy,
            });
            const buff = this.combat.buffs.get(a.kind, 'paralyzed', f.time)!;
            const angle = paralysisAngle(buff, f.time, a.kind);
            a.body.angle = easeCombatAngle(a.body.angle, angle, f.dt, true);
            a.body.sync();
          }
        }
    }
    if (!this.suppressed && f.time >= this.nextCheck) {
      this.nextCheck = f.time + pageEncounterTiming.interval;
      if (f.random() < pageEncounterTiming.chance) this.spawn(f);
    }
    for (const a of f.actors)
      if (a.visible && !this.vitality.alive(a.kind)) this.retire(a, f);
    if (this.peaceful) return;
    const calc = f.actors.find((a) => a.kind === 'calculator');
    if (!calc?.visible) {
      if (this.fighting || this.combat.waves.length) this.end(f.time, true);
      return;
    }
    if (f.time < (calc.appearAt ?? 0)) return;
    if (!this.arrivalFlash) {
      this.arrivalFlash = true;
      emitCalculatorArrivalPulse(
        f.particles,
        { ...calc.body, w: calc.size, h: calc.size },
        f.random,
      );
    }
    const present = f.actors.filter(
      (a) =>
        a.visible && f.time >= (a.appearAt ?? 0) && this.vitality.alive(a.kind),
    );
    if (present.length < 2) {
      if (this.fighting) {
        this.end(f.time, true);
        for (const a of present) {
          a.hitUntil = 0;
          a.body.vx = a.body.vy = 0;
          a.plan = undefined;
        }
      }
      return;
    }
    this.fighting = true;
    this.groundActors.clear();
    this.lifted.clear();
    this.caster = present.find(
      (a) => a.kind === 'sprout' && !this.combat.isParalyzed(a.kind, f.time),
    );
    this.passenger = this.caster
      ? present.find(
          (a) => a.kind === 'ember' && !this.combat.isParalyzed(a.kind, f.time),
        )
      : undefined;
    if (this.passenger) this.lifted.add('ember');
    for (const a of present)
      if (
        !canCompanionAttack(a.kind) &&
        !defaultFlyingCompanions.includes(a.kind)
      )
        this.groundActors.add(a.kind);
    const samples = present.map((a) => this.sample(a));
    this.vitality.statuses.grantHealthProtection('sprout', 'page-encounter');
    this.session.step(
      samples,
      f.time,
      f.dt,
      {
        width: f.width,
        height: f.height,
        project: f.project,
        navigate: f.navigate,
        held: present.find((a) => a.body === f.held)?.kind,
        externallyMoved: this.groundActors,
        onBoundaryImpact: f.onBoundaryImpact,
      },
      f.particles,
      f.random,
    );
    for (const sample of samples) {
      const a = present.find((a) => a.kind === sample.kind)!;
      const paralyzed = this.combat.isParalyzed(a.kind, f.time);
      if (paralyzed) {
        this.groundActors.delete(a.kind);
        this.groundMotion.reset(a.body);
      }
      this.controlled.add(a);
      if (!this.vitality.alive(a.kind)) {
        Object.assign(a.body, { x: sample.x, y: sample.y });
        a.body.sync();
        this.retire(a, f);
        continue;
      }
      if (a.body !== f.held) {
        if (this.groundActors.has(a.kind)) {
          this.groundMotion.evade(
            a,
            calc.body,
            f.time,
            f.dt,
            f.width,
            f.supports?.(a) ?? false,
            f.random,
          );
          const impulse = this.combat.takeImpulse(a.kind);
          if (impulse) {
            a.body.vx += impulse.x;
            a.body.vy += impulse.y;
          }
        } else {
          Object.assign(a.body, {
            x: sample.x,
            y: sample.y,
            vx: sample.vx,
            vy: sample.vy,
          });
          a.body.angle = this.session.orient(
            sample,
            a.body.angle,
            f.time,
            f.dt,
          );
          a.body.sync();
        }
      }
      a.hitUntil = Math.max(a.hitUntil ?? 0, this.combat.flashUntil(a.kind));
      a.expression = paralyzed
        ? 'hurt'
        : a.expression === 'hurt' && f.time < a.reactionUntil
          ? 'hurt'
          : !canCompanionAttack(a.kind) &&
              this.combat.feedback(a.kind, f.time) !== 'hurt'
            ? Math.floor(f.time / 1300) % 5 === 0
              ? 'scared'
              : Math.floor(f.time / 1700) % 4 === 0
                ? 'straining'
                : 'looking'
            : this.combat.feedback(a.kind, f.time);
      if (a.cloud) a.cloud.mode = 'float';
    }
    if (
      !this.caster?.visible ||
      !this.passenger?.visible ||
      this.combat.isParalyzed('sprout', f.time) ||
      this.combat.isParalyzed('ember', f.time)
    ) {
      this.caster = this.passenger = undefined;
      this.lifted.clear();
    }
    if (!calc.visible) this.end(f.time, true);
  }
  private sample(a: PageActor): Combatant {
    return {
      id: a.kind,
      kind: a.kind,
      visualKey: a.body,
      x: a.body.x,
      y: a.body.y,
      vx: a.body.vx,
      vy: a.body.vy,
      size: a.size,
      contact: a.contact,
      team: a.kind === 'calculator' ? 1 : 0,
    };
  }
  paint(
    ctx: CanvasRenderingContext2D,
    f: {
      time: number;
      width: number;
      height: number;
    },
    front?: CanvasRenderingContext2D,
  ) {
    this.aftermath.paint(ctx, f.time, f.width, f.height, front);
    if (!this.vitality.buffs.empty)
      paintEntityBuffs(
        ctx,
        this.vitality.buffs,
        this.buffActors
          .filter((a) => a.visible)
          .map((a) => ({ id: a.kind, x: a.body.x, y: a.body.y, size: a.size })),
        f.time,
      );
    if (this.fighting)
      paintCompanionCombat(ctx, this.combat, f.time, f.width, f.height, front, {
        buffs: false,
      });
    if (this.caster && this.passenger)
      paintSproutLift(
        ctx,
        { ...this.caster.body, w: this.caster.size, h: this.caster.size },
        {
          ...this.passenger.body,
          w: this.passenger.size,
          h: this.passenger.size,
        },
        f.time,
        this.orbit,
      );
  }
  dispose() {
    this.aftermath.clear();
    this.session.stop();
    this.buffActors = [];
    this.vitality.clear();
    for (const a of this.controlled) this.groundMotion.reset(a.body);
    this.controlled.clear();
    this.groundActors.clear();
    this.lifted.clear();
    this.caster = this.passenger = undefined;
    this.orbit.until = 0;
    this.armed = false;
    this.nextCheck = Infinity;
  }
}
