import type { CombatPoint } from './model';

export const tau = Math.PI * 2;
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function tint(
  from: readonly number[],
  to: readonly number[],
  progress: number,
) {
  return `rgb(${from.map((channel, i) => Math.round(channel + (to[i]! - channel) * progress)).join(' ')})`;
}
export function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, tau);
  ctx.fill();
}
export function star(
  ctx: CanvasRenderingContext2D,
  radius: number,
  rotation = 0,
) {
  ctx.beginPath();
  for (let n = 0; n < 10; n++) {
    const a = rotation - Math.PI / 2 + (n * Math.PI) / 5,
      r = radius * (n % 2 ? 0.44 : 1);
    if (!n) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
export function drop(ctx: CanvasRenderingContext2D, radius: number) {
  ctx.beginPath();
  ctx.moveTo(-radius * 2.1, 0);
  ctx.bezierCurveTo(-radius * 0.4, -radius, radius, -radius, radius, 0);
  ctx.bezierCurveTo(radius, radius, -radius * 0.4, radius, -radius * 2.1, 0);
  ctx.closePath();
}
export function ribbon(
  ctx: CanvasRenderingContext2D,
  points: readonly CombatPoint[],
  color: string,
  width: number,
  alpha: number,
  from = 0,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (let n = from + 1; n < points.length; n++) {
    ctx.globalAlpha = (alpha * (n - from)) / (points.length - from);
    ctx.beginPath();
    ctx.moveTo(points[n - 1]!.x, points[n - 1]!.y);
    ctx.lineTo(points[n]!.x, points[n]!.y);
    ctx.stroke();
  }
}
