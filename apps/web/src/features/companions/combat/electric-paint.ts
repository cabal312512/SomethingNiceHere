const sparkStrokes = [
  [4, '#8ac8f5', 0.24],
  [1.6, '#86c4f5', 1],
  [0.55, '#effcff', 1],
] as const;

/** Fine charge fragments; line weight follows the particle rather than filling it. */
export function paintElectricSpark(
  ctx: CanvasRenderingContext2D,
  size: number,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const alpha = ctx.globalAlpha,
    unit = Math.max(0.4, Math.min(1.5, size / 5));
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(-size * 0.45, -size * 0.25);
  ctx.lineTo(-size * 0.12, size * 0.16);
  ctx.lineTo(size * 0.32, -size * 0.22);
  ctx.lineTo(size, 0);
  ctx.moveTo(-size * 0.45, -size * 0.25);
  ctx.lineTo(-size * 0.35, -size * 0.57);
  ctx.lineTo(-size * 0.06, -size * 0.51);
  for (const [width, color, opacity] of sparkStrokes) {
    ctx.lineWidth = width * unit;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * opacity;
    ctx.stroke();
  }
  ctx.restore();
}
