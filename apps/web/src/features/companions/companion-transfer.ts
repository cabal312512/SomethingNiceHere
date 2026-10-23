import type { CompanionParticle } from './companion-effects';
export function emitCompanionTransfer(
  particles: CompanionParticle[],
  from: {
    x: number;
    y: number;
  },
  to: {
    x: number;
    y: number;
  },
  size: number,
  kind: 'star' | 'leaf' | 'cloud',
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  if (kind === 'leaf' && distance > size * 1.5)
    particles.push({
      ...from,
      vx: 0,
      vy: 0,
      life: 1200,
      max: 1200,
      color: '#95f7c6',
      size,
      star: false,
      gravity: 0,
      leafTrail: {
        dx: to.x - from.x,
        dy: to.y - from.y,
        bend: Math.min(70, size * 0.55),
      },
    });
  if (kind === 'star')
    for (const particle of particles) {
      if (!particle.cometTrail) continue;
      delete particle.cometTrail;
      particle.life = Math.min(particle.life, 140);
    }
  const arrival: CompanionParticle[] = [];
  for (const [point, incoming] of [
    [from, false],
    [to, true],
  ] as const) {
    const start = particles.length;
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count,
        distance = size * (0.85 + (i % 4) * 0.25),
        life = incoming ? 520 : 680;
      const velocity = distance / (life / 1000);
      particles.push({
        x: point.x + (incoming ? Math.cos(a) * distance : 0),
        y: point.y + (incoming ? Math.sin(a) * distance : 0),
        vx: Math.cos(a) * velocity * (incoming ? -1 : 1),
        vy: Math.sin(a) * velocity * (incoming ? -1 : 1),
        life: life + (incoming ? 100 : 0),
        max: life,
        delay: incoming ? 100 : 0,
        color:
          kind === 'leaf'
            ? i % 2
              ? '#b7ffe6'
              : '#52e5bb'
            : kind === 'cloud'
              ? '#d9f4ff'
              : i % 3
                ? '#e5daff'
                : '#fff0cc',
        size: i % 5 ? 1.5 : 3.2,
        star: i % 5 === 0,
        gravity: 0,
        opacity: 0.95,
      });
    }
    particles.push({
      ...point,
      vx: 0,
      vy: 0,
      life: incoming ? 880 : 700,
      max: incoming ? 780 : 700,
      delay: incoming ? 100 : 0,
      color: '#e9dcff',
      size: size * 0.8,
      star: false,
      gravity: 0,
      portal:
        kind === 'leaf'
          ? incoming
            ? 'leaf-in'
            : 'leaf-out'
          : kind === 'cloud'
            ? incoming
              ? 'cloud-in'
              : 'cloud-out'
            : incoming
              ? 'star-in'
              : 'star-out',
    });
    if (incoming) arrival.push(...particles.slice(start));
  }
  return arrival;
}
