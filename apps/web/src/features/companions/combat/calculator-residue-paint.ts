import type { CalculatorPulseWave } from './calculator-pulse';

/** Fixed circuit fragments become visible as the front passes, then discharge locally. No particle history. */
export function paintCalculatorResidue(
  ctx: CanvasRenderingContext2D,
  wave: CalculatorPulseWave,
  now: number,
) {
  if (!wave.final) return;
  const age = now - wave.start;
  ctx.save();
  ctx.translate(wave.x, wave.y);
  ctx.lineCap = 'round';
  const spacing = Math.max(wave.size * 1.35, wave.radius / 11);
  for (let band = 1; band <= 11; band++) {
    const radius = band * spacing;
    if (radius > wave.radius) break;
    const passed = age - (radius / wave.speed) * 1000;
    if (passed < 0 || passed > 1400) continue;
    const fade = (1 - passed / 1400) ** 2 * Math.min(1, passed / 55);
    const count = Math.min(56, 12 + band * 4);
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * Math.PI * 2 + band * 0.317;
      const u = wave.size * (0.075 + (n % 3) * 0.025);
      ctx.save();
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.rotate(angle + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-u * 2.4, u);
      ctx.lineTo(-u, u);
      ctx.lineTo(0, -u);
      ctx.lineTo(u * 2, -u);
      ctx.globalAlpha = fade * 0.23;
      ctx.strokeStyle = '#247bff';
      ctx.lineWidth = u * 1.4;
      ctx.stroke();
      ctx.globalAlpha = fade * (0.5 + Math.sin(passed * 0.018 + n) ** 2 * 0.45);
      ctx.strokeStyle = '#c6ffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#65cdff';
      ctx.strokeRect(u * 2, -u * 1.35, u * 0.7, u * 0.7);
      ctx.fillStyle = '#e4ffff';
      ctx.fillRect(-u * 2.6, u * 0.65, u * 0.7, u * 0.7);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Broken lightning and paired ion fronts distinguish the final discharge from earlier pulses. */
export function paintCalculatorFinalRim(
  ctx: CanvasRenderingContext2D,
  radius: number,
  size: number,
  age: number,
  fade: number,
) {
  ctx.save();
  const width = size * 0.13;
  ctx.globalAlpha = fade * 0.7;
  ctx.strokeStyle = '#9aeaff';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, radius - size * 0.42), 0, Math.PI * 2);
  ctx.stroke();
  for (let n = 0; n < 40; n++) {
    const a = (n * Math.PI) / 20 + Math.floor(age / 70) * 0.017;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const t = a + k * 0.014;
      const r = Math.max(
        1,
        radius +
          Math.sin(k * 2.7 + n * 8.1 + Math.floor(age / 55)) * size * 0.19,
      );
      const x = Math.cos(t) * r,
        y = Math.sin(t) * r;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.globalAlpha = fade * 0.3;
    ctx.lineWidth = width * 1.6;
    ctx.strokeStyle = '#348bff';
    ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#e2ffff';
    ctx.stroke();
  }
  ctx.restore();
}
