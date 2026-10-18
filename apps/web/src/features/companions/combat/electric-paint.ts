/** A compact fork of electric light, shared by impacts and interaction particles. */
export function paintElectricSpark(
  ctx: CanvasRenderingContext2D,
  size: number,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const alpha = ctx.globalAlpha;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(-size * 0.45, -size * 0.25);
  ctx.lineTo(-size * 0.12, size * 0.16);
  ctx.lineTo(size * 0.32, -size * 0.22);
  ctx.lineTo(size, 0);
  for (const [width, color, opacity] of [
    [9, '#2949ca', 0.35],
    [3.5, '#3476e7', 1],
    [1, '#dcfaff', 1],
  ] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * opacity;
    ctx.stroke();
  }
  ctx.restore();
}
