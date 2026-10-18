import type { CompanionParticle, EffectSample } from './companion-effects';

/** Brief, bounded blue sparks and a double pulse; no ambient random behaviour. */
export function emitCalculatorTouch(
  particles: CompanionParticle[],
  sample: EffectSample,
  reduced = false,
  random = Math.random,
) {
  for (let n = 0; n < (reduced ? 4 : 9); n++) {
    const a = (n * Math.PI * 2) / (reduced ? 4 : 9) + random() * 0.2,
      life = 600 + random() * 250;
    particles.push({
      x: sample.x + Math.cos(a) * sample.w * 0.34,
      y: sample.y + Math.sin(a) * sample.h * 0.3,
      vx: Math.cos(a) * (35 + random() * 55),
      vy: Math.sin(a) * (35 + random() * 55),
      size: 4 + random() * 4,
      color: '#a5ddff',
      life,
      max: life,
      gravity: 0,
      star: false,
      electric: true,
    });
  }
  for (let n = 0; n < 2; n++)
    particles.push({
      x: sample.x,
      y: sample.y,
      vx: 0,
      vy: 0,
      life: 550 + n * 120,
      max: 550 + n * 120,
      size: sample.w * (0.25 + n * 0.13),
      color: n ? '#edfaff' : '#8bcfff',
      star: false,
      ring: true,
      ringAspect: n ? 0.65 : 1,
      ringGrowth: sample.w * 0.45,
      lineWidth: n ? 1 : 2,
      gravity: 0,
      opacity: 0.95,
    });
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}
