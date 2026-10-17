import { Physics } from './physics.js';
const TAU = Math.PI * 2;
function blend(hex, target, t) {
  const p = parseInt(hex.slice(1), 16),
    q = parseInt(target.slice(1), 16);
  const r = Math.round((p >> 16) + ((q >> 16) - (p >> 16)) * t),
    g = Math.round(
      ((p >> 8) & 255) + (((q >> 8) & 255) - ((p >> 8) & 255)) * t,
    ),
    b = Math.round((p & 255) + ((q & 255) - (p & 255)) * t);
  return `rgb(${r},${g},${b})`;
}
function path(ctx, points, soft = false) {
  ctx.beginPath();
  if (!points.length) return;
  if (soft) {
    const last = points.at(-1),
      first = points[0];
    ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        q = points[(i + 1) % points.length];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
  } else {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++)
      ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
}
export function paintJelly(renderer, ctx, e, time) {
  const soft = e.soft,
    pts = soft.polygon(),
    center = Physics.centroid(pts),
    r = soft.radius;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
  grad.addColorStop(0, blend(e.color, '#FFFFFF', 0.47));
  grad.addColorStop(0.45, e.color);
  grad.addColorStop(1, blend(e.color, '#397C91', 0.35));
  if (!renderer.game.fx.low) {
    ctx.shadowColor = e.color + '60';
    ctx.shadowBlur = 17;
    ctx.shadowOffsetY = 3;
  }
  path(ctx, pts, true);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = blend(e.color, '#FFFFFF', 0.48);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.save();
  path(ctx, pts, true);
  ctx.clip();
  if (e.material === 'clay') {
    ctx.strokeStyle = '#FFFFFF35';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y + i * r * 0.23,
        r * 0.65,
        r * 0.2,
        -0.3,
        0,
        Math.PI,
      );
      ctx.stroke();
    }
  } else if (e.material === 'foam') {
    ctx.fillStyle = '#FFFFFF30';
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      ctx.beginPath();
      ctx.arc(
        center.x + Math.cos(a) * r * 0.65,
        center.y + Math.sin(a) * r * 0.55,
        3 + (i % 3),
        0,
        TAU,
      );
      ctx.fill();
    }
  }
  // 果冻表面的亮斑与小气泡。只有外观，不创建额外刚体。
  ctx.fillStyle = '#FFFFFF59';
  ctx.beginPath();
  ctx.ellipse(
    center.x - r * 0.29,
    minY + (maxY - minY) * 0.23,
    Math.min(r * 0.28, (maxX - minX) * 0.19),
    Math.max(3, r * 0.1),
    -0.35,
    0,
    TAU,
  );
  ctx.fill();
  ctx.fillStyle = '#FFFFFF34';
  ctx.beginPath();
  ctx.arc(
    center.x + r * 0.34,
    center.y + r * 0.42,
    Math.max(3, r * 0.075),
    0,
    TAU,
  );
  ctx.fill();
  ctx.fillStyle = '#FFFFFF22';
  ctx.beginPath();
  ctx.arc(
    center.x - r * 0.4,
    center.y + r * 0.32,
    Math.max(2, r * 0.045),
    0,
    TAU,
  );
  ctx.fill();
  const strain =
    Math.max(0, (maxX - minX) / (r * 2) - 1) +
    Math.max(0, (maxY - minY) / (r * 2) - 1);
  if (r > 13)
    renderer.face(
      ctx,
      center.x,
      center.y,
      Math.min(r * 0.3, 20),
      strain,
      Math.sin(time * 0.95 + e.seed * 10) > 0.996,
    );
  ctx.restore();
  if (e.flash > 0.05) {
    ctx.save();
    ctx.globalAlpha *= e.flash * 0.16;
    ctx.fillStyle = '#FFFFFF';
    path(ctx, pts, true);
    ctx.fill();
    ctx.restore();
  }
}
