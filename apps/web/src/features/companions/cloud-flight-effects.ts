import type { CompanionParticle, EffectSample } from './companion-effects';

/** Short wind filaments follow real flight, with an actor-local emission cadence. */
export function emitCloudFlight(
  particles: CompanionParticle[],
  sample: EffectSample,
  time: number,
) {
  const vx = sample.vx ?? 0,
    vy = sample.vy ?? 0,
    speed = Math.hypot(vx, vy);
  if (!sample.flying || sample.expression === 'sleepy' || speed < 7) return;
  const angle = Math.atan2(vy, vx),
    dx = vx / speed,
    dy = vy / speed;
  for (const side of [-1, 1]) {
    particles.push({
      x: sample.x - dx * sample.w * 0.24 - dy * sample.w * 0.3 * side,
      y: sample.y - dy * sample.h * 0.2 + dx * sample.h * 0.26 * side,
      vx: -dx * 18,
      vy: -dy * 18,
      gravity: 0,
      life: 720,
      max: 720,
      size: sample.w * 0.47,
      color: side < 0 ? '#d3f5ff' : '#b8e3ff',
      star: false,
      flourish: { kind: 'cloud-flight', angle, phase: time * 0.004 + side },
      opacity: 0.95,
    });
  }
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}
