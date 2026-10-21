import type { CompanionKind } from '@snh/contracts/companions';
import type { PagePoint } from './obstacles';
import type { AuthoredPageEvent, Frame } from './authored-events';
import { eventStage } from './event-stage';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (v: number) => {
  const p = clamp(v, 0, 1);
  return p * p * (3 - 2 * p);
};
const mix = (a: number, b: number, p: number) => a + (b - a) * ease(p);
/** The original arrival sequence, using the same lifecycle and physical ropes as every other event. */
export class BringAFriend implements AuthoredPageEvent {
  readonly offscreen = new Set<CompanionKind>();
  finished = false;
  stage = 'arriving';
  completionPhase: 'roam' | 'interrupted' = 'roam';
  private frame?: Frame;
  private released = new Map<CompanionKind, PagePoint>();
  private plumArrived = false;
  get cometDash() {
    const t = this.frame?.time ?? 0;
    return (t >= 6650 && t < 8750) || (t >= 10400 && t < 13400);
  }
  interact() {
    if (this.finished || !this.frame) return;
    const f = this.frame;
    for (const actor of f.actors) {
      if (!actor.visible || (actor.kind === 'plum' && !this.plumArrived)) {
        actor.visible = false;
        continue;
      }
      actor.body.x = clamp(actor.body.x, actor.size, f.width - actor.size);
      actor.body.y = clamp(actor.body.y, actor.size, f.height - actor.size);
      actor.body.vx = actor.body.vy = 0;
      actor.body.sync();
    }
    this.finished = true;
    this.stage = this.completionPhase = 'interrupted';
  }
  step(f: Frame) {
    this.frame = f;
    if (this.finished) return;
    const leaf = f.actors.find((a) => a.kind === 'sprout')!,
      star = f.actors.find((a) => a.kind === 'comet')!,
      ember = f.actors.find((a) => a.kind === 'ember')!,
      plum = f.actors.find((a) => a.kind === 'plum')!;
    const t = f.time,
      small = f.width < 700,
      stage = eventStage(f.width, f.height),
      cx = clamp(f.landing.x + f.landing.width * 0.5, 85, f.width - 85),
      ground = Math.max(105, f.landing.y) - ember.body.circle - 1,
      hover = Math.max(
        small ? stage.top + leaf.size / 2 : 65,
        ground - (small ? 62 : 105),
      ),
      gap = small ? 24 : 43;
    const leafX = mix(-70, cx - 5, t / 3600),
      leafY = mix(42, hover, t / 3600);
    f.pose(
      leaf,
      leafX + Math.sin(t * 0.002) * 4,
      leafY,
      t >= 6650 && t < 8500 ? 'surprised' : t > 13200 ? 'happy' : 'looking',
    );
    if (t < 4200) {
      f.carry(leaf, ember, undefined, false, ground);
      ember.expression = t > 1600 ? 'happy' : 'surprised';
    } else {
      if (!this.released.has('ember'))
        this.released.set('ember', { x: ember.body.x, y: ember.body.y });
      const release = this.released.get('ember')!;
      const drop = ease((t - 4200) / 900),
        hop =
          t >= 5100 && t < 6500
            ? Math.abs(Math.sin(((t - 5100) / 700) * Math.PI)) *
              (small ? 16 : 29)
            : 0;
      const together =
        t > 10400 && t < 13000
          ? Math.abs(Math.sin(((t - 10400) / 650) * Math.PI)) *
            (small ? 15 : 27)
          : 0;
      f.pose(
        ember,
        mix(release.x, cx - gap, drop),
        mix(release.y, ground, drop) - hop - together,
        t >= 6650 && t < 8500 ? 'surprised' : 'happy',
      );
    }
    star.visible = t < 7100 || t >= 8100;
    plum.visible = t >= 8100;
    if (t < 6650) {
      const a = t * 0.004 + Math.sin(t * 0.002) * 0.7,
        r = small ? 40 : 76;
      f.pose(
        star,
        leaf.body.x + Math.cos(a) * r,
        clamp(leaf.body.y + Math.sin(a * 1.35) * r * 0.5, 22, f.height - 35),
        Math.floor(t / 700) % 2 ? 'excited' : 'twinkle',
      );
    } else if (t < 8100) {
      const p = clamp((t - 6650) / 450, 0, 1);
      f.pose(star, mix(cx + 40, f.width + 160, p * p), hover - 6, 'excited');
    } else if (t < 8750) {
      const p = clamp((t - 8100) / 650, 0, 1);
      f.pose(star, mix(f.width + 160, cx + gap, p), hover - 5, 'excited');
      f.carry(star, plum, undefined, false, ground);
      plum.expression = 'surprised';
    } else if (t < 10400) {
      f.pose(star, cx + gap + Math.sin(t * 0.008) * 16, hover - 18, 'twinkle');
      if (t < 9850) {
        const length = mix(
          plum.size * 0.94,
          Math.max(
            10,
            ground - plum.size * 0.32 - star.body.y - star.size * 0.24,
          ),
          (t - 8750) / 1100,
        );
        f.carry(star, plum, length, false, ground);
        plum.expression = 'happy';
      } else {
        if (!this.released.has('plum'))
          this.released.set('plum', { x: plum.body.x, y: plum.body.y });
        const release = this.released.get('plum')!;
        f.pose(
          plum,
          mix(release.x, cx + gap, (t - 9850) / 550),
          mix(release.y, ground, (t - 9850) / 550),
          'happy',
        );
      }
    } else {
      const jump =
        t < 13000
          ? Math.abs(Math.sin(((t - 10400) / 650) * Math.PI)) *
            (small ? 15 : 27)
          : 0;
      f.pose(plum, cx + gap, ground - jump, 'happy');
      if (t < 13400) {
        const points = [
          { x: cx + gap, y: hover - 18 },
          { x: f.width - 35, y: stage.top + 35 },
          { x: f.width - 35, y: stage.bottom - 38 },
          { x: 35, y: stage.bottom - 38 },
          { x: 35, y: stage.top + 35 },
          { x: cx - leaf.size * 1.15, y: hover },
        ];
        const progress = clamp((t - 10400) / 3000, 0, 0.999) * 5,
          index = Math.floor(progress),
          a = points[index]!,
          b = points[index + 1]!;
        f.pose(
          star,
          a.x + (b.x - a.x) * (progress - index),
          a.y + (b.y - a.y) * (progress - index),
          'excited',
        );
      } else
        f.pose(
          star,
          cx - leaf.size * 1.15,
          hover + Math.sin(t * 0.004) * 3,
          t < 14400 ? 'wink' : 'happy',
        );
    }
    if (
      plum.visible &&
      plum.body.x + plum.body.circle > 0 &&
      plum.body.x - plum.body.circle < f.width &&
      plum.body.y + plum.body.circle > 0 &&
      plum.body.y - plum.body.circle < f.height
    )
      this.plumArrived = true;
    if (t >= 16000) {
      this.finished = true;
      this.stage = 'complete';
    }
  }
  paint() {}
  dispose() {
    this.released.clear();
    this.frame = undefined;
  }
}
