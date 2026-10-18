/** Stable order and identity; keep the newest live particles when capped. */
export function compactLivingParticles<T extends { life: number }>(
  particles: T[],
  limit = Infinity,
): T[] {
  let count = 0;
  for (let i = 0; i < particles.length; i++) {
    const particle = particles[i]!;
    if (particle.life > 0) particles[count++] = particle;
  }
  if (count > limit) {
    particles.copyWithin(0, count - limit, count);
    count = limit;
  }
  particles.length = count;
  return particles;
}
