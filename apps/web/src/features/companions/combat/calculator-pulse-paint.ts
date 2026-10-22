import { calculatorPulseAttributes } from '@snh/contracts/entity-attributes';
import type { CalculatorPulses } from './calculator-pulse';
import { clamp, tau } from './paint-primitives';
import {
  paintCalculatorResidue,
  paintCalculatorFinalRim,
} from './calculator-residue-paint';

const digits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
const segments = [
  [0, -3, 3, 0.6],
  [2.7, -2.7, 0.6, 2.6],
  [2.7, 0.2, 0.6, 2.6],
  [0, 2.7, 3, 0.6],
  [-0.3, 0.2, 0.6, 2.6],
  [-0.3, -2.7, 0.6, 2.6],
  [0, -0.3, 3, 0.6],
];
function digit(ctx: CanvasRenderingContext2D, value: number, unit: number) {
  const mask = digits[value % 10]!;
  for (let n = 0; n < segments.length; n++)
    if (mask & (1 << n)) {
      const [x, y, w, h] = segments[n]!;
      ctx.fillRect(x! * unit, y! * unit, w! * unit, h! * unit);
    }
}
function smoothFade(n: number) {
  const p = clamp(n);
  return p * p * (3 - 2 * p);
}

/** LCD digits, etched circuit lanes and angular data packets belong only to calculator pulses. */
export function paintCalculatorPulses(
  ctx: CanvasRenderingContext2D,
  pulses: CalculatorPulses,
  now: number,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cast of pulses.casts)
    if (!cast.emitted) {
      const p = clamp((now - cast.start) / calculatorPulseAttributes.charge),
        r = cast.size * (0.65 + p * 0.22);
      ctx.save();
      ctx.translate(cast.x, cast.y);
      ctx.globalAlpha = p * 0.8;
      ctx.strokeStyle = '#b5ebff';
      ctx.lineWidth = 1.4;
      for (let n = 0; n < 4; n++) {
        ctx.save();
        ctx.rotate((n * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(-r * 0.35, -r);
        ctx.lineTo(-r, -r);
        ctx.lineTo(-r, -r * 0.35);
        ctx.stroke();
        ctx.globalAlpha = p * 0.6;
        ctx.fillStyle = '#91d9ff';
        ctx.fillRect(-r * 0.14, -r * 1.15, r * 0.28, r * 0.06);
        ctx.restore();
      }
      ctx.restore();
    }
  for (const wave of pulses.waves) {
    if (wave.stopped === undefined) paintCalculatorResidue(ctx, wave, now);
    const age = Math.max(0, (wave.stopped ?? now) - wave.start),
      travel = (wave.radius / wave.speed) * 1000,
      tail = clamp((age - travel) / calculatorPulseAttributes.fade),
      radius =
        Math.max(1, Math.min(wave.radius, (age / 1000) * wave.speed)) +
        wave.size * tail * 0.35,
      fade =
        smoothFade(age / 100) *
        smoothFade(
          (Math.min(
            wave.end,
            wave.start + travel + calculatorPulseAttributes.fade,
          ) -
            now) /
            (wave.stopped === undefined ? calculatorPulseAttributes.fade : 350),
        ),
      strength = wave.final ? 1.2 : 0.5 + wave.index * 0.08,
      width = wave.size * (0.14 + wave.index * 0.026) * (1 + tail * 0.6);
    if (fade <= 0) continue;
    ctx.save();
    ctx.translate(wave.x, wave.y);
    if (wave.final) paintCalculatorFinalRim(ctx, radius, wave.size, age, fade);
    const glow = ctx.createRadialGradient(
      0,
      0,
      Math.max(0, radius - width * 3),
      0,
      0,
      radius + width * 2.5,
    );
    glow.addColorStop(0, '#4387ff00');
    glow.addColorStop(0.4, '#459bff32');
    glow.addColorStop(0.62, '#a0edff90');
    glow.addColorStop(1, '#6fbcff00');
    ctx.globalAlpha = fade * strength;
    ctx.fillStyle = glow;
    ctx.fillRect(
      -radius - width * 2.5,
      -radius - width * 2.5,
      radius * 2 + width * 5,
      radius * 2 + width * 5,
    );
    // The leading rim stays continuous; its stepped etched lanes and gaps carry the circuit motif.
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, tau);
    for (const [line, alpha, color] of [
      [width * 1.5, 0.2, '#3a87ff'],
      [width * 0.4, 0.8, '#71ceff'],
      [1.3 + wave.index * 0.12, 0.98, '#e3ffff'],
    ] as const) {
      ctx.globalAlpha = fade * alpha * strength;
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.stroke();
    }
    const sectors = 8 + wave.index,
      sector = tau / sectors;
    for (let n = 0; n < sectors; n++) {
      const a = n * sector + wave.index * 0.23,
        from = a + sector * 0.12,
        to = a + sector * 0.85,
        inner = Math.max(1, radius - width * 1.15),
        outer = Math.max(1, radius - width * 0.3);
      ctx.globalAlpha = fade * (0.45 + wave.index * 0.05);
      ctx.strokeStyle = n % 3 ? '#94deff' : '#d1f9ff';
      ctx.lineWidth = 0.8 + wave.index * 0.13;
      ctx.beginPath();
      ctx.arc(0, 0, inner, from, to);
      ctx.lineTo(Math.cos(to) * outer, Math.sin(to) * outer);
      ctx.arc(0, 0, outer, to, to + sector * 0.06);
      ctx.stroke();
      for (let tick = 0; tick < 3; tick++) {
        const angle = from + ((to - from) * (tick + 1)) / 4;
        ctx.beginPath();
        ctx.moveTo(
          Math.cos(angle) * (inner - width * 0.18),
          Math.sin(angle) * (inner - width * 0.18),
        );
        ctx.lineTo(
          Math.cos(angle) * (inner + width * 0.22),
          Math.sin(angle) * (inner + width * 0.22),
        );
        ctx.stroke();
      }
      const packetAngle =
        a + sector * (((age * 0.0006 + n * 0.173) % 0.7) + 0.15);
      ctx.save();
      ctx.translate(
        Math.cos(packetAngle) * radius,
        Math.sin(packetAngle) * radius,
      );
      ctx.rotate(packetAngle);
      ctx.globalAlpha = fade * 0.83;
      ctx.fillStyle = n % 3 ? '#c4efff' : '#edfaff';
      ctx.fillRect(-width * 0.32, -1, width * 0.7, 2.2);
      ctx.restore();
      if (radius > wave.size * 1.2 && n % 2 === 0) {
        ctx.save();
        ctx.rotate(a + sector * 0.52);
        ctx.translate(Math.max(1, radius - width * 2), 0);
        ctx.rotate(Math.PI / 2);
        ctx.globalAlpha = fade * strength * 0.65;
        ctx.fillStyle = '#bbebff';
        digit(
          ctx,
          n + wave.index + Math.floor(age / 220),
          Math.max(1, wave.size * 0.025),
        );
        ctx.restore();
      }
    }
    const specks = 24 + wave.index * 8;
    for (let n = 0; n < specks; n++) {
      const a = n * 2.399 + wave.index,
        r =
          radius -
          width * (0.5 + (n % 4) * 0.43) +
          tail * wave.size * (n % 3) * 0.1;
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 4);
      ctx.globalAlpha =
        fade * (0.26 + Math.sin(age * 0.008 + n * 4.1) ** 2 * 0.5);
      ctx.fillStyle = n % 3 ? '#7acfff' : '#d3f7ff';
      const u = wave.size * (0.022 + (n % 3) * 0.011);
      ctx.fillRect(-u, -u, u * 2, u * 2);
      ctx.restore();
    }
    // Every element uses the same eased tail, so digits and packets cannot outlive the fading wave.
    ctx.restore();
  }
  ctx.restore();
}
