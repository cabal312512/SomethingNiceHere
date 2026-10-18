import type { CombatRay } from './model';
import { clamp, dot } from './paint-primitives';

const curls = Array.from({ length: 13 }, (_, n) => Math.sin(n * 4.17));
const motes = Array.from({ length: 56 }, (_, n) => {
  const spread = Math.sin(n * 13.7) * 0.57;
  return { spread, slope: Math.tan(spread), phase: n * 0.618 };
});

export function paintFlameBreath(
  ctx: CanvasRenderingContext2D,
  shot: CombatRay,
  now: number,
  reduced: boolean,
) {
  const age = now - shot.start,
    fade = Math.min(clamp(age / 120), clamp((shot.duration - age) / 220));
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(shot.angle);
  // A soft envelope joins the tongues without turning the breath into a solid triangle.
  const envelope = ctx.createRadialGradient(
    shot.range * 0.35,
    0,
    shot.size * 0.1,
    shot.range * 0.52,
    0,
    shot.range * 0.65,
  );
  envelope.addColorStop(0, '#ffe09b45');
  envelope.addColorStop(0.55, '#ff9e332e');
  envelope.addColorStop(1, '#ff703b00');
  ctx.save();
  ctx.scale(1, 0.63);
  ctx.globalAlpha = fade;
  ctx.fillStyle = envelope;
  ctx.beginPath();
  ctx.ellipse(
    shot.range * 0.52,
    0,
    shot.range * 0.65,
    shot.range * 0.65,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
  // Expanding curls are offset in time, giving a continuous volume of moving hot air.
  for (let n = 0; n < (reduced ? 5 : 13); n++) {
    const p = (age * 0.0021 + n * 0.618) % 1;
    const side = curls[n]!,
      r = shot.size * (0.11 + p * 0.42);
    const x = shot.size * 0.4 + p * shot.range,
      y = side * p * shot.range * 0.44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * 0.55 + p * 0.4);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
    glow.addColorStop(0, '#ffd56d80');
    glow.addColorStop(0.45, n % 2 ? '#ff9d3f66' : '#ff704c55');
    glow.addColorStop(1, '#ff8a3d00');
    ctx.globalAlpha = fade * Math.sin(p * Math.PI) * 0.8;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe7ad';
    ctx.lineWidth = 0.7 + (1 - p) * 0.6;
    ctx.beginPath();
    ctx.moveTo(-r * 1.6, r * 0.2);
    ctx.bezierCurveTo(
      -r * 0.4,
      -r * 0.7,
      r * 1.2,
      -r * 0.65,
      r * 0.75,
      r * 0.15,
    );
    ctx.stroke();
    ctx.restore();
  }
  const count = reduced ? 20 : 56;
  for (let n = 0; n < count; n++) {
    const mote = motes[n]!;
    const p = (age * 0.0028 + mote.phase) % 1;
    const spread = mote.spread;
    const x = shot.size * 0.3 + p * shot.range,
      y = mote.slope * p * shot.range;
    const size = shot.size * (0.045 + p * 0.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spread);
    ctx.globalAlpha = fade * Math.sin(Math.PI * p) * (n % 3 ? 0.65 : 0.9);
    if (n % 3 === 0) {
      ctx.strokeStyle = '#ffedbb';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-size * 2.5, 0);
      ctx.lineTo(size * 0.5, 0);
      ctx.stroke();
      dot(ctx, size * 0.5, 0, 0.8 + p, '#fff3c3');
      ctx.restore();
      continue;
    }
    const fill = ctx.createLinearGradient(-size * 2.5, 0, size, 0);
    fill.addColorStop(0, '#fff4c600');
    fill.addColorStop(0.5, n % 2 ? '#ff8f24' : '#ff603c');
    fill.addColorStop(1, '#ffdc61');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-size * 2.6, 0);
    ctx.bezierCurveTo(
      -size * 0.3,
      -size,
      -size * 0.4,
      -size * 0.3,
      size * 1.4,
      -size * 0.25,
    );
    ctx.quadraticCurveTo(size * 0.3, size * 0.95, -size * 2.6, 0);
    ctx.fill();
    ctx.restore();
  }
  // Narrow curling tongues give the breath a hot core, without a solid cone.
  for (let n = 0; n < (reduced ? 3 : 7); n++) {
    const side = n - (reduced ? 1 : 3),
      length = shot.range * (0.62 + Math.sin(age * 0.019 + n * 2.2) * 0.11),
      tip = side * shot.range * 0.12,
      thick = shot.size * (0.14 + (n % 2) * 0.05);
    const fill = ctx.createLinearGradient(shot.size * 0.35, 0, length, tip);
    fill.addColorStop(0, '#fff7d5');
    fill.addColorStop(0.38, '#ffa51f');
    fill.addColorStop(0.76, '#ff6940db');
    fill.addColorStop(1, '#ff783900');
    ctx.fillStyle = fill;
    ctx.globalAlpha = fade * (Math.abs(side) > 1 ? 0.46 : 0.8);
    ctx.beginPath();
    ctx.moveTo(shot.size * 0.4, -thick * 0.3);
    ctx.bezierCurveTo(
      length * 0.3,
      tip * 0.1 - thick,
      length * 0.7,
      tip + thick,
      length,
      tip - thick * 0.8,
    );
    ctx.bezierCurveTo(
      length * 0.76,
      tip + thick * 1.5,
      length * 0.45,
      tip - thick * 0.6,
      shot.size * 0.4,
      thick * 0.3,
    );
    ctx.fill();
  }
  ctx.globalAlpha = fade * 0.85;
  dot(ctx, shot.size * 0.48, 0, shot.size * 0.055, '#fff8d8');
  ctx.restore();
}
