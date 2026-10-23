import type { CalculatorPulseWave } from './calculator-pulse';

/** Thin wave-etched arcs, micro contacts and fading ion dust; no tiled stamps or stored particles. */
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
  const spacing = Math.max(wave.size * 1.7, wave.radius / 9);
  for (let band = 1; band <= 9; band++) {
    const radius = band * spacing;
    if (radius > wave.radius) break;
    const passed = age - (radius / wave.speed) * 1000;
    if (passed < 0 || passed > 1400) continue;
    const fade =
      Math.sin((Math.min(1, passed / 80) * Math.PI) / 2) *
      (1 - passed / 1400) ** 2;
    const count = 10 + band * 2,
      r = radius + passed * 0.006;
    for (let n = 0; n < count; n++) {
      const a = (n / count) * Math.PI * 2 + band * 0.373;
      const span = 0.013 + (n % 4) * 0.009;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + span);
      ctx.globalAlpha = fade * 0.12;
      ctx.strokeStyle = '#58baff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = fade * 0.65;
      ctx.strokeStyle = n % 3 ? '#b2edff' : '#efffff';
      ctx.lineWidth = 0.75;
      ctx.stroke();
      if (n % 3 === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, r - wave.size * 0.07, a + 0.004, a + span * 0.6);
        ctx.globalAlpha = fade * 0.28;
        ctx.lineWidth = 0.5;
        ctx.stroke();
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r,
          u = wave.size * 0.045;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-u * 2, 0);
        ctx.lineTo(-u * 0.7, 0);
        ctx.lineTo(0, -u * 0.65);
        ctx.lineTo(u, -u * 0.65);
        ctx.globalAlpha = fade * 0.42;
        ctx.strokeStyle = '#9edfff';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(u, -u * 0.65, 1.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const drift = passed * 0.007,
        rr = r + Math.sin(n * 2.399) * drift;
      ctx.globalAlpha = fade * (0.2 + Math.sin(n + passed * 0.006) ** 2 * 0.35);
      ctx.fillStyle = '#c8f5ff';
      ctx.beginPath();
      ctx.arc(
        Math.cos(a + span) * rr,
        Math.sin(a + span) * rr,
        0.65 + (n % 2) * 0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();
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
