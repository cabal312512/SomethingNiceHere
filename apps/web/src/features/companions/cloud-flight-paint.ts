import type { CompanionParticle } from './companion-particle';

/** Pearly spray, alternating tiny luminous droplets and open, soft cloudlets. */
export function paintCloudFlight(
  ctx: CanvasRenderingContext2D,
  p: CompanionParticle,
) {
  const age = 1 - p.life / p.max,
    size = p.size * (0.75 + age * 0.7),
    alpha = ctx.globalAlpha;
  if (p.flourish!.phase < 0.22) {
    ctx.globalAlpha = alpha * 0.13;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 1.45, size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.48;
    ctx.fillStyle = '#e8faff';
    ctx.beginPath();
    ctx.arc(-size * 0.35, size * 0.08, size * 0.49, 0, Math.PI * 2);
    ctx.arc(size * 0.15, -size * 0.17, size * 0.58, 0, Math.PI * 2);
    ctx.arc(size * 0.55, size * 0.12, size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.globalAlpha = alpha * 0.14;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7ffff';
    ctx.beginPath();
    ctx.ellipse(
      size * 0.15,
      -size * 0.2,
      size * 0.43,
      size * 0.25,
      -0.25,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
}
