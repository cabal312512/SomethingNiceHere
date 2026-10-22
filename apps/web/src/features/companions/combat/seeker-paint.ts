import type { CombatMissile } from './model';
import { ribbon, star, dot, tau } from './paint-primitives';
export function paintSeekerProjectile(
  ctx: CanvasRenderingContext2D,
  shot: Pick<CombatMissile, 'x' | 'y' | 'size' | 'storm' | 'trail'>,
  now: number,
  opacity = 1,
  style: 'seeker' | 'meteor' = 'seeker',
) {
  const trailFade = style === 'meteor' ? opacity : 1;
  if (!shot.storm) ribbon(ctx, shot.trail, '#91f6d3', 8, 0.13 * trailFade);
  ribbon(ctx, shot.trail, '#9ef9e3', shot.storm ? 1.4 : 2.4, 0.75 * trailFade);
  ribbon(
    ctx,
    shot.trail,
    '#fff8cf',
    shot.storm ? 0.65 : 0.85,
    0.92 * trailFade,
  );
  const r = shot.size * (shot.storm ? 0.105 : 0.27);
  ctx.save();
  ctx.translate(shot.x, shot.y);
  const glow = ctx.createRadialGradient(
    0,
    0,
    0,
    0,
    0,
    r * (shot.storm ? 2.6 : 3.3),
  );
  glow.addColorStop(0, '#e9ffe9bb');
  glow.addColorStop(1, '#9effd900');
  ctx.globalAlpha = opacity * (style === 'meteor' ? 0.38 : 1);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * (shot.storm ? 2.6 : 3.3), 0, tau);
  ctx.fill();
  if (style === 'seeker') {
    ctx.strokeStyle = '#c3ffe6';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.75, now * 0.003, 0, tau);
    ctx.stroke();
    if (!shot.storm) {
      ctx.globalAlpha = opacity * 0.4;
      ctx.strokeStyle = '#fff4c0';
      ctx.lineWidth = 0.75;
      ctx.setLineDash([1.5, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.95, -now * 0.002, 0, tau * 0.72);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.globalAlpha = opacity;
  ctx.fillStyle = '#fff4ba';
  ctx.strokeStyle = '#f3fff1';
  ctx.lineWidth = 1;
  star(ctx, r, now * 0.005);
  ctx.fill();
  ctx.stroke();
  dot(ctx, -r * 0.15, -r * 0.25, r * 0.19, '#fffef0');
  if (!shot.storm && style === 'seeker')
    for (let n = 0; n < 3; n++) {
      const a = now * 0.006 + (n * tau) / 3;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.2);
      ctx.fillStyle = n % 2 ? '#fff1b2' : '#c7ffe7';
      star(ctx, 1.8, -a);
      ctx.fill();
      ctx.restore();
    }
  ctx.restore();
}
