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
  constructor(private readonly vitality?: CombatVitality) {}
  actors: readonly Combatant[] = [];
  readonly attacks: CombatAttack[] = [];
  readonly blasts: CombatBlast[] = [];
  readonly auras: CombatAura[] = [];
  readonly waves: CombatWave[] = [];
  readonly dashes = new CometDashes();
  readonly shields = new VerdantShields();
  readonly prisms = new PrismShields();
  readonly calculators = new CalculatorWeapons();
  readonly replicas = new CalculatorReplicas();
  private impulses = new Map<CombatId, CombatPoint>();
  private cooldowns = new Map<string, number>();
  private hurt = new Map<CombatId, number>();
  private flash = new Map<CombatId, number>();
  private active = true;
  private nextStormBloom = 0;
  private hitRandom: () => number = Math.random;
  isCasting(kind: CombatId, now: number) {
    return (
      this.auras.some((aura) => aura.owner === kind && now < aura.end) ||
      this.dashes.has(kind) ||
      !!this.shields.casting(kind, now)
    );
  }
  isProtected(kind: CombatId, now: number) {
    return this.shields.protects(kind, now) || this.prisms.protects(kind, now);
  }
  takeImpulse(kind: CombatId) {
    const impulse = this.impulses.get(kind);
    this.impulses.delete(kind);
    return impulse;
  }
  ready(action: CombatAction, now: number, owner: CombatId = ownerOf[action]) {
    return (
      this.active &&
      !this.isCasting(owner, now) &&
      now >= (this.cooldowns.get(`${owner}:${action}`) ?? 0)
    );
  }
  retireEntity(id: CombatId) {
    for (const key of this.cooldowns.keys())
      if (key.startsWith(`${id}:`)) this.cooldowns.delete(key);
    this.hurt.delete(id);
    this.flash.delete(id);
    this.impulses.delete(id);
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
    if (!this.active || from.kind !== 'sprout' || from.team === target.team)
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
    reduced = false,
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
    if (action === 'prism') return this.prisms.grant(from, now);
    if (action === 'replicas') return this.replicas.start(from, now);
    if (action === 'seeker') return this.launchSeeker(from, target, now);
    if (action === 'shield') {
      this.shields.grant(from, target, now);
      this.hurt.delete(combatId(target));
      this.flash.delete(combatId(target));
      this.impulses.delete(combatId(target));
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
        range: action === 'laser' ? Infinity : from.size * 5.4,
      });
    } else {
      const volleys = action === 'water' ? 4 : 1;
      const drops = action === 'water' ? (reduced ? 3 : 5) : 1;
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
    return this.calculators.units.get(kind)?.fault.active(now)
      ? ('crying' as const)
      : now < (this.hurt.get(kind) ?? 0)
        ? ('hurt' as const)
        : this.shields.casting(kind, now)
          ? ('determined' as const)
          : ('excited' as const);
  }
  flashUntil(kind: CombatId) {
    return this.flash.get(kind) ?? 0;
  }
  /** Physical-world adapters can submit measured impacts through the same defense policy. */
  receiveImpact(
    target: Combatant,
    packet: DamagePacket & { source?: CombatPoint; force?: number },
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
    this.active = false;
    this.attacks.length = this.blasts.length = 0;
    this.auras.length = 0;
    this.waves.length = 0;
    this.hurt.clear();
    this.flash.clear();
    this.cooldowns.clear();
    this.dashes.clear();
    this.shields.clear();
    this.impulses.clear();
    this.prisms.clear();
    this.calculators.clear();
    this.replicas.clear();
    this.actors = [];
  }
  private strike(
    target: Combatant,
    now: number,
    source?: CombatPoint,
    force = 0,
    kind: DamageKind = 'laser',
    seconds = 1,
    amount?: number,
  ) {
    if (
      !this.active ||
      target.intangible ||
      (this.vitality && !this.vitality.alive(combatId(target))) ||
      this.prisms.absorb(target, now) ||
      this.shields.absorb(target, now, source)
    )
      return false;
    this.vitality?.apply(combatId(target), { kind, seconds, amount }, now);
    if (target.kind === 'calculator')
      this.calculators.unit(target).fault.hit(now, this.hitRandom);
    this.hurt.set(combatId(target), now + 420);
    this.flash.set(combatId(target), now + 150);
    if (force && source) {
      const dx = target.x - source.x,
        dy = target.y - source.y,
        distance = Math.hypot(dx, dy) || 1;
      const impulse = this.impulses.get(combatId(target)) ?? { x: 0, y: 0 };
      impulse.x += (dx / distance) * force;
      impulse.y += (dy / distance) * force;
      // Several simultaneous effects should not accumulate unbounded velocities.
      const scale = Math.min(
        1,
        (target.size * combatKnockback.limit) /
          (Math.hypot(impulse.x, impulse.y) || 1),
      );
      impulse.x *= scale;
      impulse.y *= scale;
      this.impulses.set(combatId(target), impulse);
    }
    return true;
  }
  private burst(
    kind: CombatBlast['kind'],
    point: CombatPoint,
    radius: number,
    now: number,
    particles: CompanionParticle[],
    random: () => number,
    reduced: boolean,
  ) {
    this.blasts.push({ ...point, kind, radius, start: now });
    const count = reduced
      ? 3
      : kind === 'seeker'
        ? 28
        : kind === 'dash'
          ? 15
          : 7;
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
  private releaseWave(
    owner: Combatant,
    now: number,
    actors: readonly Combatant[],
    viewport?: { width: number; height: number },
  ) {
    const width =
      viewport?.width ?? Math.max(1, ...actors.map((a) => a.x + a.size));
    const height =
      viewport?.height ?? Math.max(1, ...actors.map((a) => a.y + a.size));
    this.waves.push({
      x: owner.x,
      y: owner.y,
      owner: combatId(owner),
      team: owner.team,
      start: now,
      duration: novaTiming.wave,
      radius:
        Math.hypot(
          Math.max(owner.x, width - owner.x),
          Math.max(owner.y, height - owner.y),
        ) + 40,
      previousRadius: 0,
      hit: new Set(),
    });
  }
  private spinNova(
    aura: NovaAura,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random: () => number,
    reduced: boolean,
    viewport?: { width: number; height: number },
  ) {
    const age = now - aura.start;
    const progress = clamp((age - novaTiming.charge) / novaTiming.spin, 0, 1);
    aura.previousAngle = aura.angle;
    aura.angle = Math.PI * 2 * (progress * 0.5 + progress ** 3 * 4);
    if (progress >= 1 && !aura.detonated) {
      aura.detonated = true;
      const owner = actors.find((a) => combatId(a) === aura.owner)!;
      this.releaseWave(owner, now, actors, viewport);
      emitCompanionBurst(
        particles,
        aura.x,
        aura.y,
        '#d7ceff',
        reduced ? 8 : 42,
        2.5,
        random,
      );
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
        actors,
        particles,
        random,
        reduced,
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
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random: () => number,
    reduced: boolean,
    viewport?: { width: number; height: number },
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
    for (const leg of segments) {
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
          this.burst(
            'laser',
            target,
            size * 0.65,
            now,
            particles,
            random,
            reduced,
          );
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
    reduced = false,
    viewport?: {
      width: number;
      height: number;
      project?: (point: CombatPoint, size: number) => CombatPoint;
      held?: string;
    },
  ) {
    dt = clamp(dt, 0, 0.04);
    this.blasts.splice(
      0,
      this.blasts.length,
      ...this.blasts.filter(
        (b) => now - b.start < combatImpactDuration(b.kind),
      ),
    );
    if (!this.active) return;
    this.actors = actors;
    this.hitRandom = random;
    this.shields.step(actors, now);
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
    );
    this.dashes.step(
      now,
      actors,
      viewport ?? {
        width: Math.max(1, ...actors.map((a) => a.x + a.size)),
        height: Math.max(1, ...actors.map((a) => a.y + a.size)),
      },
      {
        teleport: (from, to, size) =>
          emitCometBlink(particles, from, to, size, reduced),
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
              reduced,
            );
        },
        finish: (owner) => {
          this.releaseWave(owner, now, actors, viewport);
          this.burst(
            'dash',
            owner,
            owner.size * 3,
            now,
            particles,
            random,
            reduced,
          );
        },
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
        this.spinNova(aura, now, actors, particles, random, reduced, viewport);
        continue;
      }
      if (now < aura.nextVolley) continue;
      // Fixed density, bounded lifetime, and no timer backlog after a slow frame.
      aura.nextVolley = now + (reduced ? 220 : 150);
      const count = reduced ? 3 : 5;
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
    this.waves.splice(
      0,
      this.waves.length,
      ...this.waves.filter((wave) => now - wave.start < wave.duration),
    );
    for (const wave of this.waves) {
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
              target.size * combatKnockback.wave,
              'wave',
            )
          )
            continue;
          this.burst(
            'laser',
            target,
            target.size,
            now,
            particles,
            random,
            reduced,
          );
        }
      }
      wave.previousRadius = radius;
    }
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
      const enemies = actors.filter((a) => a.neutral || a.team !== shot.team);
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
              actors,
              particles,
              random,
              reduced,
              viewport,
            );
        } else if (age >= 80 && age < 820) {
          for (const target of enemies) {
            if (!canHit(shot.team, target)) continue;
            const dx = target.x - shot.x,
              dy = target.y - shot.y,
              along = dx * Math.cos(shot.angle) + dy * Math.sin(shot.angle),
              across = Math.abs(
                dx * Math.sin(shot.angle) - dy * Math.cos(shot.angle),
              ),
              radius = target.size * 0.4;
            if (
              along < -radius ||
              Math.hypot(dx, dy) >= shot.range + radius ||
              across >= Math.max(0, along) * 0.84 + radius
            )
              continue;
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
              reduced,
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
              reduced,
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
          this.burst('water', target, radius, now, particles, random, reduced);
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
