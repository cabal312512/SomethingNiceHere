import {
  companionCatalog,
  defaultFlyingCompanions,
  type CompanionKind,
} from '@snh/contracts/companions';
import { CombatSession } from '../combat/session';
import { CombatVitality } from '../combat/vitality';
import { type Combatant, type CombatPoint } from '../combat/model';
import { paintCompanionCombat } from '../companion-combat-paint';
import {
  emitCompanionBurst,
  paintSproutLift,
  type CompanionParticle,
} from '../companion-effects';
import {
  emitCalculatorArrival,
  emitCalculatorArrivalPulse,
} from '../calculator-effects';
import { clearCalculatorWeapon } from '../calculator-weapon';
import type { PageActor } from './world';
import { canCompanionAttack } from '../combat/battle-attributes';
import { GroundCompanionMotion } from '../ground-behavior';

export const pageEncounterTiming = {
  interval: 120000,
  chance: 0.05,
  arrival: 600,
} as const;
export type EncounterFrame = {
  time: number;
  dt: number;
  width: number;
  height: number;
  reduced: boolean;
  actors: readonly PageActor[];
  held?: object;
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
  private session = new CombatSession(this.vitality);
  private nextCheck = Infinity;
  private armed = false;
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
  get enabled() {
    return this.armed;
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
  private end() {
    this.session.stop();
    this.session = new CombatSession(this.vitality);
    this.fighting = false;
    for (const a of this.controlled) this.groundMotion.reset(a.body);
    this.controlled.clear();
    this.groundActors.clear();
    this.lifted.clear();
    this.caster = this.passenger = undefined;
    this.orbit.until = 0;
  }
  private retire(actor: PageActor, f: EncounterFrame) {
    actor.visible = false;
    actor.hitUntil = 0;
    clearCalculatorWeapon(actor.body);
    emitCompanionBurst(
      f.particles,
      actor.body.x,
      actor.body.y,
      companionCatalog[actor.kind].color,
      f.reduced ? 8 : 28,
      1.7,
      f.random,
    );
    this.combat.retireEntity(actor.kind);
  }
  get combat() {
    return this.session.combat;
  }
  get battling() {
    return this.fighting;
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
      ...(this.battling ? ['encounter'] : []),
    ];
  }
  spawn(f: EncounterFrame) {
    if (!this.armed) return false;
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
    emitCalculatorArrival(
      f.particles,
      { ...point, w: calc.size, h: calc.size },
      f.reduced,
    );
    return true;
  }
  /** Scene handoffs revive the cohort without reviving a defeated intruder. */
  resetCohort(actors: readonly PageActor[]) {
    this.end();
    for (const a of actors)
      if (a.kind !== 'calculator') this.vitality.forget(a.kind);
  }
  interrupt(f: EncounterFrame) {
    if (!this.fighting) return false;
    this.peaceful = true;
    this.end();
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
    this.controlled.clear();
    if (f.time >= this.nextCheck) {
      this.nextCheck = f.time + pageEncounterTiming.interval;
      if (f.random() < pageEncounterTiming.chance) this.spawn(f);
    }
    if (this.peaceful) return;
    for (const a of f.actors)
      if (a.visible && !this.vitality.alive(a.kind)) this.retire(a, f);
    const calc = f.actors.find((a) => a.kind === 'calculator');
    if (!calc?.visible) {
      if (this.fighting) this.end();
      return;
    }
    if (f.time < (calc.appearAt ?? 0)) return;
    if (!this.arrivalFlash) {
      this.arrivalFlash = true;
      emitCalculatorArrivalPulse(
        f.particles,
        { ...calc.body, w: calc.size, h: calc.size },
        f.reduced,
        f.random,
      );
    }
    const present = f.actors.filter(
      (a) =>
        a.visible && f.time >= (a.appearAt ?? 0) && this.vitality.alive(a.kind),
    );
    if (present.length < 2) {
      if (this.fighting) {
        this.end();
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
    this.caster = present.find((a) => a.kind === 'sprout');
    this.passenger = this.caster
      ? present.find((a) => a.kind === 'ember')
      : undefined;
    if (this.passenger) this.lifted.add('ember');
    for (const a of present)
      if (
        !canCompanionAttack(a.kind) &&
        !defaultFlyingCompanions.includes(a.kind)
      )
        this.groundActors.add(a.kind);
    const samples: Combatant[] = present.map((a) => ({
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
    }));
    this.vitality.statuses.grantInvulnerability('sprout', 'page-encounter');
    this.session.step(
      samples,
      f.time,
      f.dt,
      {
        width: f.width,
        height: f.height,
        reduced: f.reduced,
        project: f.project,
        navigate: f.navigate,
        held: present.find((a) => a.body === f.held)?.kind,
        externallyMoved: this.groundActors,
      },
      f.particles,
      f.random,
    );
    for (const sample of samples) {
      const a = present.find((a) => a.kind === sample.kind)!;
      this.controlled.add(a);
      if (!this.vitality.alive(a.kind)) {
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
            f.reduced,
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
          const angle = this.session.angle(sample, f.time);
          a.body.angle += (angle - a.body.angle) * (1 - Math.exp(-f.dt * 9));
          a.body.sync();
        }
      }
      a.hitUntil = this.combat.flashUntil(a.kind);
      a.expression =
        !canCompanionAttack(a.kind) &&
        this.combat.feedback(a.kind, f.time) !== 'hurt'
          ? Math.floor(f.time / 1300) % 5 === 0
            ? 'scared'
            : Math.floor(f.time / 1700) % 4 === 0
              ? 'straining'
              : 'looking'
          : this.combat.feedback(a.kind, f.time);
      if (a.cloud) a.cloud.mode = 'float';
    }
    if (!this.caster?.visible || !this.passenger?.visible) {
      this.caster = this.passenger = undefined;
      this.lifted.clear();
    }
    if (!calc.visible) this.end();
  }
  paint(
    ctx: CanvasRenderingContext2D,
    f: { time: number; width: number; height: number; reduced: boolean },
    front?: CanvasRenderingContext2D,
  ) {
    if (this.fighting)
      paintCompanionCombat(
        ctx,
        this.combat,
        f.time,
        f.width,
        f.height,
        f.reduced,
        front,
      );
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
        f.reduced,
      );
  }
  dispose() {
    this.session.stop();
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
