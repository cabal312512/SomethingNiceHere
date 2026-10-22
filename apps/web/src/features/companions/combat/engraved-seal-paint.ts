import { clamp, tau, star, dot } from './paint-primitives';
type SealPose = {
  x: number;
  y: number;
  size: number;
  start: number;
  end: number;
};
/** Eight matching etched panels, open joints, graduations and restrained cardinal jewels. */
export function paintEngravedSeal(
  ctx: CanvasRenderingContext2D,
  seal: SealPose,
  now: number,
) {
  const age = now - seal.start,
    fade = Math.min(clamp(age / 260), clamp((seal.end - now) / 350)),
    r = seal.size * 1.05 * (0.9 + clamp(age / 300) * 0.1);
  if (fade <= 0) return;
  ctx.save();
  ctx.translate(seal.x, seal.y);
  ctx.rotate(age * (seal.size > 180 ? -0.00009 : 0.00013));
  const light = ctx.createRadialGradient(0, 0, r * 0.84, 0, 0, r * 1.15);
  light.addColorStop(0, '#8cffdf00');
  light.addColorStop(0.36, '#94ffe34b');
  light.addColorStop(0.57, '#c6fff557');
  light.addColorStop(1, '#9bffde00');
  ctx.globalAlpha = fade * (0.8 + Math.sin(age * 0.004) * 0.12);
  ctx.fillStyle = light;
  ctx.fillRect(-r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
  const sector = tau / 8;
  for (let n = 0; n < 8; n++) {
    const from = n * sector + 0.09,
      to = (n + 1) * sector - 0.09;
    ctx.globalAlpha = fade * 0.12;
    ctx.fillStyle = '#b5ffe8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.015, from, to);
    ctx.lineTo(Math.cos(to) * r * 0.94, Math.sin(to) * r * 0.94);
    ctx.arc(0, 0, r * 0.94, to, from, true);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = fade * 0.42;
    ctx.strokeStyle = '#3e9c86';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.015, from, to);
    ctx.stroke();
    ctx.globalAlpha = fade * 0.95;
    ctx.strokeStyle = '#e0fff3';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#9aefd5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, from, to);
    ctx.stroke();
    for (const a of [from, to]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
      ctx.lineTo(Math.cos(a) * r * 1.015, Math.sin(a) * r * 1.015);
      ctx.stroke();
    }
    for (let tick = 0; tick < 7; tick++) {
      const a = from + ((to - from) * (tick + 1)) / 8,
        inner = r * (tick === 3 ? 0.945 : 0.968);
      ctx.globalAlpha = fade * (tick === 3 ? 0.95 : 0.58);
      ctx.strokeStyle = tick === 3 ? '#fff2c9' : '#b8ffe7';
      ctx.lineWidth = tick === 3 ? 1.2 : 0.75;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * r * 0.995, Math.sin(a) * r * 0.995);
      ctx.stroke();
    }
    ctx.save();
    ctx.rotate(n * sector + sector / 2);
    ctx.translate(r * 0.885, 0);
    const u = Math.max(2, r * 0.018);
    ctx.globalAlpha = fade * 0.86;
    ctx.strokeStyle = '#c2ffdf';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-u * 1.5, 0);
    ctx.lineTo(0, -u * 1.8);
    ctx.lineTo(u * 1.5, 0);
    ctx.lineTo(0, u * 1.8);
    ctx.closePath();
    if (n % 2) {
      ctx.moveTo(-u * 2.4, 0);
      ctx.lineTo(u * 2.4, 0);
    } else {
      ctx.moveTo(0, -u * 2.5);
      ctx.lineTo(0, u * 2.5);
    }
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(n * sector);
    ctx.translate(r * 0.98, 0);
    ctx.globalAlpha = fade * 0.16;
    dot(ctx, 0, 0, r * 0.065, '#99ffe0');
    ctx.globalAlpha = fade * 0.95;
    ctx.fillStyle = n % 2 ? '#d3ffec' : '#fff0bf';
    ctx.strokeStyle = '#effff4';
    ctx.lineWidth = 0.8;
    if (n % 2) {
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(0, -5);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
    } else star(ctx, Math.max(3, r * 0.025), -n * sector);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
