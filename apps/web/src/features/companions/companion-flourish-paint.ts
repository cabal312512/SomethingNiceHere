import type { CompanionParticle } from './companion-effects';

function lightStroke(ctx: CanvasRenderingContext2D, width = 1) {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.24;
  ctx.lineWidth = width * 3.4;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width * 1.3;
  ctx.stroke();
}
function mote(ctx: CanvasRenderingContext2D, x: number, y: number, r = 0.8) {
  r *= 1.25;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha *= 0.26;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Only the additional events use these fine light paths and point particles. */
export function paintCompanionFlourish(
  ctx: CanvasRenderingContext2D,
  p: CompanionParticle,
) {
  const detail = p.flourish!,
    s = p.size,
    age = (p.max - p.life) / 1000,
    progress = 1 - p.life / p.max,
    fade =
      detail.kind === 'cloud-flight'
        ? Math.min(1, age / 0.05, p.life / 140)
        : Math.min(1, age / 0.18, p.life / 400);
  ctx.globalAlpha *= Math.max(0, fade);
  ctx.rotate(detail.angle);
  ctx.strokeStyle = p.color;
  ctx.fillStyle = '#fffce4';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (detail.kind) {
    case 'cloud-flight': {
      ctx.fillStyle = '#eeffff';
      ctx.beginPath();
      ctx.moveTo(s * 0.22, -s * 0.05);
      ctx.bezierCurveTo(
        -s * 0.2,
        -s * 0.21,
        -s * 0.62,
        -s * 0.16,
        -s * 1.15,
        0,
      );
      lightStroke(ctx, 1.1);
      ctx.globalAlpha *= 0.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.15);
      ctx.quadraticCurveTo(-s * 0.65, s * 0.3, -s * 1.42, s * 0.18);
      lightStroke(ctx, 0.9);
      ctx.beginPath();
      ctx.arc(-s * 0.5, -s * 0.1, 0.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'water-ribbon': {
      ctx.rotate(Math.sin(age * 3 + detail.phase) * 0.22);
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, s * 0.8);
      ctx.bezierCurveTo(s, s * 0.1, -s, -s * 0.6, s * 0.5, -s * 1.1);
      lightStroke(ctx, 1.15);
      for (let n = 0; n < 3; n++) {
        const t = age * 3 + n * 1.9;
        mote(ctx, Math.sin(t) * s * 0.5, (0.75 - n * 0.65) * s, 0.75);
      }
      break;
    }
    case 'elastic-wave': {
      const radius = s * (1 + progress * 3.5),
        squash = 0.24 + Math.sin(age * 10) * 0.08;
      for (let n = 0; n < 2; n++) {
        ctx.beginPath();
        ctx.ellipse(
          0,
          n * 3,
          radius * (1 + n * 0.3),
          radius * squash,
          0,
          0.1,
          Math.PI - 0.1,
        );
        lightStroke(ctx, 1.05 - n * 0.2);
      }
      mote(ctx, radius * 0.75, 0, 0.9);
      break;
    }
    case 'heat': {
      const sway = Math.sin(age * 6 + detail.phase) * s * 0.45;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, s * 1.2);
      ctx.bezierCurveTo(s * 0.7 + sway, s * 0.1, -s * 0.8, -s, sway, -s * 2.1);
      lightStroke(ctx, 1.1);
      ctx.strokeStyle = '#ffeab1';
      ctx.beginPath();
      ctx.moveTo(s * 0.3, s * 0.3);
      ctx.quadraticCurveTo(-s * 0.3, -s * 0.4, s * 0.5, -s * 1.1);
      lightStroke(ctx, 0.6);
      mote(ctx, sway, -s * 2.1, 1);
      break;
    }
    case 'wind':
      ctx.translate(0, Math.sin(age * 2.5 + detail.phase) * s * 0.16);
      ctx.beginPath();
      ctx.moveTo(-s, s * 0.15);
      ctx.bezierCurveTo(-s * 0.3, -s * 0.3, s * 0.7, s * 0.6, s, 0);
      ctx.bezierCurveTo(
        s * 1.4,
        -s * 0.75,
        s * 0.2,
        -s * 0.8,
        s * 0.35,
        -s * 0.2,
      );
      lightStroke(ctx, 1.05);
      ctx.globalAlpha *= 0.55;
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, s * 0.6);
      ctx.quadraticCurveTo(0, s * 0.35, s * 0.4, s * 0.65);
      lightStroke(ctx, 0.75);
      mote(ctx, -s * 0.8, s * 0.15, 0.7);
      break;
    case 'crystal-glint':
      ctx.rotate(age * 2.2);
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.4);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s * 1.4);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      lightStroke(ctx, 0.9);
      ctx.globalAlpha *= 0.6;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.4);
      ctx.lineTo(0, s * 1.4);
      lightStroke(ctx, 0.55);
      mote(ctx, 0, -s * 1.4, 0.85);
      break;
    case 'wave': {
      const r = s * (0.7 + progress * 0.7);
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.1);
      ctx.bezierCurveTo(-r * 0.5, r * 0.4, r * 0.4, r * 0.4, r * 0.75, 0);
      ctx.bezierCurveTo(
        r * 1.2,
        -r * 0.6,
        r * 0.25,
        -r * 0.65,
        r * 0.45,
        -r * 0.15,
      );
      lightStroke(ctx, 1.2);
      for (let n = 0; n < 4; n++)
        mote(ctx, r * (n / 3 - 0.65), r * (0.1 + Math.sin(n) * 0.16), 0.7);
      break;
    }
    case 'bubble':
      ctx.translate(Math.sin(age * 3 + detail.phase) * s, 0);
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, Math.PI * 2);
      lightStroke(ctx, 0.8);
      ctx.strokeStyle = '#ffffffdf';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.65, Math.PI * 1.03, Math.PI * 1.5);
      lightStroke(ctx, 0.7);
      break;
    case 'pollen':
      ctx.translate(Math.sin(age * 3 + detail.phase) * s * 1.4, 0);
      ctx.fillStyle = p.color;
      mote(ctx, 0, 0, Math.max(0.6, s * 0.28));
      ctx.globalAlpha *= 0.65;
      for (let n = 0; n < 3; n++) {
        const a = age * 1.6 + (n * Math.PI * 2) / 3;
        mote(ctx, Math.cos(a) * s * 1.8, Math.sin(a) * s * 1.2, 0.5);
      }
      break;
    case 'petal-trace':
      ctx.translate(Math.sin(age * 4 + detail.phase) * s * 1.2, 0);
      ctx.rotate(age * 1.4);
      ctx.beginPath();
      ctx.moveTo(-s * 1.4, s * 0.65);
      ctx.bezierCurveTo(
        -s * 0.1,
        -s * 1.4,
        s * 1.6,
        -s * 0.9,
        s * 0.5,
        s * 0.45,
      );
      ctx.bezierCurveTo(
        -s * 0.5,
        s * 1.5,
        -s * 1.1,
        -s * 0.6,
        s * 1.6,
        -s * 0.4,
      );
      lightStroke(ctx, 0.95);
      mote(ctx, s * 1.6, -s * 0.4, 0.8);
      break;
    case 'constellation': {
      const points = [
        [-0.9, 0.4],
        [-0.2, -0.5],
        [0.65, -0.15],
        [1, -0.9],
      ] as const;
      ctx.globalAlpha *= 0.7;
      ctx.beginPath();
      points.forEach(([x, y], n) =>
        n ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s),
      );
      lightStroke(ctx, 0.7);
      ctx.globalAlpha /= 0.7;
      for (const [x, y] of points) mote(ctx, x * s, y * s, 1.05);
      ctx.beginPath();
      ctx.moveTo(-s * 0.2 - 3, -s * 0.5);
      ctx.lineTo(-s * 0.2 + 3, -s * 0.5);
      ctx.moveTo(-s * 0.2, -s * 0.5 - 3);
      ctx.lineTo(-s * 0.2, -s * 0.5 + 3);
      lightStroke(ctx, 0.7);
      break;
    }
    case 'meteor':
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(-s * 2, s * 1.4);
      ctx.quadraticCurveTo(-s, s * 0.8, 0, 0);
      lightStroke(ctx, 1);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.6);
      ctx.lineTo(0, s * 0.6);
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.4, 0);
      lightStroke(ctx, 0.8);
      mote(ctx, 0, 0, 1);
      break;
    case 'firefly':
      ctx.translate(
        Math.sin(age * 3 + detail.phase) * s * 2,
        Math.cos(age * 2 + detail.phase) * s,
      );
      ctx.globalAlpha *= 0.65 + Math.sin(age * 6 + detail.phase) * 0.25;
      ctx.fillStyle = p.color;
      mote(ctx, 0, 0, 1);
      ctx.globalAlpha *= 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.8, 0, Math.PI * 2);
      lightStroke(ctx, 0.65);
      break;
  }
}
