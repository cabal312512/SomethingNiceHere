import {
  CompanionCombat,
  type CombatKind,
  type Combatant,
} from '../companion-combat';
import { CombatFighter } from '../combat/fighter';
import { paintCompanionCombat } from '../companion-combat-paint';
import { paintSproutControl, paintSproutOrbit } from '../companion-effects';
import type { AuthoredPageEvent, Frame } from './authored-events';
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
  private fighters = new Map<CombatKind, CombatFighter>();
  private frame?: Frame;
  private orbit = { next: Infinity, until: 0 };
  get activeSkills() {
    return [
      ...new Set([
        ...this.combat.auras.map((a) => a.kind),
        ...this.combat.attacks
          .filter((a) => a.start <= (this.frame?.time ?? 0))
          .map((a) => a.kind),
        ...this.combat.dashes.active
          .filter((a) => a.phase !== 'finish')
          .map((a) => (a.combo ? 'crossfire' : 'dash')),
        ...(this.combat.shields.active.length ? ['shield'] : []),
        ...(this.combat.waves.length ? ['shockwave'] : []),
      ]),
    ];
  }
  get controllingSprout() {
    return this.peaceAt === undefined;
  }
  interact(time: number) {
    if (this.peaceAt !== undefined) return;
    this.peaceAt = time;
    this.stage = 'surprised';
    this.combat.stop();
    this.fighters.clear();
    this.offscreen.clear();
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
    const samples: Combatant[] = f.actors.map((a) => ({
      kind: a.kind as CombatKind,
      x: a.body.x,
      y: a.body.y,
      vx: a.body.vx,
      vy: a.body.vy,
      size: a.size,
      team: a.kind === 'comet' ? 1 : 0,
    }));
    const space = {
      width: w,
      height: h,
      reduced: f.reduced,
      project: f.project,
    };
    for (const sample of samples) {
      let fighter = this.fighters.get(sample.kind);
      if (!fighter) {
        fighter = new CombatFighter(sample.kind, f.time, f.random);
        this.fighters.set(sample.kind, fighter);
      }
      fighter.move(sample, samples, this.combat, f.time, f.dt, space);
    }
    for (const sample of samples)
      this.fighters
        .get(sample.kind)!
        .decide(sample, samples, this.combat, f.time, f.reduced);
    this.combat.step(f.dt, f.time, samples, f.particles, f.random, f.reduced, {
      width: w,
      height: h,
    });
    // Export state for presentation; simultaneous skills are never an exclusive stage.
    const storm = this.combat.auras.some((a) => a.kind === 'starstorm');
    const nova = this.combat.auras.some((a) => a.kind === 'nova');
    const crossfire = this.combat.dashes.active.some((a) => a.combo);
    this.stage =
      storm && (nova || crossfire)
        ? 'clashing'
        : crossfire
          ? 'crossfire'
          : nova
            ? 'nova'
            : storm
              ? 'barrage'
              : 'battling';
    for (const sample of samples) {
      const a = f.actors.find((actor) => actor.kind === sample.kind)!;
      Object.assign(a.body, {
        x: sample.x,
        y: sample.y,
        vx: sample.vx,
        vy: sample.vy,
      });
      const angle = this.fighters
        .get(sample.kind)!
        .angle(sample, this.combat, f.time);
      a.body.angle += (angle - a.body.angle) * (1 - Math.exp(-f.dt * 9));
      a.body.sync();
      a.expression = this.combat.feedback(sample.kind, f.time);
      a.hitUntil = this.combat.flashUntil(sample.kind);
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
