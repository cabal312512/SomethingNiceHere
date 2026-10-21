import type { CompanionKind } from '@snh/contracts/companions';
import type { AuthoredPageEvent, Frame } from './authored-events';
import type { PageActor } from './world';
import { eventStage } from './event-stage';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, p: number) => a + (b - a) * clamp(p);
/** Brief airborne strides separated by a real landing pause, rather than a continuous sine wave. */
const stride = (
  t: number,
  start: number,
  end: number,
  count: number,
  airMs: number,
) => {
  const progress = clamp((t - start) / (end - start)) * count;
  if (progress >= count) return { travel: 1, lift: 0 };
  const index = Math.floor(progress),
    cycleMs = (end - start) / count,
    air = clamp(((progress - index) * cycleMs) / airMs),
    ease = air * air * (3 - 2 * air);
  return {
    travel: (index + ease) / count,
    lift: 4 * air * (1 - air) * (0.86 + (index % 3) * 0.07),
  };
};
const timing = {
  enter: 2600,
  first: 4400,
  moss: 4700,
  follow: 7600,
  second: 10200,
  regroup: 13200,
  exit: 15000,
  end: 17000,
};
/** Two unequal hopping rhythms, with two deliberate waits; user interaction releases survivors. */
export class LanternWalk implements AuthoredPageEvent {
  stage = 'waiting';
  readonly offscreen = new Set<CompanionKind>();
  readonly cometDash = false;
  finished = false;
  private interruptedAt?: number;
  interact(time: number) {
    this.interruptedAt ??= time;
  }
  step(f: Frame) {
    const lamp = f.actors.find((a) => a.kind === 'lantern')!,
      moss = f.actors.find((a) => a.kind === 'moss')!;
    if (this.interruptedAt !== undefined) {
      this.stage = 'surprised';
      for (const a of f.actors)
        if (a.visible) {
          a.expression = 'surprised';
          a.reactionUntil = f.time + 200;
        }
      if (f.time - this.interruptedAt > 850) {
        this.finished = true;
        this.stage = 'released';
      }
      return;
    }
    const t = f.time,
      gap = Math.min(f.width * 0.12, lamp.size * 1.3),
      first = f.width * 0.27,
      second = f.width * 0.74,
      lampStride =
        t < timing.first
          ? stride(t, timing.enter, timing.first, 5, 230)
          : t < timing.follow
            ? stride(t, timing.first, timing.follow, 3, 220)
            : t < timing.second
              ? stride(t, timing.follow, timing.second, 7, 240)
              : t < timing.regroup
                ? stride(t, timing.second, timing.regroup, 3, 210)
                : stride(t, timing.regroup, timing.exit, 5, 230),
      mossStride =
        t < timing.follow
          ? stride(t, timing.moss, timing.follow, 5, 150)
          : t < timing.regroup
            ? stride(t, timing.follow, timing.regroup, 8, 170)
            : stride(t, timing.regroup, timing.end, 6, 160);
    const lampX =
      t < timing.first
        ? mix(-lamp.size * 1.5, first, lampStride.travel)
        : t < timing.follow
          ? first
          : t < timing.second
            ? mix(first, second, lampStride.travel)
            : t < timing.regroup
              ? second
              : mix(second, f.width + lamp.size * 1.7, lampStride.travel);
    const mossX =
      t < timing.follow
        ? mix(-moss.size * 1.5, first - gap, mossStride.travel)
        : t < timing.regroup
          ? mix(first - gap, second - gap, mossStride.travel)
          : mix(second - gap, f.width + moss.size * 1.7, mossStride.travel);
    lamp.visible = t >= timing.enter && t < timing.exit;
    moss.visible = t >= timing.moss && t < timing.end;
    this.stage =
      t < timing.enter
        ? 'waiting'
        : t < timing.first
          ? 'arriving'
          : t < timing.follow
            ? 'first-wait'
            : t < timing.second
              ? 'following'
              : t < timing.regroup
                ? 'second-wait'
                : 'leaving';
    this.offscreen.clear();
    const pose = (a: PageActor, x: number, wait: boolean) => {
      if (!a.visible || f.held === a.body) return;
      const phase = (a === lamp ? lampStride : mossStride).lift,
        hop = phase * 1 * a.size * (a === moss ? 0.24 : wait ? 0.32 : 0.65),
        floor = Math.min(
          eventStage(f.width, f.height).bottom - 6 - a.body.circle,
          eventStage(f.width, f.height).bottom - a.size * 0.58,
        ),
        y = floor - hop;
      const outside = x < a.size * 0.58 || x > f.width - a.size * 0.58;
      if (outside) this.offscreen.add(a.kind);
      const safe = f.project({ x, y }, a.size);
      const p = outside ? { x, y: safe.y } : safe;
      f.pose(
        a,
        p.x,
        p.y,
        a === moss && Math.floor(t / 1200) % 3 === 1
          ? 'straining'
          : wait
            ? 'happy'
            : a === lamp
              ? 'excited'
              : 'determined',
      );
      a.body.angle = 0;
      a.body.sync();
    };
    const waiting =
      (t >= timing.first && t < timing.follow) ||
      (t >= timing.second && t < timing.regroup);
    pose(lamp, lampX, waiting);
    pose(moss, mossX, false);
    if (t >= timing.end) {
      this.stage = 'finished';
      this.finished = true;
    }
  }
  paint() {
    /* Uses the shared character light and particles. */
  }
}
