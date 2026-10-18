import { type CompanionParticle, type EffectSample } from './companion-effects';
import { emitCompanionTransfer } from './companion-transfer';

export function emitCometTrail(
  particles: CompanionParticle[],
  sample: EffectSample & { vx: number; vy: number },
  time: number,
  elapsed: number,
  dashing = false,
  reduced = false,
) {
  if (reduced) return;
  const speed = Math.hypot(sample.vx, sample.vy);
  if (speed < 20) return;
  const a = Math.atan2(sample.vy, sample.vx),
    length = Math.min(
      dashing ? 1400 : 650,
      Math.max(sample.w * (dashing ? 8 : 3.8), speed * (dashing ? 0.72 : 0.36)),
    );
  const life = dashing ? 550 : 340;
  const opacity = dashing ? 0.95 : 0.65;
  // Preserve the live ribbon, its path history and its emission target.
  const existing = particles.find((p) => p.cometTrail && p.life > 0);
  if (existing) {
    const target = existing.cometTrail!;
    target.x = sample.x;
    target.y = sample.y;
    target.angle = a;
    target.length = length;
    target.w = sample.w;
    target.h = sample.h;
    existing.life = existing.max = life;
    existing.opacity = opacity;
  } else
    particles.push({
      x: sample.x - Math.cos(a) * sample.w * 0.5,
      y: sample.y - Math.sin(a) * sample.h * 0.45,
      vx: 0,
      vy: 0,
      life,
      max: life,
      color: '#cfc0ff',
      size: length * 0.5,
      beam: true,
      comet: true,
      cometPath: [{ x: sample.x, y: sample.y }],
      beamAngle: a,
      cometTrail: {
        x: sample.x,
        y: sample.y,
        angle: a,
        length,
        w: sample.w,
        h: sample.h,
      },
      star: false,
      gravity: 0,
      opacity,
    });
  if (
    Math.floor(time / 38) !== Math.floor((time - elapsed) / 38) &&
    Math.floor(time / 38) % 4 === 0
  )
    particles.push({
      x: sample.x - Math.cos(a) * sample.w * 0.65,
      y: sample.y - Math.sin(a) * sample.h * 0.6,
      vx: -Math.cos(a) * 30,
      vy: -Math.sin(a) * 30,
      life: 450,
      max: 450,
      color: '#fff2bd',
      size: dashing ? 3.8 : 2.2,
      star: true,
      gravity: 0,
      opacity: 0.85,
    });
}
export function emitCometBlink(
  particles: CompanionParticle[],
  from: { x: number; y: number },
  to: { x: number; y: number },
  size: number,
  reduced = false,
) {
  emitCompanionTransfer(particles, from, to, size, 'star', reduced);
}
