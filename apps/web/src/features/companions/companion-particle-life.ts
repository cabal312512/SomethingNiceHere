import type { CompanionParticle } from './companion-particle';
import { compactLivingParticles } from '../../lib/particle-buffer';
import { advanceCometTrail } from './comet-paint';
/** Preserve delayed emission, stable compaction and headless trail aging without allocating another buffer. */
export function advanceCompanionParticles(
  particles: CompanionParticle[],
  dt: number,
  move = true,
) {
  if (move) compactLivingParticles(particles, 300);
  for (const p of particles) {
    p.life -= dt;
    if (move && p.delay && p.life > p.max) continue;
    advanceCometTrail(p, dt);
    if (move) {
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
      p.vy += ((p.gravity ?? 50) * dt) / 1000;
    }
  }
  if (!move) compactLivingParticles(particles, 300);
  return particles;
}
