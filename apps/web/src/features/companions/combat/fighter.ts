import type { CompanionCombat } from '../companion-combat';
import type { CompanionParticle } from '../companion-particle';
import { advanceCombatMotion, viewportContact } from './movement';
import { SproutEvasion } from './sprout-evasion';
import { advanceParalyzedMotion, paralysisAngle } from './paralysis-motion';
import { canCompanionAttack } from './battle-attributes';
import {
  starNetAttributes,
  calculatorPulseAttributes,
} from '@snh/contracts/entity-attributes';
import {
  clamp,
  combatId,
  canAcquire,
  combatKnockback,
  combatCooldowns,
  type Combatant,
  type CombatKind,
  type CombatPoint,
  type CombatObject,
} from './model';
export type BattleSpace = {
  width: number;
  height: number;
  held?: string;
  onBoundaryImpact?: (actor: Combatant, normalSpeed: number) => void;
  externallyMoved?: ReadonlySet<string>;
  objects?: readonly CombatObject[];
  navigate?(
    identity: object,
    from: CombatPoint,
    goal: CombatPoint,
    size: number,
    kind?: CombatKind,
  ): CombatPoint;
  project(point: CombatPoint, size: number, kind?: CombatKind): CombatPoint;
};
const profiles = {
  sprout: { speed: 690, response: 5.5, think: 300 },
  comet: { speed: 1250, response: 11, think: 270 },
  ember: { speed: 340, response: 2.4, think: 360 },
  calculator: { speed: 490, response: 5, think: 180 },
  cloud: { speed: 135, response: 2.2, think: 650 },
} as const;
/** One brain per fighter: shared abilities, independent decisions and movement memory. */
export class CombatFighter {
  private get profile() {
    return this.kind === 'sprout'
      ? profiles.sprout
      : this.kind === 'comet'
        ? profiles.comet
        : this.kind === 'ember'
          ? profiles.ember
          : this.kind === 'calculator'
            ? profiles.calculator
            : this.kind === 'cloud'
              ? profiles.cloud
              : undefined;
  }
  mode: 'pursue' | 'evade' | 'casting' | 'striking' = 'pursue';
  private nextThink = 0;
  private nextMajor: number;
  private nextDodge = 0;
  private lastEvade = 0;
  private dodge: CombatPoint = { x: 0, y: 0 };
  private side = 1;
  private nextCometUltimate: 'nova' | 'crossfire';
  private netNext = false;
  private nextSproutUltimate: 'meteorstorm' | 'starstorm' = 'meteorstorm';
  private impulse: CombatPoint = { x: 0, y: 0 };
  private evasion?: SproutEvasion;
  private departure?: {
    goal: CombatPoint;
    until: number;
  };
  constructor(
    readonly kind: CombatKind,
    now: number,
    private random: () => number = Math.random,
  ) {
    this.nextMajor = now + 6500 + random() * 3500;
    this.nextCometUltimate = random() < 0.55 ? 'nova' : 'crossfire';
    if (kind === 'sprout') this.evasion = new SproutEvasion(now, random);
  }
  private enemy(self: Combatant, actors: readonly Combatant[]) {
    let nearest: Combatant | undefined,
      distance = Infinity;
    for (const a of actors) {
      if (!canAcquire(self, a)) continue;
      const squared = (a.x - self.x) ** 2 + (a.y - self.y) ** 2;
      if (squared < distance) {
        distance = squared;
        nearest = a;
      }
    }
    return nearest;
  }
  move(
    self: Combatant,
    actors: readonly Combatant[],
    combat: CompanionCombat,
    now: number,
    dt: number,
    space: BattleSpace,
    particles?: CompanionParticle[],
  ) {
    if (space.held === combatId(self)) return;
    const id = combatId(self);
    if (combat.isParalyzed(id, now)) {
      this.mode = 'casting';
      this.impulse.x = this.impulse.y = 0;
      this.departure = undefined;
      const received = combat.takeImpulse(id);
      if (received) {
        self.vx += received.x;
        self.vy += received.y;
      }
      advanceParalyzedMotion(self, dt, space);
      return;
    }
    if (space.externallyMoved?.has(id)) return;
    const target = this.enemy(self, actors);
    if (!target) return;
    const received = combat.takeImpulse(id);
    if (received) {
      this.impulse.x += received.x;
      this.impulse.y += received.y;
    }
    if (combat.isProtected(id, now)) this.impulse.x = this.impulse.y = 0;
    if (combat.meteors.charging(id, now)) {
      this.mode = 'casting';
      self.vx = self.vy = 0;
      advanceCombatMotion(self, this.impulse, dt, space);
      this.impulse.x *= Math.exp(-dt * combatKnockback.decay);
      this.impulse.y *= Math.exp(-dt * combatKnockback.decay);
      return;
    }
    if (combat.starNets.placing(id, now)) {
      this.mode = 'casting';
      self.vx = self.vy = this.impulse.x = this.impulse.y = 0;
      return;
    }
    if (combat.infernos.move(self, actors, now, dt, space, this.impulse)) {
      this.mode = 'striking';
      return;
    }
    if (combat.calculators.units.get(id)?.fault.active(now)) {
      self.vy += 680 * dt;
      advanceCombatMotion(self, this.impulse, dt, space);
      this.impulse.x *= Math.exp(-dt * combatKnockback.decay);
      this.impulse.y *= Math.exp(-dt * combatKnockback.decay);
      return;
    }
    if (combat.dashes.has(id)) {
      this.mode = 'striking';
      if (combat.dashes.finishing(id)) {
        advanceCombatMotion(self, this.impulse, dt, space);
        self.vx *= Math.exp(-dt * 5);
        self.vy *= Math.exp(-dt * 5);
      }
      return;
    }
    this.mode =
      combat.isCasting(id, now) &&
      !combat.meteors.released(id, now) &&
      !combat.starNets.has(id, now)
        ? 'casting'
        : 'pursue';
    if (
      particles &&
      this.mode !== 'casting' &&
      this.evasion?.tryTeleport(
        self,
        actors,
        now,
        space,
        particles,
        this.random,
      )
    )
      this.impulse.x = this.impulse.y = 0;
    let aim: CombatPoint;
    if (this.kind === 'comet') {
      const threat = combat.attacks.find(
        (s) =>
          s.team !== self.team &&
          now >= s.start &&
          'vx' in s &&
          Math.hypot(s.x - self.x, s.y - self.y) < self.size * 4.5,
      );
      if (now >= this.nextDodge || (threat && now - this.lastEvade > 320)) {
        this.lastEvade = now;
        this.side *= -1;
        this.nextDodge = now + 360 + this.random() * 380;
        this.dodge = threat
          ? {
              x: self.x - Math.sin(threat.angle) * self.size * 3.5 * this.side,
              y: self.y + Math.cos(threat.angle) * self.size * 3.5 * this.side,
            }
          : {
              x: space.width * (0.25 + this.random() * 0.55),
              y: space.height * (0.17 + this.random() * 0.65),
            };
      }
      aim = this.dodge;
      if (this.mode !== 'casting') this.mode = 'evade';
    } else if (this.kind === 'cloud') {
      const dx = self.x - target.x,
        dy = self.y - target.y,
        length = Math.hypot(dx, dy) || 1;
      aim = {
        x: self.x + (dx / length) * 250,
        y: self.y + (dy / length) * 200 + Math.sin(now * 0.001) * 60,
      };
      this.mode = 'evade';
    } else if (this.kind === 'sprout') {
      const away = Math.atan2(self.y - target.y, self.x - target.x),
        orbit = Math.sin(now * 0.0013) * 0.32,
        range = Math.min(
          Math.min(space.width, space.height) * 0.34,
          self.size * 6,
        );
      aim = this.evasion?.goal(now) ?? {
        x: target.x + Math.cos(away + orbit) * range,
        y: target.y + Math.sin(away + orbit) * range,
      };
    } else if (this.kind === 'calculator') {
      if (now >= this.nextDodge) {
        this.nextDodge = now + 750 + this.random() * 1100;
        const angle = this.random() * Math.PI * 2,
          radius = self.size * (3.8 + this.random() * 3.2);
        this.dodge = {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius * 0.8,
        };
      }
      aim = {
        x: target.x + this.dodge.x,
        y: target.y + this.dodge.y + Math.sin(now * 0.0021) * self.size,
      };
      if (this.mode !== 'casting') this.mode = 'evade';
    } else
      aim = { x: target.x - self.size * 1.7, y: target.y + self.size * 0.3 };
    const profile = this.profile;
    if (!profile) return;
    const scale = space.width < 700 ? 0.6 : 1;
    const cast = combat.shields.casting(id, now);
    const speed =
      profile.speed *
      scale *
      1 *
      (cast ? 0.2 : this.mode === 'casting' ? 0.65 : 1);
    const edge = viewportContact(self, aim, space);
    if (
      edge &&
      Math.abs(self.vx * edge.y - self.vy * edge.x) < 0.05 &&
      (!this.departure || now >= this.departure.until)
    )
      this.turnFromContact(self, edge, now);
    if (this.departure && now < this.departure.until) aim = this.departure.goal;
    const point =
        space.navigate?.(this, self, aim, self.size, self.kind) ??
        space.project(aim, self.size, self.kind),
      dx = point.x - self.x,
      dy = point.y - self.y,
      distance = Math.hypot(dx, dy) || 1;
    const blend = 1 - Math.exp(-dt * profile.response),
      velocity = Math.min(speed, distance * 5);
    self.vx += ((dx / distance) * velocity - self.vx) * blend;
    self.vy += ((dy / distance) * velocity - self.vy) * blend;
    if (cast) self.vy -= self.size * dt * 9;
    const contact = advanceCombatMotion(self, this.impulse, dt, space);
    if (contact) this.turnFromContact(self, contact, now);
    this.impulse.x *= Math.exp(-dt * combatKnockback.decay);
    this.impulse.y *= Math.exp(-dt * combatKnockback.decay);
  }
  private turnFromContact(self: Combatant, normal: CombatPoint, now: number) {
    this.departure = {
      goal: {
        x: self.x + normal.x * self.size * 4,
        y: self.y + normal.y * self.size * 4,
      },
      until: now + 700,
    };
  }
  decide(
    self: Combatant,
    actors: readonly Combatant[],
    combat: CompanionCombat,
    now: number,
  ) {
    if (combat.isParalyzed(combatId(self), now)) return;
    if (!canCompanionAttack(this.kind)) return;
    if (now < this.nextThink) return;
    const profile = this.profile;
    if (!profile) return;
    this.nextThink = now + profile.think + this.random() * 190;
    const target = this.enemy(self, actors);
    if (!target || combat.isCasting(combatId(self), now)) return;
    if (this.kind === 'calculator') {
      const unit = combat.calculators.unit(self);
      if (unit.fault.active(now)) return;
      const pulse =
        !self.decoyOf &&
        now >= this.nextMajor &&
        combat.ready('pulse', now, combatId(self)) &&
        this.random() < calculatorPulseAttributes.chance;
      if (
        !self.decoyOf &&
        now >= this.nextMajor &&
        combat.request(
          pulse ? 'pulse' : 'replicas',
          self,
          pulse ? target : self,
          now,
          this.random,
        )
      ) {
        this.nextMajor = now + 21000 + this.random() * 5000;
        return;
      }
      if (this.random() < 0.22 && combat.request('prism', self, self, now))
        return;
      if (this.random() < 0.32 && combat.request('scan', self, target, now))
        return;
      combat.request('electric-burst', self, target, now);
      return;
    }
    if (
      this.kind === 'ember' &&
      now >= this.nextMajor &&
      combat.request('inferno', self, target, now)
    ) {
      this.nextMajor = now + combatCooldowns.inferno + this.random() * 4500;
      return;
    }
    if (now >= this.nextMajor && this.kind !== 'ember') {
      const action =
        this.kind === 'sprout'
          ? this.nextSproutUltimate
          : this.netNext &&
              combat.ready('starnet', now, combatId(self)) &&
              this.random() < starNetAttributes.chance
            ? 'starnet'
            : this.nextCometUltimate;
      if (combat.request(action, self, target, now, this.random)) {
        this.nextMajor = now + 11500 + this.random() * 6500;
        if (this.kind === 'comet') {
          this.netNext = true;
          if (action !== 'starnet')
            this.nextCometUltimate = action === 'nova' ? 'crossfire' : 'nova';
        }
        if (this.kind === 'sprout')
          this.nextSproutUltimate =
            action === 'meteorstorm' ? 'starstorm' : 'meteorstorm';
        return;
      }
    }
    if (this.kind === 'sprout') {
      const allies = actors.filter(
        (a) => a.team === self.team && !combat.isProtected(combatId(a), now),
      );
      const threatened = allies.filter(
        (a) =>
          combat.feedback(combatId(a), now) === 'hurt' ||
          combat.isCasting(combatId(target), now) ||
          combat.attacks.some(
            (shot) => shot.team !== a.team && shot.target === combatId(a),
          ),
      );
      if (
        threatened.length &&
        this.random() < 0.58 &&
        combat.request(
          'shield',
          self,
          threatened[
            Math.min(
              threatened.length - 1,
              Math.floor(this.random() * threatened.length),
            )
          ]!,
          now,
        )
      )
        return;
      if (
        this.random() < 0.32 &&
        combat.request('seeker', self, target, now, this.random)
      )
        return;
      combat.request('water', self, target, now, this.random);
    } else if (this.kind === 'comet') {
      if (this.random() < 0.25 && combat.request('dash', self, target, now))
        return;
      combat.request('laser', self, target, now, this.random);
    } else if (
      Math.hypot(target.x - self.x, target.y - self.y) <
      self.size * 6.2
    )
      combat.request('flame', self, target, now, this.random);
  }
  angle(self: Combatant, combat: CompanionCombat, now: number) {
    const paralysis = combat.buffs.get(combatId(self), 'paralyzed', now);
    if (paralysis) return paralysisAngle(paralysis, now, combatId(self));
    if (combat.infernos.has(combatId(self), now)) return 0;
    const cast = combat.shields.casting(combatId(self), now);
    return cast
      ? -Math.sin(((now - cast.start) / (cast.end - cast.start)) * Math.PI) *
          0.22
      : clamp(self.vx * 0.00025, -0.35, 0.35);
  }
}
