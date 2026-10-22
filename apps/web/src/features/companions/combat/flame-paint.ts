import type { CombatRay } from './model';
import { clamp, dot } from './paint-primitives';
import { traceFireTongue } from './fire-shapes';

/** Continuous outer flame, hot inner body and advected tongues share one soft pointed silhouette. */
export function paintFlameBreath(
  ctx: CanvasRenderingContext2D,
  shot: CombatRay,
  now: number,
) {
  const age = now - shot.start,
    fade = Math.min(clamp(age / 110), clamp((shot.duration - age) / 200)),
    length = shot.range * (1.04 + Math.sin(age * 0.017) * 0.035),
    width = shot.range * (0.235 + Math.sin(age * 0.022) * 0.018);
  if (age < 0 || fade <= 0) return;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(shot.angle);
  ctx.translate(shot.size * 0.32, 0);
  const glow = ctx.createRadialGradient(
    length * 0.52,
    0,
    0,
    length * 0.52,
    0,
    length * 0.72,
  );
  glow.addColorStop(0, '#ffb23770');
  glow.addColorStop(0.6, '#ff673c32');
  glow.addColorStop(1, '#ff5e3200');
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.save();
  ctx.scale(1, 0.72);
  ctx.fillRect(-length * 0.2, -length * 0.72, length * 1.44, length * 1.44);
  ctx.restore();
  for (const [reach, spread, alpha, colors] of [
    [1.04, 1.05, 0.23, ['#ffb63d', '#ff6c27', '#ed49398c', '#ff743600']],
    [0.83, 0.76, 0.29, ['#fff0ae', '#ffc03dcc', '#ff813075', '#ff8f3600']],
    [0.5, 0.29, 0.4, ['#fffce9', '#fff5bed0', '#ffe48a80', '#ffdc6800']],
  ] as const) {
    const fill = ctx.createLinearGradient(0, 0, length * reach, 0);
    colors.forEach((color, n) => fill.addColorStop(n / 3, color));
    ctx.fillStyle = fill;
    ctx.globalAlpha = fade * alpha;
    traceFireTongue(
      ctx,
      length * reach,
      width * spread,
      age * 0.024 + reach * 8,
    );
    ctx.fill();
  }
  // Separate long tongues flutter and taper at different distances, with air between them.
  for (let n = 0; n < 11; n++) {
    const pulse = Math.sin(age * 0.025 + n * 2.399),
      side = Math.sin(n * 8.17),
      reach = length * (0.58 + ((n * 7) % 11) * 0.043 + pulse * 0.04);
    ctx.save();
    ctx.translate(shot.size * 0.05, side * shot.size * 0.07);
    ctx.rotate(side * (0.09 + Math.sin(age * 0.017 + n) * 0.055));
    const fill = ctx.createLinearGradient(0, 0, reach, 0);
    fill.addColorStop(0, '#fff5c0c0');
    fill.addColorStop(0.3, n % 3 ? '#ffd55db0' : '#ff974899');
    fill.addColorStop(0.72, '#ff994e70');
    fill.addColorStop(1, '#ff6f3600');
    ctx.fillStyle = fill;
    ctx.globalAlpha = fade * (0.42 + pulse * 0.12);
    traceFireTongue(
      ctx,
      reach,
      width * (0.12 + (n % 3) * 0.035),
      age * 0.03 + n,
      0.22,
    );
    ctx.fill();
    ctx.restore();
  }
  for (let n = 0; n < 28; n++) {
    const p = (age * 0.0018 + n * 0.618) % 1,
      side = Math.sin(n * 7.71),
      x = length * (0.05 + p * 0.92),
      y = side * width * Math.sin(p * Math.PI) * 0.85,
      size = shot.size * (0.12 + p * 0.32);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * 0.35);
    ctx.globalAlpha = fade * Math.sin(p * Math.PI) * 0.45;
    ctx.fillStyle = n % 3 ? '#ffcf5c' : '#fff0a4';
    traceFireTongue(ctx, size * 2.8, size * 0.55, age * 0.02 + n, 0.3);
    ctx.fill();
    ctx.restore();
  }
  for (let n = 0; n < 24; n++) {
    const p = (age * 0.0022 + n * 0.371) % 1,
      side = Math.sin(n * 9.17),
      x = length * (0.15 + p * 1.03),
      y = side * width * (0.3 + p * 0.9);
    ctx.globalAlpha = fade * Math.sin(p * Math.PI) * 0.85;
    ctx.strokeStyle = n % 2 ? '#ffdd86' : '#fff2c5';
    ctx.lineWidth = 0.8 + (n % 3) * 0.4;
    ctx.beginPath();
    ctx.moveTo(x - shot.size * 0.15, y);
    ctx.quadraticCurveTo(x, y - side * 4, x + shot.size * 0.12, y - side * 6);
    ctx.stroke();
    dot(ctx, x, y, 0.8 + (n % 3) * 0.5, '#fff0ae');
  }
  ctx.restore();
}
