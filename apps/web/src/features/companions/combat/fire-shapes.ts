/** A connected flame body with curling, pointed ends; local +X is its direction. */
export function traceFireTongue(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  phase: number,
  root = 0.1,
) {
  const flutter = Math.sin(phase) * width * 0.8,
    curl = Math.cos(phase * 0.73) * width * 0.45;
  ctx.beginPath();
  ctx.moveTo(0, -width * root);
  ctx.bezierCurveTo(
    length * 0.19,
    -width * 0.32,
    length * 0.26,
    -width * 1.12 + curl,
    length * 0.52,
    -width * 0.65 + curl,
  );
  ctx.quadraticCurveTo(
    length * 0.62,
    -width * 0.18 + curl,
    length * 0.66,
    -width * 0.32 + curl,
  );
  ctx.bezierCurveTo(
    length * 0.82,
    -width * 0.65 + curl,
    length * 0.82,
    -width * 0.24,
    length,
    flutter,
  );
  ctx.quadraticCurveTo(
    length * 0.92,
    width * 0.25 + flutter,
    length * 0.75,
    width * 0.55,
  );
  ctx.quadraticCurveTo(
    length * 0.7,
    width * 0.78 - curl,
    length * 0.58,
    width * 0.65 - curl,
  );
  ctx.bezierCurveTo(
    length * 0.64,
    width * 1.16,
    length * 0.48,
    width * 0.82,
    length * 0.3,
    width * 0.48,
  );
  ctx.quadraticCurveTo(length * 0.12, width * 0.11, 0, width * root);
  ctx.closePath();
}
