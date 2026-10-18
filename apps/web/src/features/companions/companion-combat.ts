import {
  emitCompanionBurst,
  type CompanionParticle,
} from './companion-effects';
import { emitCometBlink } from './comet-effects';
import { CometDashes } from './combat/dashes';
import { VerdantShields } from './combat/shields';
import { createSeeker } from './combat/missiles';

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
  type CombatKind,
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
  readonly attacks: CombatAttack[] = [];
  readonly blasts: CombatBlast[] = [];
  readonly auras: CombatAura[] = [];
  readonly waves: CombatWave[] = [];
  readonly dashes = new CometDashes();
  readonly shields = new VerdantShields();
  private impulses = new Map<CombatKind, CombatPoint>();
  private cooldowns = new Map<CombatAction, number>();
  private hurt = new Map<CombatKind, number>();
  private flash = new Map<CombatKind, number>();
  private active = true;
  private nextStormBloom = 0;
  isCasting(kind: CombatKind, now: number) {
    return (
      this.auras.some((aura) => aura.owner === kind && now < aura.end) ||
      this.dashes.has(kind) ||
      !!this.shields.casting(kind, now)
    );
  }
  isProtected(kind: CombatKind, now: number) {
    return this.shields.protects(kind, now);
  }
  takeImpulse(kind: CombatKind) {
    const impulse = this.impulses.get(kind);
    this.impulses.delete(kind);
    return impulse;
  }
  ready(action: CombatAction, now: number) {
    return (
      this.active &&
      !this.isCasting(ownerOf[action], now) &&
      now >= (this.cooldowns.get(action) ?? 0)
    );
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
      ownerOf[action] !== from.kind ||
      (action === 'shield'
        ? from.team !== target.team
        : from.team === target.team) ||
      !this.ready(action, now)
    )
      return false;
    this.cooldowns.set(action, now + combatCooldowns[action]);
    if (action === 'seeker') return this.launchSeeker(from, target, now);
    if (action === 'shield') {
      this.shields.grant(from, target, now);
      this.hurt.delete(target.kind);
      this.flash.delete(target.kind);
      this.impulses.delete(target.kind);
      return true;
    }
    if (action === 'dash' || action === 'crossfire') {
      this.dashes.start(from, target, now, action === 'crossfire');
      this.attacks.splice(
        0,
        this.attacks.length,
        ...this.attacks.filter((shot) => shot.owner !== from.kind),
      );
      return true;
    }
    if (action === 'starstorm' || action === 'nova') {
      const aura = {
        x: from.x,
        y: from.y,
        owner: from.kind,
        target: target.kind,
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
          ...this.attacks.filter((shot) => shot.owner !== from.kind),
        );
      }
      return true;
    }
    const angle = Math.atan2(target.y - from.y, target.x - from.x);
    const base: BaseAttack = {
      x: from.x,
      y: from.y,
      owner: from.kind,
      target: target.kind,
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
  feedback(kind: CombatKind, now: number) {
    return now < (this.hurt.get(kind) ?? 0)
      ? ('hurt' as const)
      : this.shields.casting(kind, now)
        ? ('determined' as const)
        : ('excited' as const);
  }
  flashUntil(kind: CombatKind) {
    return this.flash.get(kind) ?? 0;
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
  }
  private strike(
    target: Combatant,
    now: number,
    source?: CombatPoint,
    force = 0,
  ) {
    if (this.shields.absorb(target, now, source)) return false;
    this.hurt.set(target.kind, now + 420);
    this.flash.set(target.kind, now + 150);
    if (force && source) {
      const dx = target.x - source.x,
        dy = target.y - source.y,
        distance = Math.hypot(dx, dy) || 1;
      const impulse = this.impulses.get(target.kind) ?? { x: 0, y: 0 };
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
      this.impulses.set(target.kind, impulse);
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
      owner: owner.kind,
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
      const owner = actors.find((a) => a.kind === aura.owner)!;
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
    const spacing = (Math.PI * 2) / novaTiming.rays;
    for (const target of actors) {
      if (target.team === aura.team || now < (aura.hit.get(target.kind) ?? 0))
        continue;
      const dx = target.x - aura.x,
        dy = target.y - aura.y;
      const tolerance = Math.atan2(target.size * 0.42 + 4, Math.hypot(dx, dy));
      const relative =
        (((Math.atan2(dy, dx) - aura.previousAngle) % spacing) + spacing) %
        spacing;
      if (
        relative <= aura.angle - aura.previousAngle + tolerance ||
        relative >= spacing - tolerance
      ) {
        aura.hit.set(target.kind, now + 300);
        if (!this.strike(target, now, aura)) continue;
        this.burst(
          'laser',
          target,
          target.size * 0.65,
          now,
          particles,
          random,
          reduced,
        );
      }
    }
  }
  step(
    dt: number,
    now: number,
    actors: readonly Combatant[],
    particles: CompanionParticle[],
    random = Math.random,
    reduced = false,
    viewport?: { width: number; height: number },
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
    this.shields.step(actors, now);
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
      const owner = actors.find((a) => a.kind === aura.owner);
      const target = actors.find(
        (a) => a.kind === aura.target && a.team !== aura.team,
      );
      if (!owner || !target) continue;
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
          owner: owner.kind,
          target: target.kind,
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
      const p = clamp((now - wave.start) / wave.duration, 0, 1),
        radius = wave.radius * (1 - (1 - p) ** 3);
      for (const target of actors) {
        if (target.team === wave.team || wave.hit.has(target.kind)) continue;
        const distance = Math.hypot(target.x - wave.x, target.y - wave.y);
        if (
          distance <= radius + target.size * 0.5 &&
          distance >= wave.previousRadius - target.size * 0.5
        ) {
          wave.hit.add(target.kind);
          if (
            !this.strike(target, now, wave, target.size * combatKnockback.wave)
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
      const owner = actors.find((a) => a.kind === shot.owner);
      if (!owner) continue;
      const age = now - shot.start;
      const enemies = actors.filter((a) => a.team !== shot.team);
      if (shot.kind === 'laser' || shot.kind === 'flame') {
        if (age >= shot.duration) continue;
        shot.x = owner.x;
        shot.y = owner.y;
        const locked = enemies.find((a) => a.kind === shot.target);
        if (locked)
          shot.angle = Math.atan2(locked.y - shot.y, locked.x - shot.x);
        if (
          age >= (shot.kind === 'laser' ? laserTiming.charge : 80) &&
          age <
            (shot.kind === 'laser'
              ? laserTiming.charge + laserTiming.sustain
              : 820)
        )
          for (const target of enemies) {
            if (now < (shot.hit.get(target.kind) ?? 0)) continue;
            const dx = target.x - shot.x,
              dy = target.y - shot.y;
            const along = dx * Math.cos(shot.angle) + dy * Math.sin(shot.angle);
            const across = Math.abs(
              dx * Math.sin(shot.angle) - dy * Math.cos(shot.angle),
            );
            const radius = target.size * 0.4;
            const reached =
              shot.kind === 'laser'
                ? along >= 0 && across < radius + 9
                : along >= -radius &&
                  Math.hypot(dx, dy) < shot.range + radius &&
                  across < Math.max(0, along) * 0.84 + radius;
            if (reached) {
              shot.hit.set(target.kind, now + 320);
              if (!this.strike(target, now, shot)) continue;
              this.burst(
                shot.kind,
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
        const target = enemies.find((a) => a.kind === shot.target);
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
          (a) => segmentDistance(a, shot.previous, shot) < a.size * 0.4 + 5,
        );
        if (target) {
          const radius = shot.size * 0.9;
          for (const enemy of enemies)
            if (
              Math.hypot(enemy.x - target.x, enemy.y - target.y) <
              radius + enemy.size * 0.4
            )
              this.strike(enemy, now, shot.previous);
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
