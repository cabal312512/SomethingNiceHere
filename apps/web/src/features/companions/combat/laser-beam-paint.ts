import { tint } from './paint-primitives';

/** Shared comet beam: violet-to-aqua prism, broad glow, bright body and white hot core. Local +X. */
export function paintCometLaserBeam(
  ctx: CanvasRenderingContext2D,
  length: number,
  size: number,
  age: number,
  powerUp: number,
  power: number,
  fade: number,
  from = size * 0.4,
) {
  const prism = ctx.createLinearGradient(0, 0, Math.max(1, length), 0);
  prism.addColorStop(0, tint([216, 186, 255], [178, 255, 244], powerUp));
  prism.addColorStop(0.35, tint([175, 186, 255], [135, 231, 245], powerUp));
  prism.addColorStop(0.7, tint([231, 220, 255], [222, 255, 246], powerUp));
  prism.addColorStop(1, '#fff0dc');
  for (const [lineWidth, color, alpha] of [
    [32, tint([187, 167, 255], [159, 239, 233], powerUp), 0.17],
    [14, '#c6ccff', 0.78],
    [4.5, '#fffdf0', 0.98],
  ] as const) {
    ctx.lineWidth = lineWidth * (size / 50) * power;
    ctx.strokeStyle = lineWidth === 14 ? prism : color;
    ctx.globalAlpha = alpha * fade;
    ctx.beginPath();
    ctx.moveTo(from, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
  }
  for (let n = 0; n < 16; n++) {
    const x = (age * 2.8 + n * 79) % Math.max(1, length),
      side = n % 2 ? -1 : 1;
    ctx.globalAlpha = fade * 0.55;
    ctx.strokeStyle = n % 3 ? '#e4ddff' : '#fff0ae';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, side * 5);
    ctx.lineTo(x + 16, side * 3);
    ctx.stroke();
  }
}
