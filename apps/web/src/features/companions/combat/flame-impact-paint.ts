import { dot } from './paint-primitives';

/** Constant outward spill at the actual impact, with independently advected saturated embers. Local +X follows fire. */
export function paintFocusedFireImpact(
  ctx: CanvasRenderingContext2D,
  distance: number,
  size: number,
  now: number,
  fade: number,
) {
  ctx.save();
  ctx.translate(distance, 0);
  ctx.lineCap = 'round';
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.75);
  glow.addColorStop(0, '#ffcd5e66');
  glow.addColorStop(0.4, '#ff782d32');
  glow.addColorStop(1, '#ff4b2000');
  ctx.globalAlpha = fade * (0.7 + Math.sin(now * 0.033) * 0.2);
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 0.75, -size * 0.75, size * 1.5, size * 1.5);
  for (let n = 0; n < 126; n++) {
    const p = (now * (0.0017 + (n % 5) * 0.00031) + n * 0.618) % 1,
      a = n * 2.399 + Math.sin(now * 0.004 + n) * 0.12,
      speed = size * (0.65 + (n % 7) * 0.23),
      x = (Math.cos(a) + 0.28) * p * speed,
      y = Math.sin(a) * p * speed - p * p * size * 0.45,
      tail = size * (0.065 + (n % 4) * 0.035) * (1 - p * 0.5),
      opacity = Math.sin(p * Math.PI) ** 0.6;
    ctx.globalAlpha = fade * opacity * 0.95;
    ctx.strokeStyle = n % 4 === 0 ? '#ff6531' : n % 3 ? '#ffbd39' : '#ffe17a';
    ctx.lineWidth = size * (0.019 + (n % 3) * 0.009);
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * tail, y - Math.sin(a) * tail);
    ctx.quadraticCurveTo(
      x,
      y - size * 0.015,
      x + Math.cos(a) * tail * 0.25,
      y + Math.sin(a) * tail * 0.25,
    );
    ctx.stroke();
    if (n % 3 === 0) {
      dot(
        ctx,
        x,
        y,
        size * (0.025 + (1 - p) * 0.018),
        n % 2 ? '#ff8b23' : '#ffca48',
      );
      ctx.globalAlpha *= 0.65;
      dot(ctx, x - size * 0.006, y - size * 0.01, size * 0.012, '#fff5b7');
    }
  }
  ctx.restore();
}
