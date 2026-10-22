import { type CombatKind, type Combatant } from '../companion-combat';
import { CombatSession } from '../combat/session';
import { paintCompanionCombat } from '../companion-combat-paint';
import { paintSproutLift } from '../companion-effects';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { CompanionKind } from '@snh/contracts/companions';
import { eventStage } from './event-stage';
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const ease = (n: number) => {
  const p = clamp(n, 0, 1);
  return p * p * (3 - 2 * p);
};
/** An explicitly summoned, nonlethal battle. Any user interaction ends it. */
export class CompanionBattle implements AuthoredPageEvent {
  dispose() {
    this.session.stop();
  }
  readonly cardPassThrough = new Set<CompanionKind>(['ember']);
  stage = 'arriving';
  readonly offscreen = new Set<CompanionKind>();
  private session = new CombatSession();
  readonly combat = this.session.combat;
  isParalyzed(kind: CompanionKind, now: number) {
    return this.combat.isParalyzed(kind, now);
  }
  finished = false;
  cometDash = false;
  private peaceAt?: number;
  private frame?: Frame;
  private orbit = { next: Infinity, until: 0 };
  get activeSkills() {
    return [
      ...new Set([
        ...this.combat.auras.map((a) => a.kind),
        ...(this.combat.meteors.circles.length ? ['meteorstorm'] : []),
        ...(this.combat.starNets.active.length ? ['starnet'] : []),
        ...(this.combat.pulses.casts.length ? ['pulse'] : []),
        ...(this.combat.infernos.active.some((a) => a.phase !== 'ending')
          ? ['inferno']
          : []),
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
    this.session.stop();
    this.offscreen.clear();
  }
  step(f: Frame) {
    this.frame = f;
    const leaf = f.actors.find((a) => a.kind === 'sprout')!;
    const fire = f.actors.find((a) => a.kind === 'ember')!;
    const star = f.actors.find((a) => a.kind === 'comet')!;
    const w = f.width,
      h = f.height,
      stage = eventStage(w, h),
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
          stage.top +
            stage.height * (a === fire ? 0.57 : a === leaf ? 0.39 : 0.35),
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
      contact: a.contact,
      team: a.kind === 'comet' ? 1 : 0,
    }));
    const space = {
      width: w,
      height: h,
      project: f.project,
      navigate: f.navigate,
    };
    this.session.step(samples, f.time, f.dt, space, f.particles, f.random);
    // Export state for presentation; simultaneous skills are never an exclusive stage.
    const storm =
      this.combat.auras.some((a) => a.kind === 'starstorm') ||
      this.combat.meteors.circles.some(
        (c) => f.time >= c.release && f.time < c.end,
      );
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
      a.body.angle = this.session.orient(sample, a.body.angle, f.time, f.dt);
      a.body.sync();
      a.expression = this.combat.feedback(sample.kind, f.time);
      a.hitUntil = this.combat.flashUntil(sample.kind);
    }
  }
  paint(
    ctx: CanvasRenderingContext2D,
    time: number,
    foreground?: CanvasRenderingContext2D,
  ) {
    const f = this.frame;
    if (!f || this.peaceAt !== undefined) return;
    paintCompanionCombat(ctx, this.combat, time, f.width, f.height, foreground);
    const leaf = f.actors.find((a) => a.kind === 'sprout')!;
    const fire = f.actors.find((a) => a.kind === 'ember')!;
    if (
      fire.visible &&
      leaf.visible &&
      !this.combat.isParalyzed('sprout', time) &&
      !this.combat.isParalyzed('ember', time)
    )
      paintSproutLift(
        ctx,
        { ...leaf.body, w: leaf.size, h: leaf.size },
        { ...fire.body, w: fire.size, h: fire.size },
        time,
        this.orbit,
      );
  }
}
