import type { CometDashes, DashStrike } from './dashes';
import { dashTiming } from './dashes';
import { tau, clamp, star, dot } from './paint-primitives';
import type { CombatPoint, CombatBlast } from './model';

function streak(
  ctx: CanvasRenderingContext2D,
  from: CombatPoint,
  to: CombatPoint,
  size: number,
  alpha: number,
  strong: boolean,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    length = Math.hypot(dx, dy);
  if (length < 2) return;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(dy, dx));
  const prism = ctx.createLinearGradient(0, 0, length, 0);
  prism.addColorStop(0, '#b9b9ff00');
  prism.addColorStop(0.35, '#b2d9ff33');
  prism.addColorStop(0.83, '#dbc9ffab');
  prism.addColorStop(1, '#fff1d8e0');
  ctx.fillStyle = prism;
  ctx.globalAlpha = alpha * (strong ? 0.65 : 0.35);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.65, -size * 0.16, length, -size * 0.35);
  ctx.lineTo(length, size * 0.35);
  ctx.quadraticCurveTo(length * 0.55, size * 0.12, 0, 0);
  ctx.fill();
  for (const [offset, width, opacity] of [
    [0, 2.1, 0.9],
    [-0.18, 0.8, 0.6],
    [0.18, 0.8, 0.6],
  ] as const) {
    ctx.strokeStyle = prism;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha * opacity;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, size * offset);
    ctx.stroke();
  }
  ctx.restore();
}
export function paintCombatReticle(
  ctx: CanvasRenderingContext2D,
  dash: Pick<DashStrike, 'size' | 'lock' | 'start'>,
  now: number,
  reduced: boolean,
  theme: 'violet' | 'red' = 'violet',
) {
  const red = theme === 'red';
  const fade = clamp((now - dash.start) / 140),
    radius = dash.size * 0.68;
  ctx.save();
  ctx.translate(dash.lock.x, dash.lock.y);
  ctx.globalAlpha = fade;
  ctx.shadowColor = red ? '#ff325d' : '#a477ff';
  ctx.shadowBlur = reduced ? 0 : 9;
  const gloss = ctx.createLinearGradient(-radius, -radius, radius, radius);
  gloss.addColorStop(0, red ? '#ffe7e8' : '#f1deff');
  gloss.addColorStop(0.23, red ? '#ff7484' : '#c39aff');
  gloss.addColorStop(0.5, red ? '#ed244d' : '#9c60e8');
  gloss.addColorStop(0.72, red ? '#ffa6ac' : '#cdacff');
  gloss.addColorStop(1, red ? '#d92b4d' : '#8e55da');
  ctx.strokeStyle = gloss;
  const line = Math.max(red ? 1.3 : 2.8, dash.size * 0.065);
  ctx.lineWidth = line;
  // Fixed circular sight and four cardinal crosshair arms.
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  for (let n = 0; n < 4; n++) {
    const angle = (n * Math.PI) / 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(radius * 0.48, 0);
    ctx.lineTo(radius * 1.3, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  // A fine raised edge and a restrained moving reflection give the sight gloss.
  ctx.globalAlpha = fade * 0.8;
  ctx.strokeStyle = '#f7ecff';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, radius - line * 0.22, Math.PI * 1.03, Math.PI * 1.6);
  ctx.stroke();
  if (!reduced) {
    const reflection =
      -Math.PI * 0.9 + Math.sin((now - dash.start) * 0.00065) * 0.3;
    ctx.globalAlpha = fade * 0.9;
    ctx.lineWidth = line * 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, radius, reflection, reflection + 0.3);
    ctx.stroke();
  }
  ctx.globalAlpha = fade * 0.7;
  ctx.lineWidth = 0.75;
  for (let n = 0; n < 4; n++) {
    ctx.save();
    ctx.rotate((n * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(radius * 0.62, -line * 0.22);
    ctx.lineTo(radius * 1.23, -line * 0.22);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = fade * 0.65;
  ctx.strokeStyle = red ? '#ffb3bc' : '#dcc4ff';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.85, 0, tau);
  ctx.stroke();
  ctx.globalAlpha = fade * 0.9;
  ctx.strokeStyle = red ? '#ff5674' : '#b082ed';
  ctx.lineWidth = Math.max(1, dash.size * 0.022);
  for (let n = 0; n < 8; n++) {
    const angle = ((n + 0.5) * tau) / 8;
    ctx.beginPath();
    ctx.moveTo(
      Math.cos(angle) * radius * 1.07,
      Math.sin(angle) * radius * 1.07,
    );
    ctx.lineTo(
      Math.cos(angle) * radius * 1.16,
      Math.sin(angle) * radius * 1.16,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = fade;
  dot(
    ctx,
    0,
    0,
    Math.max(red ? 1 : 2, dash.size * 0.04),
    red ? '#ff315b' : '#b17cf6',
  );
  ctx.restore();
}
export function paintCometDashes(
  ctx: CanvasRenderingContext2D,
  dashes: CometDashes,
  now: number,
  reduced: boolean,
  foreground = ctx,
) {
  for (const trace of dashes.traces)
    streak(
      ctx,
      trace.from,
      trace.to,
      trace.size,
      clamp(1 - (now - trace.start) / 240) * 0.7,
      trace.combo,
    );
  for (const dash of dashes.active) {
    if (dash.combo && dash.phase !== 'finish')
      paintCombatReticle(foreground, dash, now, reduced);
    if (dash.phase === 'flight')
      streak(ctx, dash.from, dash, dash.size, 1, dash.combo);
    if (!dash.combo) continue;
    const charge = clamp((now - dash.start) / dashTiming.charge);
    const fade =
      dash.phase === 'finish'
        ? clamp(1 - (now - dash.phaseAt) / dashTiming.finish)
        : 1;
    const glow = ctx.createRadialGradient(
      dash.x,
      dash.y,
      dash.size * 0.2,
      dash.x,
      dash.y,
      dash.size * 1.5,
    );
    glow.addColorStop(0, '#fff8db88');
    glow.addColorStop(0.25, '#e9dcffa6');
    glow.addColorStop(0.55, '#bcbcff44');
    glow.addColorStop(1, '#c7dfff00');
    ctx.save();
    ctx.globalAlpha = fade * (0.35 + charge * 0.65);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(dash.x, dash.y, dash.size * 1.5, 0, tau);
    ctx.fill();
    for (let n = 0; n < (reduced ? 3 : 8); n++) {
      const angle = n * 2.399 + now * 0.001;
      const r = dash.size * (0.65 + ((now * 0.0018 + n / 8) % 1) * 0.65);
      ctx.save();
      ctx.translate(dash.x + Math.cos(angle) * r, dash.y + Math.sin(angle) * r);
      ctx.fillStyle = n % 3 ? '#eee7ff' : '#fff0bb';
      if (n % 3 === 0) {
        star(ctx, dash.size * 0.06, angle);
        ctx.fill();
      } else dot(ctx, 0, 0, 1.2, '#edecff');
      ctx.restore();
    }
    ctx.restore();
  }
}

export function paintDashImpact(
  ctx: CanvasRenderingContext2D,
  blast: CombatBlast,
  progress: number,
  reduced: boolean,
) {
  const fade = 1 - progress,
    radius = blast.radius * (0.18 + 0.82 * (1 - fade ** 3));
  ctx.save();
  ctx.translate(blast.x, blast.y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, '#fff7d5c0');
  glow.addColorStop(0.2, '#e8e0ff66');
  glow.addColorStop(1, '#b8cfff00');
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.fill();
  for (const [scale, color, width] of [
    [1, '#d8cbff', 2.8],
    [0.72, '#fff1c4', 1.2],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * fade + 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, radius * scale, 0, tau);
    ctx.stroke();
  }
  if (progress < 0.45) {
    ctx.globalAlpha = clamp(1 - progress / 0.45);
    ctx.fillStyle = '#fff6d4';
    star(ctx, blast.radius * (0.19 + progress * 0.3), progress * 0.5);
    ctx.fill();
  }
  for (let n = 0; n < (reduced ? 4 : 12); n++) {
    const a = n * 2.399,
      r = radius * (0.7 + (n % 3) * 0.14);
    ctx.globalAlpha = fade * 0.9;
    ctx.strokeStyle = n % 3 ? '#e8deff' : '#fff2c1';
    ctx.lineWidth = n % 3 ? 0.9 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
    dot(ctx, Math.cos(a) * r, Math.sin(a) * r, n % 3 ? 1.2 : 2, '#fff9e8');
  }
  ctx.restore();
}
