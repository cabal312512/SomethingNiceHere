import {
  CompanionCombat,
  type CombatKind,
  type Combatant,
} from '../companion-combat';
import { paintCompanionCombat } from '../companion-combat-paint';
import { paintSproutControl, paintSproutOrbit } from '../companion-effects';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { PageActor } from './world';
import type { CompanionKind } from '@snh/contracts/companions';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const ease = (n: number) => {
  const p = clamp(n, 0, 1);
  return p * p * (3 - 2 * p);
};

/** An explicitly summoned, nonlethal battle. Any user interaction ends it. */
export class CompanionBattle implements AuthoredPageEvent {
  stage = 'arriving';
  readonly offscreen = new Set<CompanionKind>();
  readonly combat = new CompanionCombat();
  finished = false;
  cometDash = false;
  private peaceAt?: number;
  private nextDodge = 0;
  private lastEvade = 0;
  private dodge = { x: 0, y: 0 };
  private side = 1;
  private nextSeeker = 4800;
  private nextStorm = 9000;
  private nextNova = 18000;
  private ultimateQuietUntil = 0;
  private frame?: Frame;
  private orbit = { next: Infinity, until: 0 };
  get controllingSprout() {
    return this.peaceAt === undefined;
  }
  interact(time: number) {
    if (this.peaceAt !== undefined) return;
    this.peaceAt = time;
    this.stage = 'surprised';
    this.combat.stop();
    this.offscreen.clear();
  }
  private fly(
    f: Frame,
    a: PageActor,
    target: { x: number; y: number },
    speed: number,
    response: number,
  ) {
    const b = a.body,
      p = f.project(target, a.size);
    const dx = p.x - b.x,
      dy = p.y - b.y,
      distance = Math.hypot(dx, dy) || 1;
    const velocity = Math.min(speed, distance * 5),
      blend = 1 - Math.exp(-f.dt * response);
    b.vx += ((dx / distance) * velocity - b.vx) * blend;
    b.vy += ((dy / distance) * velocity - b.vy) * blend;
    const next = f.project(
      { x: b.x + b.vx * f.dt, y: b.y + b.vy * f.dt },
      a.size,
    );
    b.x = next.x;
    b.y = next.y;
    b.angle += (clamp(b.vx * 0.00035, -0.35, 0.35) - b.angle) * blend;
    b.sync();
  }
  step(f: Frame) {
    this.frame = f;
    const leaf = f.actors.find((a) => a.kind === 'sprout')!;
    const fire = f.actors.find((a) => a.kind === 'ember')!;
    const star = f.actors.find((a) => a.kind === 'comet')!;
    const w = f.width,
      h = f.height,
      size = leaf.size;
    this.offscreen.clear();
    if (this.peaceAt !== undefined) {
      this.stage = f.time - this.peaceAt < 900 ? 'surprised' : 'peaceful';
      for (const a of f.actors) {
        a.visible = true;
        a.expression = this.stage === 'surprised' ? 'surprised' : 'happy';
        a.hitUntil = 0;
        if (a.body === f.held) continue;
        a.body.vx *= Math.exp(-f.dt * 8);
        a.body.vy *= Math.exp(-f.dt * 8);
        Object.assign(
          a.body,
          f.project(
            { x: a.body.x + a.body.vx * f.dt, y: a.body.y + a.body.vy * f.dt },
            a.size,
          ),
        );
        a.body.angle *= Math.exp(-f.dt * 5);
        a.body.sync();
      }
      this.cometDash = false;
      this.finished = this.stage === 'peaceful';
      return;
    }
    if (f.time < 1800) {
      this.stage = 'arriving';
      for (const a of f.actors) {
        const delay = a === star ? 350 : 0;
        a.visible = f.time >= delay;
        if (!a.visible) continue;
        this.offscreen.add(a.kind);
        const p = ease((f.time - delay) / 1350);
        const targetX = w * (a === star ? 0.76 : a === leaf ? 0.28 : 0.17);
        const startX = a === star ? w + size * 2 : -size * (a === fire ? 4 : 2);
        f.pose(
          a,
          startX + (targetX - startX) * p,
          h * (a === fire ? 0.57 : a === leaf ? 0.39 : 0.35),
          'excited',
        );
      }
      return;
    }
    this.stage = 'battling';
    this.cometDash = true;
    for (const a of f.actors) a.visible = true;
    const scale = w < 700 ? 0.6 : 1;
    const threats = this.combat.attacks.filter(
      (s) =>
        s.kind === 'water' &&
        f.time >= s.start &&
        Math.hypot(s.x - star.body.x, s.y - star.body.y) < size * 4.5,
    );
    if (
      f.time >= this.nextDodge ||
      (threats.length && f.time - this.lastEvade > 320)
    ) {
      this.lastEvade = f.time;
      this.side *= -1;
      this.nextDodge = f.time + 360 + f.random() * 380;
      const threat = threats[0];
      this.dodge = threat
        ? {
            x: star.body.x - Math.sin(threat.angle) * size * 3.5 * this.side,
            y: star.body.y + Math.cos(threat.angle) * size * 3.5 * this.side,
          }
        : {
            x: w * (0.42 + f.random() * 0.48),
            y: h * (0.17 + f.random() * 0.65),
          };
    }
    this.fly(f, star, this.dodge, (f.reduced ? 160 : 1250) * scale, 11);
    this.fly(
      f,
      leaf,
      {
        x: star.body.x - Math.min(w * 0.24, size * 7),
        y: star.body.y + Math.sin(f.time * 0.0021) * h * 0.18,
      },
      (f.reduced ? 100 : 690) * scale,
      5.5,
    );
    // Fire is lifted by sprout, but deliberately has the slowest turns and speed.
    this.fly(
      f,
      fire,
      { x: star.body.x - size * 1.7, y: star.body.y + size * 0.3 },
      (f.reduced ? 75 : 340) * scale,
      2.4,
    );
    const samples: Combatant[] = f.actors.map((a) => ({
      kind: a.kind as CombatKind,
      x: a.body.x,
      y: a.body.y,
      vx: a.body.vx,
      vy: a.body.vy,
      size: a.size,
      team: a.kind === 'comet' ? 1 : 0,
    }));
    const from = (kind: CombatKind) => samples.find((a) => a.kind === kind)!;
    const target =
      Math.hypot(star.body.x - fire.body.x, star.body.y - fire.body.y) <
      Math.hypot(star.body.x - leaf.body.x, star.body.y - leaf.body.y)
        ? from('ember')
        : from('sprout');
    this.combat.request(
      'laser',
      from('comet'),
      target,
      f.time,
      f.random,
      f.reduced,
    );
    if (f.time >= this.nextStorm && f.time >= this.ultimateQuietUntil) {
      const cast = this.combat.request(
        'starstorm',
        from('sprout'),
        from('comet'),
        f.time,
        f.random,
        f.reduced,
      );
      if (cast) {
        this.nextStorm = f.time + 20500 + f.random() * 2500;
        this.ultimateQuietUntil = f.time + 8100;
      }
    }
    if (f.time >= this.nextNova && f.time >= this.ultimateQuietUntil) {
      if (
        this.combat.request(
          'nova',
          from('comet'),
          from('sprout'),
          f.time,
          f.random,
          f.reduced,
        )
      ) {
        this.nextNova = f.time + 26000 + f.random() * 2000;
        this.ultimateQuietUntil = f.time + 5850;
      }
    }
    this.combat.request(
      'water',
      from('sprout'),
      from('comet'),
      f.time,
      f.random,
      f.reduced,
    );
    if (
      Math.hypot(star.body.x - fire.body.x, star.body.y - fire.body.y) <
      size * 5.5
    )
      this.combat.request(
        'flame',
        from('ember'),
        from('comet'),
        f.time,
        f.random,
        f.reduced,
      );
    if (f.time >= this.nextSeeker) {
      this.combat.request(
        'seeker',
        from('sprout'),
        from('comet'),
        f.time,
        f.random,
        f.reduced,
      );
      this.nextSeeker = f.time + 6500 + f.random() * 2300;
    }
    this.combat.step(f.dt, f.time, samples, f.particles, f.random, f.reduced, {
      width: w,
      height: h,
    });
    if (this.combat.isCasting('sprout', f.time)) this.stage = 'barrage';
    else if (this.combat.isCasting('comet', f.time)) this.stage = 'nova';
    for (const a of f.actors) {
      a.expression = this.combat.feedback(a.kind as CombatKind, f.time);
      a.hitUntil = this.combat.flashUntil(a.kind as CombatKind);
    }
  }
  paint(ctx: CanvasRenderingContext2D, time: number, reduced: boolean) {
    const f = this.frame;
    if (!f || this.peaceAt !== undefined) return;
    paintCompanionCombat(ctx, this.combat, time, f.width, f.height, reduced);
    const leaf = f.actors.find((a) => a.kind === 'sprout')!;
    const fire = f.actors.find((a) => a.kind === 'ember')!;
    if (fire.visible)
      paintSproutControl(
        ctx,
        { ...fire.body, w: fire.size, h: fire.size },
        time,
        0.9,
        reduced,
      );
    if (leaf.visible && !reduced) {
      this.orbit.until = time + 700;
      paintSproutOrbit(
        ctx,
        { ...leaf.body, w: leaf.size, h: leaf.size },
        time,
        this.orbit,
      );
    }
  }
}
