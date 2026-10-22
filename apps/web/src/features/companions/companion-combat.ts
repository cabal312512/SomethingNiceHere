import { combatId, canHit, type CombatId } from './combat/model';
import {
  emitCompanionBurst,
  type CompanionParticle,
} from './companion-effects';
import { emitCometBlink } from './comet-effects';
import { CometDashes } from './combat/dashes';
import { VerdantShields } from './combat/shields';
import { createSeeker } from './combat/missiles';
import { PrismShields } from './combat/prism-shields';
import { CalculatorWeapons } from './combat/calculator-weapons';
import { CalculatorReplicas } from './combat/calculator-replicas';
import type { CombatVitality, DamagePacket } from './combat/vitality';
import type { DamageKind } from './combat/battle-attributes';
import { aftermathTiming } from './combat/aftermath-timing';
import { clearCalculatorWeapon } from './calculator-weapon';
import { EntityBuffs } from '../entities/buffs';
import { CombatHitResponse } from './combat/hit-response';
import { EmberInfernos } from './combat/ember-inferno';
import { MeteorStorms } from './combat/meteor-storm';
import { StarNets } from './combat/star-net';
import { CalculatorPulses } from './combat/calculator-pulse';
import { touchesFlame } from './combat/flame-contact';
import { SkillInterruptions } from './combat/skill-interruptions';
import {
  meteorAttributes,
  skillDamage,
} from '@snh/contracts/entity-attributes';
export * from './combat/model';
import {
  combatCooldowns,
  combatLimits,
  combatKnockback,
  combatImpactDuration,
  laserTiming,
  novaTiming,
  ownerOf,
  clamp,
  segmentDistance,
  type CombatAction,
  type Combatant,
  type CombatObject,
  type CombatTarget,
  type CombatAttack,
  type CombatBlast,
  type CombatAura,
  type CombatWave,
  type CombatPoint,
  type BaseAttack,
  type NovaAura,
} from './combat/model';
/** Opt-in abilities only: no ambient scheduler, health changes, or page mutations. */
export class CompanionCombat {
  readonly buffs: EntityBuffs;
  readonly calculators: CalculatorWeapons;
  readonly shields: VerdantShields;
  readonly prisms: PrismShields;
  readonly infernos: EmberInfernos;
  readonly meteors = new MeteorStorms();
  readonly starNets = new StarNets();
  readonly pulses = new CalculatorPulses();
  readonly interruptions = new SkillInterruptions();
  constructor(private readonly vitality?: CombatVitality) {
    this.buffs = vitality?.buffs ?? new EntityBuffs();
    this.calculators = new CalculatorWeapons(this.buffs);
    this.shields = new VerdantShields(vitality?.statuses);
    this.prisms = new PrismShields(vitality?.statuses);
    this.infernos = new EmberInfernos(this.buffs);
  }
  actors: readonly Combatant[] = [];
  targets: readonly CombatTarget[] = [];
  readonly attacks: CombatAttack[] = [];
  readonly blasts: CombatBlast[] = [];
  readonly auras: CombatAura[] = [];
  readonly waves: CombatWave[] = [];
  readonly dashes = new CometDashes();
  readonly replicas = new CalculatorReplicas();
  private readonly hits = new CombatHitResponse();
  private cooldowns = new Map<string, number>();
  private active = true;
  private nextStormBloom = 0;
  private hitRandom: () => number = Math.random;
  isCasting(kind: CombatId, now: number) {
    return (
      this.auras.some((aura) => aura.owner === kind && now < aura.end) ||
      this.dashes.has(kind) ||
      this.infernos.has(kind, now) ||
      this.meteors.has(kind, now) ||
      this.starNets.has(kind, now) ||
      this.pulses.has(kind, now) ||
      !!this.shields.casting(kind, now)
    );
  }
  isProtected(kind: CombatId, now: number) {
    return this.shields.protects(kind, now) || this.prisms.protects(kind, now);
  }
  isParalyzed(kind: CombatId, now: number) {
    return this.buffs.has(kind, 'paralyzed', now);
  }
  paralyze(target: CombatTarget, now: number, source?: CombatPoint) {
    const id = combatId(target);
    if (
      !target.kind ||
      target.intangible ||
      this.isProtected(id, now) ||
      (this.vitality && !this.vitality.alive(id))
    )
      return false;
    this.buffs.add(id, 'paralyzed', now);
    this.interruptions.interrupt(this, id, now);
    this.hits.takeImpulse(id);
    // This control effect explicitly includes its launch, even when HP immunity rejects damage.
    // Consume the ordinary strike impulse once so the next frame cannot apply it a second time.
    if (source) {
      const dx = target.x - source.x,
        dy = target.y - source.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      target.vx = (Math.abs(dx) < 1 ? 0.65 : dx / distance) * target.size * 21;
      target.vy = Math.min(
        -target.size * 8,
        (dy / distance) * target.size * 8 - target.size * 12,
      );
    } else {
      target.vx = 0;
      target.vy = Math.max(0, target.vy);
    }
    return true;
  }
  takeImpulse(kind: CombatId) {
    return this.hits.takeImpulse(kind);
  }
  ready(action: CombatAction, now: number, owner: CombatId = ownerOf[action]) {
    return (
      this.active &&
      !this.isParalyzed(owner, now) &&
      !this.isCasting(owner, now) &&
      now >= (this.cooldowns.get(`${owner}:${action}`) ?? 0)
    );
  }
  retireEntity(id: CombatId) {
    this.infernos.retire(id);
    this.meteors.retire(id);
    this.starNets.retire(id);
    this.pulses.retire(id);
    this.dashes.retire(id);
    this.buffs.forget(id);
    for (const key of this.cooldowns.keys())
      if (key.startsWith(`${id}:`)) this.cooldowns.delete(key);
    this.hits.forget(id);
    this.calculators.retire(id);
    for (let n = this.attacks.length - 1; n >= 0; n--)
      if (this.attacks[n]!.owner === id) this.attacks.splice(n, 1);
    for (let n = this.auras.length - 1; n >= 0; n--)
      if (this.auras[n]!.owner === id) this.auras.splice(n, 1);
  }
  /** An authored volley controls timing, but uses the same missile, hit and defense policy. */
  launchSeeker(
    from: Combatant,
    target: Combatant,
    now: number,
    launchAngle?: number,
  ) {
    if (
      !this.active ||
      this.isParalyzed(combatId(from), now) ||
      from.kind !== 'sprout' ||
      from.team === target.team
    )
      return false;
    this.attacks.push(createSeeker(from, target, now, launchAngle));
    if (this.attacks.length > combatLimits.attacks) this.attacks.shift();
    return true;
  }
  request(
    action: CombatAction,
    from: Combatant,
    target: Combatant,
    now: number,
    random = Math.random,
  ) {
    if (
      !this.active ||
      (from.kind === 'calculator' &&
        this.calculators.units.get(combatId(from))?.fault.active(now)) ||
      ownerOf[action] !== from.kind ||
      (action === 'shield' || action === 'prism' || action === 'replicas'
        ? from.team !== target.team
        : from.team === target.team) ||
      !this.ready(action, now, combatId(from))
    )
      return false;
    if (
      action === 'replicas' &&
      (from.decoyOf || this.replicas.active(combatId(from)))
    )
      return false;
    if (
      action === 'electric-burst' &&
      !this.calculators.burst(from, target, now)
    )
      return false;
    if (action === 'scan' && !this.calculators.scan(from, now)) return false;
    this.cooldowns.set(
      `${combatId(from)}:${action}`,
      now + combatCooldowns[action],
    );
    if (action === 'electric-burst' || action === 'scan') return true;
    if (action === 'inferno') return this.infernos.start(from, target, now);
    if (action === 'meteorstorm') return this.meteors.start(from, now);
    if (action === 'starnet') return this.starNets.start(from, now);
    if (action === 'pulse') return this.pulses.start(from, now);
    if (action === 'prism') return this.prisms.grant(from, now);
    if (action === 'replicas') return this.replicas.start(from, now);
    if (action === 'seeker') return this.launchSeeker(from, target, now);
    if (action === 'shield') {
      this.shields.grant(from, target, now);
      this.hits.forget(combatId(target));
      return true;
    }
    if (action === 'dash' || action === 'crossfire') {
      this.dashes.start(from, target, now, action === 'crossfire');
      this.attacks.splice(
        0,
        this.attacks.length,
        ...this.attacks.filter((shot) => shot.owner !== combatId(from)),
      );
      return true;
    }
    if (action === 'starstorm' || action === 'nova') {
      const aura = {
        x: from.x,
        y: from.y,
        owner: combatId(from),
        target: combatId(target),
        team: from.team,
        size: from.size,
        start: now,
        end:
          now +
          (action === 'starstorm'
            ? 6500
            : novaTiming.charge + novaTiming.spin + novaTiming.wave),
      };
      if (action === 'starstorm')
        this.auras.push({ ...aura, kind: 'starstorm', nextVolley: now + 320 });
      else {
        this.auras.push({
          ...aura,
          kind: 'nova',
          angle: 0,
          previousAngle: 0,
          detonated: false,
          hit: new Map(),
        });
        this.attacks.splice(
          0,
          this.attacks.length,
          ...this.attacks.filter((shot) => shot.owner !== combatId(from)),
        );
      }
      return true;
    }
    const angle = Math.atan2(target.y - from.y, target.x - from.x);
    const base: BaseAttack = {
      x: from.x,
      y: from.y,
      owner: combatId(from),
      target: combatId(target),
      team: from.team,
      start: now,
      angle,
      size: from.size,
      hit: new Map(),
    };
    if (action === 'laser' || action === 'flame') {
      this.attacks.push({
        ...base,
        kind: action,
        duration:
          action === 'laser'
            ? laserTiming.charge + laserTiming.sustain + laserTiming.fade
            : 1000,
        range: action === 'laser' ? Infinity : from.size * 6.2,
      });
    } else {
      const volleys = action === 'water' ? 4 : 1;
      const drops = action === 'water' ? 5 : 1;
      for (let volley = 0; volley < volleys; volley++)
        for (let n = 0; n < drops; n++) {
          const a =
            angle +
            (action === 'water'
              ? (n - (drops - 1) / 2) * 0.12 + (random() - 0.5) * 0.035
              : 0);
          const speed = from.size * (action === 'water' ? 17 : 7);
          this.attacks.push({
            ...base,
            hit: new Map(),
            size:
              action === 'water'
                ? from.size * (n % 2 ? 0.95 : 1.12)
                : from.size,
            kind: action,
            start: now + volley * 110,
            angle: a,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            previous: { x: from.x, y: from.y },
            trail: [],
            travelled: 0,
            launched: false,
            range: from.size * 11,
            end: now + (action === 'water' ? 1100 : 2100) + volley * 110,
          });
        }
    }
    if (this.attacks.length > combatLimits.attacks)
      this.attacks.splice(0, this.attacks.length - combatLimits.attacks);
    return true;
  }
  feedback(kind: CombatId, now: number) {
    return this.isParalyzed(kind, now)
      ? ('hurt' as const)
      : this.calculators.units.get(kind)?.fault.active(now)
        ? ('crying' as const)
        : now < (this.hits.hurt.get(kind) ?? 0)
          ? ('hurt' as const)
          : this.meteors.has(kind, now)
            ? ('happy' as const)
            : this.shields.casting(kind, now) || this.infernos.has(kind, now)
              ? ('determined' as const)
              : ('excited' as const);
  }
  flashUntil(kind: CombatId) {
    return this.hits.flash.get(kind) ?? 0;
  }
  /** Physical-world adapters can submit measured impacts through the same defense policy. */
  receiveImpact(
    target: CombatTarget,
    packet: DamagePacket & {
      source?: CombatPoint;
      force?: number;
    },
    now: number,
  ) {
    return this.strike(
      target,
      now,
      packet.source,
      packet.force ?? 0,
      packet.kind,
      packet.seconds ?? 1,
      packet.amount,
    );
  }
  stop() {
    this.interruptions.clear();
    this.infernos.clear();
    this.meteors.clear();
    this.starNets.clear();
    this.pulses.clear();
    this.active = false;
    this.attacks.length = this.blasts.length = 0;
    this.auras.length = 0;
    this.waves.length = 0;
    this.hits.clear();
    this.cooldowns.clear();
    this.dashes.clear();
    this.shields.clear();
    this.prisms.clear();
    this.calculators.clear();
    this.replicas.clear();
    this.actors = [];
    this.targets = [];
    if (!this.vitality) this.buffs.clear();
  }
  /** Stop decisions and ordinary hits immediately, retaining only a finite visual tail. */
  beginAftermath(now: number) {
    this.active = false;
    this.infernos.cease(now);
    this.meteors.cease(now);
    this.starNets.cease(now);
    this.pulses.cease(now);
    this.dashes.cease(now);
    this.shields.limitEnd(now + aftermathTiming.fade);
    this.prisms.limitEnd(now + aftermathTiming.fade);
    for (const unit of this.calculators.units.values()) {
      unit.weaponUntil = 0;
      unit.scan = undefined;
      if (unit.visualKey) clearCalculatorWeapon(unit.visualKey);
    }
  }
  stepAftermath(
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random: () => number,
  ) {
    this.interruptions.step(now);
    this.infernos.step(
      now,
      actors,
      [],
      undefined,
      () => true,
      () => {},
    );
    this.meteors.pruneVisual(now);
    this.starNets.pruneVisual(now);
    this.pulses.pruneVisual(now);
    this.stepShields(actors, now);
    this.tickBuffs(now);
    this.prisms.step(actors, now);
    this.stepWaves(now, actors, particles, random, true);
  }
  prepare(actors: readonly Combatant[], now: number) {
    this.stepShields(actors, now);
    this.tickBuffs(now);
  }
  private stepShields(actors: readonly Combatant[], now: number) {
    this.shields.step(
      actors,
      now,
      (id, amount) => this.vitality?.heal(id, amount),
      (id, time) => this.buffs.add(id, 'verdant', time),
    );
  }
  private tickBuffs(now: number) {
    if (this.vitality) this.vitality.step(now);
    else this.buffs.step(now);
  }
  private strike(
    target: CombatTarget,
    now: number,
    source?: CombatPoint,
    force = 0,
    kind: DamageKind = 'laser',
    seconds = 1,
    amount?: number,
  ) {
    if (
      (!this.active && kind !== 'death-wave') ||
      target.intangible ||
      (this.vitality && !this.vitality.alive(combatId(target))) ||
      this.prisms.absorb(target, now) ||
      this.shields.absorb(target, now, source)
    )
      return false;
    const result = this.vitality?.settle(
      combatId(target),
      { kind, seconds, amount },
      now,
    );
    if (result && !result.accepted) return false;
    if (kind === 'flame' || kind === 'inferno')
      this.buffs.tryBurn(combatId(target), now, seconds, this.hitRandom);
    if (target.kind === 'calculator')
      this.calculators.unit(target).fault.hit(now, this.hitRandom);
    this.hits.hit(target, now, source, force);
    return true;
  }
  private burst(
    kind: CombatBlast['kind'],
    point: CombatPoint,
    radius: number,
    now: number,
    particles: CompanionParticle[],
    random: () => number,
  ) {
    this.blasts.push({ ...point, kind, radius, start: now });
    const count = kind === 'seeker' ? 28 : kind === 'dash' ? 15 : 7;
    emitCompanionBurst(
      particles,
      point.x,
      point.y,
      kind === 'water' || kind === 'seeker'
        ? '#8cffe1'
        : kind === 'laser' || kind === 'dash'
          ? '#d6c9ff'
          : '#ffcf8b',
      count,
      kind === 'seeker' ? 2.4 : kind === 'dash' ? 1.8 : 0.65,
      random,
    );
    if (this.blasts.length > combatLimits.blasts) this.blasts.shift();
  }
  releaseWave(
    owner: Combatant,
    now: number,
    actors: readonly Combatant[],
    viewport?: {
      width: number;
      height: number;
    },
    kind: CombatWave['kind'] = 'nova',
  ) {
    const width =
      viewport?.width ?? Math.max(1, ...actors.map((a) => a.x + a.size));
    const height =
      viewport?.height ?? Math.max(1, ...actors.map((a) => a.y + a.size));
    this.waves.push({
      kind,
      x: owner.x,
      y: owner.y,
      owner: combatId(owner),
      team: owner.team,
      start: now,
      duration:
        kind === 'calculator-death'
          ? aftermathTiming.deathWave
          : novaTiming.wave,
      radius:
        Math.hypot(
          Math.max(owner.x, width - owner.x),
          Math.max(owner.y, height - owner.y),
        ) + 40,
      previousRadius: 0,
      hit: new Set(),
    });
  }
  detonateCalculator(
    owner: Combatant,
    now: number,
    actors: readonly Combatant[],
    viewport: {
      width: number;
      height: number;
    },
    particles: CompanionParticle[],
    random: () => number,
  ) {
    if (owner.kind !== 'calculator' || owner.decoyOf) return;
    this.releaseWave(owner, now, actors, viewport, 'calculator-death');
    emitCompanionBurst(particles, owner.x, owner.y, '#8fd7ff', 48, 2.8, random);
  }
  private stepWaves(
    now: number,
    actors: readonly CombatTarget[],
    particles: CompanionParticle[],
    random: () => number,
    aftermath = false,
  ) {
    this.waves.splice(
      0,
      this.waves.length,
      ...this.waves.filter((wave) => now - wave.start < wave.duration),
    );
    for (const wave of this.waves) {
      if (aftermath && wave.kind !== 'calculator-death') continue;
      const caster = actors.find((a) => combatId(a) === wave.owner);
      if (caster) wave.team = caster.team;
      const p = clamp((now - wave.start) / wave.duration, 0, 1),
        radius = wave.radius * (1 - (1 - p) ** 3);
      for (const target of actors) {
        if (!canHit(wave.team, target) || wave.hit.has(combatId(target)))
          continue;
        const distance = Math.hypot(target.x - wave.x, target.y - wave.y);
        if (
          distance <= radius + target.size * 0.5 &&
          distance >= wave.previousRadius - target.size * 0.5
        ) {
          wave.hit.add(combatId(target));
          if (
            !this.strike(
              target,
              now,
              wave,
              target.size *
                (wave.kind === 'calculator-death'
                  ? combatKnockback.deathWave
                  : combatKnockback.wave),
              wave.kind === 'calculator-death' ? 'death-wave' : 'wave',
            )
          )
            continue;
          this.burst('laser', target, target.size, now, particles, random);
        }
      }
      wave.previousRadius = radius;
    }
  }
  private spinNova(
    aura: NovaAura,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random: () => number,
    viewport?: {
      width: number;
      height: number;
    },
  ) {
    const age = now - aura.start;
    const progress = clamp((age - novaTiming.charge) / novaTiming.spin, 0, 1);
    aura.previousAngle = aura.angle;
    aura.angle = Math.PI * 2 * (progress * 0.5 + progress ** 3 * 4);
    if (progress >= 1 && !aura.detonated) {
      aura.detonated = true;
      const owner = actors.find((a) => combatId(a) === aura.owner)!;
      this.releaseWave(owner, now, actors, viewport);
      emitCompanionBurst(particles, aura.x, aura.y, '#d7ceff', 42, 2.5, random);
    }
    if (age < novaTiming.charge || aura.detonated) return;
    aura.segments = Array.from({ length: novaTiming.rays }, (_, n) =>
      this.traceLaser(
        aura,
        aura.angle + (n * Math.PI * 2) / novaTiming.rays,
        aura.owner,
        aura.team,
        aura.size,
        aura.hit,
        now,
        this.targets,
        particles,
        random,
        viewport,
      ),
    );
  }
  private traceLaser(
    from: CombatPoint,
    angle: number,
    owner: CombatId,
    team: number,
    size: number,
    hits: Map<CombatId, number>,
    now: number,
    actors: readonly CombatTarget[],
    particles: CompanionParticle[],
    random: () => number,
    viewport?: {
      width: number;
      height: number;
    },
  ) {
    const width =
        viewport?.width ?? Math.max(1, ...actors.map((a) => a.x + a.size)),
      height =
        viewport?.height ?? Math.max(1, ...actors.map((a) => a.y + a.size));
    const segments = this.prisms.trace(
      from,
      angle,
      owner,
      team,
      now,
      width,
      height,
    );
    for (let index = 0; index < segments.length; index++) {
      const leg = segments[index]!;
      let blocker: CombatTarget | undefined;
      for (const object of actors) {
        if (
          object.kind ||
          !object.neutral ||
          !canHit(leg.team, object) ||
          (this.vitality && !this.vitality.alive(combatId(object)))
        )
          continue;
        const dx = object.x - leg.x,
          dy = object.y - leg.y;
        const along = dx * Math.cos(leg.angle) + dy * Math.sin(leg.angle);
        const across = Math.abs(
          dx * Math.sin(leg.angle) - dy * Math.cos(leg.angle),
        );
        if (
          along >= 0 &&
          along < leg.length &&
          across < object.size * 0.4 + 9
        ) {
          leg.length = along;
          blocker = object;
        }
      }
      if (blocker) segments.splice(index + 1);
      for (const target of actors) {
        if (
          !canHit(leg.team, target) ||
          combatId(target) === leg.owner ||
          now < (hits.get(combatId(target)) ?? 0)
        )
          continue;
        const dx = target.x - leg.x,
          dy = target.y - leg.y,
          along = dx * Math.cos(leg.angle) + dy * Math.sin(leg.angle),
          across = Math.abs(
            dx * Math.sin(leg.angle) - dy * Math.cos(leg.angle),
          );
        if (along < 0 || along > leg.length || across > target.size * 0.4 + 9)
          continue;
        hits.set(combatId(target), now + 320);
        if (this.strike(target, now, leg))
          this.burst('laser', target, size * 0.65, now, particles, random);
      }
    }
    return segments;
  }
  step(
    dt: number,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random = Math.random,
    viewport?: {
      width: number;
      height: number;
      project?: (point: CombatPoint, size: number) => CombatPoint;
      held?: string;
      onBoundaryImpact?: (actor: Combatant, normalSpeed: number) => void;
      objects?: readonly CombatObject[];
    },
  ) {
    dt = clamp(dt, 0, 0.04);
    this.interruptions.step(now);
    this.blasts.splice(
      0,
      this.blasts.length,
      ...this.blasts.filter(
        (b) => now - b.start < combatImpactDuration(b.kind),
      ),
    );
    if (!this.active) return;
    this.actors = actors;
    this.targets = viewport?.objects?.length
      ? [...actors, ...viewport.objects]
      : actors;
    this.hitRandom = random;
    this.stepShields(actors, now);
    this.tickBuffs(now);
    this.prisms.step(actors, now);
    this.calculators.step(
      dt,
      now,
      actors,
      (target, source, force, kind) =>
        this.strike(target, now, source, force, kind),
      this.prisms,
      viewport,
      random,
      viewport?.objects,
    );
    this.dashes.step(
      now,
      actors,
      viewport ?? {
        width: Math.max(1, ...actors.map((a) => a.x + a.size)),
        height: Math.max(1, ...actors.map((a) => a.y + a.size)),
      },
      {
        teleport: (from, to, size) => emitCometBlink(particles, from, to, size),
        impact: (owner, target, direction, final) => {
          const source = {
            x: target.x - direction.x * owner.size,
            y: target.y - direction.y * owner.size,
          };
          if (
            this.strike(
              target,
              now,
              source,
              owner.size *
                (final ? combatKnockback.finish : combatKnockback.strike),
              final ? 'dash-finish' : 'dash',
            )
          )
            this.burst(
              'dash',
              target,
              owner.size * (final ? 2.6 : 1.65),
              now,
              particles,
              random,
            );
        },
        finish: (owner) => {
          this.releaseWave(owner, now, actors, viewport);
          this.burst('dash', owner, owner.size * 3, now, particles, random);
        },
      },
    );
    this.infernos.step(
      now,
      actors,
      this.targets,
      viewport?.held,
      (id) => !this.vitality || this.vitality.alive(id),
      (target, state, seconds) =>
        this.strike(target, now, state, 0, 'inferno', seconds),
    );
    this.pulses.step(
      now,
      actors,
      this.targets,
      viewport ?? {
        width: Math.max(1, ...actors.map((a) => a.x + a.size)),
        height: Math.max(1, ...actors.map((a) => a.y + a.size)),
      },
      (id) => !this.vitality || this.vitality.alive(id),
      (target, wave) => {
        this.strike(
          target,
          now,
          wave,
          target.size * (wave.final ? 12 : 2.5 + wave.index * 0.8),
          wave.final ? 'pulse-final' : 'pulse',
          1,
          wave.final
            ? skillDamage['pulse-final']
            : skillDamage.pulse * (1 + wave.index * 0.18),
        );
        // Final-wave paralysis is an explicit control effect: shields block it; HP immunity does not.
        if (wave.final) this.paralyze(target, now, wave);
      },
    );
    this.starNets.step(
      now,
      actors,
      this.targets,
      {
        width:
          viewport?.width ?? Math.max(1, ...actors.map((a) => a.x + a.size)),
        height:
          viewport?.height ?? Math.max(1, ...actors.map((a) => a.y + a.size)),
        held: viewport?.held,
        project: viewport?.project ?? ((p) => p),
      },
      (id) => !this.vitality || this.vitality.alive(id),
      random,
      particles,
      (target, source, explosion, seconds, strength) => {
        this.strike(
          target,
          now,
          source,
          explosion ? target.size * 2.6 * strength : 0,
          explosion ? 'net-burst' : 'net-laser',
          explosion ? strength : seconds,
        );
      },
    );
    this.meteors.step(
      dt,
      now,
      actors,
      this.targets,
      viewport ?? {
        width: Math.max(1, ...actors.map((a) => a.x + a.size)),
        height: Math.max(1, ...actors.map((a) => a.y + a.size)),
      },
      (id) => !this.vitality || this.vitality.alive(id),
      random,
      (target, meteor, impact) => {
        const speed = Math.hypot(meteor.vx, meteor.vy),
          source = {
            x: target.x - (meteor.vx / speed) * target.size,
            y: target.y - (meteor.vy / speed) * target.size,
          };
        if (
          this.strike(
            target,
            now,
            source,
            target.size * meteorAttributes.knockback,
            'meteor',
          ) &&
          impact
        )
          this.burst(
            'seeker',
            target,
            target.size * 1.25,
            now,
            particles,
            random,
          );
      },
    );
    this.auras.splice(
      0,
      this.auras.length,
      ...this.auras.filter((aura) => now < aura.end),
    );
    for (const aura of this.auras) {
      const owner = actors.find((a) => combatId(a) === aura.owner);
      const target = actors.find(
        (a) => combatId(a) === aura.target && a.team !== aura.team,
      );
      if (!owner || !target) continue;
      aura.team = owner.team;
      aura.x = owner.x;
      aura.y = owner.y;
      aura.size = owner.size;
      if (aura.kind === 'nova') {
        this.spinNova(aura, now, actors, particles, random, viewport);
        continue;
      }
      if (now < aura.nextVolley) continue;
      // Fixed density, bounded lifetime, and no timer backlog after a slow frame.
      aura.nextVolley = now + 150;
      const count = 5;
      const aim = Math.atan2(target.y - owner.y, target.x - owner.x);
      for (let n = 0; n < count; n++) {
        const angle =
          aim + (n - (count - 1) / 2) * 0.38 + Math.sin(now * 0.009) * 0.18;
        this.attacks.push({
          kind: 'seeker',
          owner: combatId(owner),
          target: combatId(target),
          team: owner.team,
          x: owner.x,
          y: owner.y,
          previous: { x: owner.x, y: owner.y },
          angle,
          vx: Math.cos(angle) * owner.size * 18,
          vy: Math.sin(angle) * owner.size * 18,
          size: owner.size,
          start: now,
          end: now + 1150 + random() * 450,
          hit: new Map(),
          trail: [],
          launched: false,
          storm: true,
          range: Infinity,
          travelled: 0,
        });
      }
    }
    this.stepWaves(now, this.targets, particles, random);
    const living: CombatAttack[] = [];
    for (const shot of this.attacks) {
      if (now < shot.start) {
        living.push(shot);
        continue;
      }
      const owner = actors.find((a) => combatId(a) === shot.owner);
      if (!owner) continue;
      shot.team = owner.team;
      const age = now - shot.start;
      const enemies = this.targets.filter(
        (a) => a.neutral || a.team !== shot.team,
      );
      if (shot.kind === 'laser' || shot.kind === 'flame') {
        if (age >= shot.duration) continue;
        shot.x = owner.x;
        shot.y = owner.y;
        const locked = enemies.find((a) => combatId(a) === shot.target);
        if (locked)
          shot.angle = Math.atan2(locked.y - shot.y, locked.x - shot.x);
        if (shot.kind === 'laser') {
          if (
            age >= laserTiming.charge &&
            age < laserTiming.charge + laserTiming.sustain
          )
            shot.segments = this.traceLaser(
              shot,
              shot.angle,
              shot.owner,
              shot.team,
              shot.size,
              shot.hit,
              now,
              this.targets,
              particles,
              random,
              viewport,
            );
        } else if (age >= 80 && age < 820) {
          for (const target of enemies) {
            if (!canHit(shot.team, target)) continue;
            if (!touchesFlame(shot, target)) continue;
            if (
              !this.strike(
                target,
                now,
                shot,
                target.size * combatKnockback.flame * dt,
                'flame',
                dt,
              )
            )
              continue;
            if (now < (shot.hit.get(combatId(target)) ?? 0)) continue;
            shot.hit.set(combatId(target), now + 320);
            this.burst(
              'flame',
              target,
              target.size * 0.8,
              now,
              particles,
              random,
            );
          }
        }
        living.push(shot);
        continue;
      }
      if (!shot.launched) {
        shot.launched = true;
        shot.x = owner.x;
        shot.y = owner.y;
      }
      shot.previous = { x: shot.x, y: shot.y };
      if (shot.kind === 'seeker') {
        const target = enemies.find((a) => combatId(a) === shot.target);
        if (!target) continue;
        // Guaranteed terminal guidance, even when the target dashes or teleports.
        const remaining = Math.max(dt, (shot.end - now) / 1000);
        const blend = clamp(dt / remaining, 0, 1);
        const lead = Math.min(0.12, remaining * 0.12);
        if ((shot.storm && age < 170) || now < (shot.outboundUntil ?? 0)) {
          shot.x += shot.vx * dt;
          shot.y += shot.vy * dt;
        } else {
          shot.x += (target.x + target.vx * lead - shot.x) * blend;
          shot.y += (target.y + target.vy * lead - shot.y) * blend;
        }
        if (
          now >= shot.end ||
          Math.hypot(shot.x - target.x, shot.y - target.y) < target.size * 0.38
        ) {
          const hit = this.strike(
            target,
            now,
            shot.previous,
            shot.storm ? 0 : target.size * combatKnockback.seeker,
            shot.storm ? 'starstorm' : 'seeker',
          );
          if (hit && (!shot.storm || now >= this.nextStormBloom)) {
            this.burst(
              'seeker',
              target,
              target.size * (shot.storm ? 2.8 : 3),
              now,
              particles,
              random,
            );
            if (shot.storm) this.nextStormBloom = now + 220;
          }
          continue;
        }
      } else {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.travelled += Math.hypot(shot.vx, shot.vy) * dt;
        if (now > shot.end || shot.travelled > shot.range) continue;
        const target = enemies.find(
          (a) =>
            canHit(shot.team, a) &&
            segmentDistance(a, shot.previous, shot) < a.size * 0.4 + 5,
        );
        if (target) {
          const radius = shot.size * 0.9;
          for (const enemy of enemies)
            if (
              Math.hypot(enemy.x - target.x, enemy.y - target.y) <
              radius + enemy.size * 0.4
            )
              this.strike(enemy, now, shot.previous, 0, 'water');
          this.burst('water', target, radius, now, particles, random);
          continue;
        }
      }
      shot.angle = Math.atan2(
        shot.y - shot.previous.y,
        shot.x - shot.previous.x,
      );
      shot.trail.push({ x: shot.x, y: shot.y });
      if (shot.trail.length > (shot.storm ? 10 : combatLimits.trailPoints))
        shot.trail.shift();
      living.push(shot);
    }
    this.attacks.splice(0, this.attacks.length, ...living);
    if (this.attacks.length > combatLimits.attacks)
      this.attacks.splice(0, this.attacks.length - combatLimits.attacks);
  }
}
