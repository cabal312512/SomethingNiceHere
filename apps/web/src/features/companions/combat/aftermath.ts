import {
  paintCompanionCombat,
  paintCombatWaves,
} from '../companion-combat-paint';
import type { CompanionParticle } from '../companion-effects';
import type { CompanionCombat } from '../companion-combat';
import type { CombatSession } from './session';
import { combatId, type Combatant, type CombatPoint } from './model';
import { aftermathTiming } from './aftermath-timing';
type Tail = {
  session: CombatSession;
  start: number;
  end: number;
};
type Layer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
};
/** Detached battle presentation. Only death waves may still hit; ordinary attacks are visual. */
export class CombatAftermath {
  private tails: Tail[] = [];
  private layers?: [Layer, Layer];
  get active() {
    return this.tails.length > 0;
  }
  retain(session: CombatSession, now: number) {
    session.combat.beginAftermath(now);
    const end = Math.max(
      now + aftermathTiming.fade,
      ...session.combat.waves.map((w) => w.start + w.duration),
    );
    this.tails.push({ session, start: now, end });
    if (this.tails.length > aftermathTiming.retainedBattles)
      this.tails.shift()!.session.stop();
  }
  step(
    actors: readonly Combatant[],
    now: number,
    particles: CompanionParticle[],
    random: () => number,
  ) {
    const impulses = new Map<string, CombatPoint>();
    for (let n = this.tails.length - 1; n >= 0; n--) {
      const tail = this.tails[n]!;
      if (now >= tail.end) {
        tail.session.stop();
        this.tails.splice(n, 1);
        continue;
      }
      tail.session.combat.stepAftermath(now, actors, particles, random);
      for (const actor of actors) {
        const id = combatId(actor),
          push = tail.session.combat.takeImpulse(id);
        if (push) {
          const sum = impulses.get(id) ?? { x: 0, y: 0 };
          sum.x += push.x;
          sum.y += push.y;
          impulses.set(id, sum);
        }
      }
    }
    if (!this.tails.length) this.layers = undefined;
    return impulses;
  }
  private layer(index: 0 | 1, width: number, height: number, scale: number) {
    if (!this.layers) {
      const create = (): Layer => {
        const canvas = document.createElement('canvas');
        return { canvas, ctx: canvas.getContext('2d')! };
      };
      this.layers = [create(), create()];
    }
    const layer = this.layers[index];
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale));
    if (layer.canvas.width !== w || layer.canvas.height !== h) {
      layer.canvas.width = w;
      layer.canvas.height = h;
    }
    layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
    layer.ctx.clearRect(0, 0, w, h);
    layer.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return layer;
  }
  paint(
    ctx: CanvasRenderingContext2D,
    now: number,
    width: number,
    height: number,
    front = ctx,
  ) {
    for (const tail of this.tails) {
      const fade = Math.max(0, 1 - (now - tail.start) / aftermathTiming.fade);
      const combat: CompanionCombat = tail.session.combat;
      if (fade > 0) {
        // Two reusable full-resolution layers provide real group opacity, even when a painter sets its own alpha.
        const scale = ctx.canvas.width / Math.max(1, width);
        const backLayer = this.layer(0, width, height, scale),
          frontLayer = this.layer(1, width, height, scale);
        paintCompanionCombat(
          backLayer.ctx,
          combat,
          now,
          width,
          height,
          frontLayer.ctx,
          { waves: false, buffs: false },
        );
        for (const [target, layer] of [
          [ctx, backLayer],
          [front, frontLayer],
        ] as const) {
          target.save();
          target.globalAlpha = fade * fade * (3 - 2 * fade);
          target.drawImage(layer.canvas, 0, 0, width, height);
          target.restore();
        }
      }
      // The expanding front keeps its own lifetime and never inherits the attack fade.
      paintCombatWaves(ctx, combat.waves, now, width, height);
    }
  }
  clear() {
    for (const tail of this.tails) tail.session.stop();
    this.tails.length = 0;
    this.layers = undefined;
  }
}
