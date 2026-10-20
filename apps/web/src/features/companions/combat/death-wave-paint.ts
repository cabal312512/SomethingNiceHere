import type { CombatWave } from './model';
import { paintElectricImpact } from './electric-impact-paint';
import { clamp, tau } from './paint-primitives';
/** A reactor flash opens into a blue compression front, with fine ion fragments along its rim. */
export function paintCalculatorDeathWave(
  ctx: CanvasRenderingContext2D,
  wave: CombatWave,
  now: number,
  width: number,
  height: number,
) {
  const p = clamp((now - wave.start) / wave.duration);
  if (now < wave.start || p >= 1) return;
  paintElectricImpact(ctx, { ...wave, size: 105 }, now);
  const radius = Math.max(1, wave.radius * (1 - (1 - p) ** 3));
  const fade = Math.min(1, (1 - p) * 4);
  ctx.save();
  ctx.translate(wave.x, wave.y);
  const band = ctx.createRadialGradient(
    0,
    0,
    Math.max(0, radius - 65),
    0,
    0,
    radius + 30,
  );
  band.addColorStop(0, '#48a4ff00');
  band.addColorStop(0.42, '#5ab6ff28');
  band.addColorStop(0.7, '#72c9ffcc');
  band.addColorStop(0.82, '#e4faffd9');
  band.addColorStop(1, '#6dbdff00');
  ctx.strokeStyle = band;
  ctx.lineWidth = 90;
  ctx.globalAlpha = fade * 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  for (const [ratio, color, line] of [
    [1, '#66b9ff', 12],
    [1, '#f0feff', 3.2],
    [0.965, '#a4e4ff', 3],
    [0.86, '#5aa9ed', 2],
  ] as const) {
    ctx.globalAlpha = fade * (ratio === 1 ? 0.95 : 0.65);
    ctx.strokeStyle = color;
    ctx.lineWidth = line * (1 - p * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, radius * ratio, 0, tau);
    ctx.stroke();
  }
  // Broken, trailing ion tracks and tiny luminous rectangular facets, rather than a flower shape.
  const count = 36;
  ctx.lineCap = 'round';
  for (let n = 0; n < count; n++) {
    const angle = n * 2.399963;
    const x = Math.cos(angle) * radius,
      y = Math.sin(angle) * radius;
    if (
      x + wave.x < -35 ||
      x + wave.x > width + 35 ||
      y + wave.y < -35 ||
      y + wave.y > height + 35
    )
      continue;
    ctx.globalAlpha = fade * 0.8;
    ctx.strokeStyle = n % 3 ? '#b8efff' : '#68baff';
    ctx.lineWidth = n % 3 ? 1.1 : 2;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      radius * (0.91 + (n % 3) * 0.025),
      angle,
      angle + 0.025 + (1 - p) * 0.04,
    );
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 4);
    ctx.fillStyle = n % 2 ? '#e2fbff' : '#8bd5ff';
    ctx.fillRect(-2, -1.2, 4 + (1 - p) * 3, 2.4);
    ctx.restore();
  }
  ctx.restore();
}
