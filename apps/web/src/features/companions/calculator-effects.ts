import type { CompanionParticle, EffectSample } from './companion-effects';

/** Converging charge before the calculator materialises. */
export function emitCalculatorArrival(
  particles: CompanionParticle[],
  sample: EffectSample,
  reduced = false,
) {
  const count = reduced ? 6 : 22;
  for (let n = 0; n < count; n++) {
    const angle = (n * Math.PI * 2) / count,
      radius = sample.w * (1.1 + (n % 3) * 0.25);
    particles.push({
      x: sample.x + Math.cos(angle) * radius,
      y: sample.y + Math.sin(angle) * radius,
      vx: (-Math.cos(angle) * radius) / 0.5,
      vy: (-Math.sin(angle) * radius) / 0.5,
      life: 500,
      max: 500,
      size: n % 4 ? 1.8 : 3,
      color: n % 3 ? '#82d7ff' : '#ecfcff',
      star: false,
      gravity: 0,
    });
  }
  particles.push({
    x: sample.x,
    y: sample.y,
    vx: 0,
    vy: 0,
    life: 520,
    max: 520,
    size: sample.w * 1.25,
    ring: true,
    ringGrowth: -sample.w * 0.95,
    lineWidth: 1.6,
    color: '#9ee3ff',
    star: false,
    gravity: 0,
  });
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}

/** Materialisation completes with fine charge fragments and a low optical ripple. */
export function emitCalculatorArrivalPulse(
  particles: CompanionParticle[],
  sample: EffectSample,
  reduced = false,
  random = Math.random,
) {
  const count = reduced ? 3 : 8,
    unit = Math.max(0.5, Math.min(1.5, sample.w / 60));
  for (let n = 0; n < count; n++) {
    const a = (n * Math.PI * 2) / count + 0.2 + random() * 0.18,
      life = 340 + random() * 180,
      delay = reduced ? 0 : (n % 3) * 35,
      speed = (28 + random() * 30) * unit;
    particles.push({
      x: sample.x + Math.cos(a) * sample.w * 0.34,
      y: sample.y + Math.sin(a) * sample.h * 0.3,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: (3.4 + random() * 1.8) * unit,
      color: '#a9ddff',
      life: life + delay,
      max: life,
      delay,
      gravity: 0,
      star: false,
      electric: true,
    });
    if (!reduced)
      particles.push({
        x: sample.x + Math.cos(a + 0.12) * sample.w * 0.42,
        y: sample.y + Math.sin(a + 0.12) * sample.h * 0.36,
        vx: Math.cos(a) * speed * 0.65,
        vy: Math.sin(a) * speed * 0.65 - 8 * unit,
        size: (n % 3 ? 1 : 1.7) * unit,
        color: n % 2 ? '#ecfbff' : '#9dd5fa',
        life: 480 + delay,
        max: 480,
        delay,
        gravity: 0,
        star: false,
      });
  }
  particles.push({
    x: sample.x,
    y: sample.y + sample.h * 0.25,
    vx: 0,
    vy: 0,
    life: 440,
    max: 440,
    size: sample.w * 0.34,
    color: '#b4e3ff',
    star: false,
    ring: true,
    ringAspect: 0.32,
    ringGrowth: sample.w * 0.42,
    lineWidth: 1.15 * unit,
    gravity: 0,
    opacity: 0.8,
  });
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}
