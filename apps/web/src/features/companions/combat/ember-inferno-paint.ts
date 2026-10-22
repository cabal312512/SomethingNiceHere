import type { EmberInfernos } from './ember-inferno';
import { infernoTiming } from './ember-inferno';
import { clamp, dot } from './paint-primitives';
import { paintFocusedFireImpact } from './flame-impact-paint';

/** One thin, continuous fire tongue; the surrounding pressure is carried by bounded advected sparks. */
export function paintEmberInfernos(
  ctx: CanvasRenderingContext2D,
  infernos: EmberInfernos,
  now: number,
  foreground: CanvasRenderingContext2D,
) {
  for (const state of infernos.active) {
    if (now >= state.end) continue;
    const age = now - (state.ignited ?? state.start),
      fade =
        state.phase === 'ending'
          ? clamp((state.end - now) / infernoTiming.fade)
          : clamp(age / 140);
    if (state.phase === 'approach') {
      ctx.save();
      for (let n = 0; n < 12; n++) {
        ctx.globalAlpha = (1 - n / 12) * 0.65;
        dot(
          ctx,
          state.x + state.side.x * n * state.size * 0.13,
          state.y + state.side.y * n * state.size * 0.13,
          state.size * (0.045 + (1 - n / 12) * 0.04),
          n % 3 ? '#ffbe65' : '#fff1ba',
        );
      }
      ctx.restore();
      continue;
    }
    const start = state.size * 0.38,
      length = Math.max(1, state.length - start),
      width = state.size * (0.046 + Math.sin(now * 0.035) * 0.007);
    foreground.save();
    foreground.translate(state.x, state.y);
    foreground.rotate(state.angle);
    foreground.translate(start, 0);
    const heat = foreground.createLinearGradient(0, 0, length, 0);
    heat.addColorStop(0, '#fff9dc');
    heat.addColorStop(0.23, '#fff0a7');
    heat.addColorStop(0.68, '#ffd064');
    heat.addColorStop(1, '#ff8f4000');
    // The same continuous silhouette supplies the hot core and its local glow.
    const tongue = new Path2D();
    tongue.moveTo(0, -width * 0.45);
    tongue.bezierCurveTo(
      length * 0.21,
      -width * 1.05,
      length * 0.39,
      -width * 0.58,
      length * 0.62,
      -width * 0.45,
    );
    tongue.bezierCurveTo(
      length * 0.83,
      -width * 0.22,
      length * 0.92,
      -width * 0.6,
      length,
      Math.sin(now * 0.043) * width * 0.28,
    );
    tongue.bezierCurveTo(
      length * 0.76,
      width * 0.6,
      length * 0.61,
      width * 0.3,
      length * 0.42,
      width * 0.78,
    );
    tongue.bezierCurveTo(
      length * 0.21,
      width * 1.1,
      length * 0.13,
      width * 0.55,
      0,
      width * 0.45,
    );
    tongue.closePath();
    foreground.globalAlpha = fade;
    foreground.fillStyle = heat;
    foreground.shadowColor = '#ff9b3e';
    foreground.shadowBlur = state.size * 0.12;
    foreground.fill(tongue);
    foreground.shadowBlur = 0;
    foreground.save();
    foreground.scale(1, 0.36);
    foreground.fillStyle = '#fffce5';
    foreground.globalAlpha = fade * 0.82;
    foreground.fill(tongue);
    foreground.restore();
    foreground.lineCap = 'round';
    for (let n = 0; n < 154; n++) {
      const p = (now * (0.0025 + (n % 5) * 0.00032) + n * 0.618) % 1,
        side = Math.sin(n * 9.17),
        x = length * (0.04 + p * 1.14),
        spread = state.size * (0.025 + p * p * 0.18),
        y =
          side * spread + Math.sin(p * 7 + now * 0.014 + n) * state.size * 0.02,
        tail = state.size * (0.055 + (n % 4) * 0.04);
      foreground.globalAlpha =
        fade * Math.sin(p * Math.PI) * (n % 4 ? 0.75 : 0.95);
      foreground.strokeStyle = n % 5 ? '#ffd386' : '#fff8d7';
      foreground.lineWidth = state.size * (0.009 + (n % 3) * 0.006);
      foreground.beginPath();
      foreground.moveTo(x - tail, y - side * state.size * 0.015);
      foreground.quadraticCurveTo(
        x,
        y,
        x + tail * 0.4,
        y + side * state.size * 0.018,
      );
      foreground.stroke();
      if (n % 4 === 0) {
        dot(
          foreground,
          x,
          y,
          state.size * (0.013 + (1 - p) * 0.012),
          n % 3 ? '#ffeab2' : '#ffac50',
        );
      }
    }
    // Sparse curling wisps widen after impact; the flame itself stays a single tight tongue.
    for (let n = 0; n < 16; n++) {
      const p = (now * 0.0019 + n * 0.3819) % 1,
        side = n % 2 ? -1 : 1,
        x = length * (0.38 + p * 0.83),
        y = side * state.size * (0.015 + p * p * 0.27);
      foreground.globalAlpha = fade * Math.sin(p * Math.PI) * 0.38;
      foreground.strokeStyle = n % 3 ? '#ffdb8e' : '#fff5d2';
      foreground.lineWidth = state.size * 0.012;
      foreground.beginPath();
      foreground.moveTo(x - state.size * 0.15, y - side * state.size * 0.03);
      foreground.bezierCurveTo(
        x - state.size * 0.04,
        y - side * state.size * 0.08,
        x,
        y + side * state.size * 0.03,
        x + state.size * 0.09,
        y,
      );
      foreground.stroke();
    }
    paintFocusedFireImpact(
      foreground,
      state.impact - start,
      state.size,
      now,
      fade,
    );
    foreground.restore();
  }
}
