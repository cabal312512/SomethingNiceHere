// Adapted from the owner-provided puchi-workshop. No platform integration.
import { math, config } from './config.js';
import { Physics } from './physics.js';

const { clamp } = math;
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
function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.game = game;
    this.background = null;
  }
  invalidateBackground() {
    this.background = null;
  }
  makeBackground() {
    const { W, H, dpr } = this.game,
      c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const bg = x.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#EEFFFF10');
    bg.addColorStop(0.6, '#C2EEFA05');
    bg.addColorStop(1, '#B8EEDC1A');
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    // A faint contact edge follows the physics floor without a solid bottom strip.
    const edge = x.createLinearGradient(0, 0, W, 0);
    edge.addColorStop(0, '#FFFFFF00');
    edge.addColorStop(0.08, '#FFFFFF38');
    edge.addColorStop(0.92, '#FFFFFF38');
    edge.addColorStop(1, '#FFFFFF00');
    x.strokeStyle = edge;
    x.beginPath();
    x.moveTo(0, H - 15);
    x.lineTo(W, H - 15);
    x.stroke();
    this.background = c;
  }
  draw(time) {
    const g = this.game,
      ctx = this.ctx,
      { dpr } = g;
    if (!this.background) this.makeBackground();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.background, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    if (g.fx.shake && !g.fx.reduced)
      ctx.translate(
        Math.sin(time * 137) * g.fx.shake,
        Math.cos(time * 173) * g.fx.shake * 0.6,
      );
    this.eggBackdrop?.(ctx, time);
    for (const e of g.entities.values()) {
      const age = g.time - e.born,
        fade = Number.isFinite(e.ttl) ? clamp((e.ttl - age) / 1.2, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      this.currentEntity = e;
      if (e.abduction) {
        const p = g.position(e),
          scale = Math.max(0.02, (1 - e.abduction.progress) ** 1.3);
        ctx.translate(p.x, p.y);
        ctx.rotate(e.abduction.progress * 10);
        ctx.scale(scale, scale);
        ctx.translate(-p.x, -p.y);
      }
      if (e.kind === 'soft') this.jelly(ctx, e, time);
      else this.rigid(ctx, e, time);
      this.texture?.(ctx, e, time);
      ctx.restore();
    }
    this.currentEntity = null;
    this.eggForeground?.(ctx, time);
    if (g.press) this.drawPress?.(ctx, g.press);
    this.tools(ctx, time);
    g.fx.draw(ctx);
    this.grips(ctx);
    ctx.restore();
  }
  rigid(ctx, e, time) {
    const b = e.body,
      g = this.game,
      pts = b.polygon(),
      q = b.aabb;
    if (e.bomb) {
      this.bomb(ctx, e, time);
      return;
    }
    const grad = ctx.createLinearGradient(q.minX, q.minY, q.maxX, q.maxY);
    grad.addColorStop(
      0,
      blend(e.color, '#FFFFFF', e.material === 'glass' ? 0.34 : 0.29),
    );
    grad.addColorStop(0.42, e.color);
    grad.addColorStop(1, blend(e.color, '#1D233A', 0.25));
    path(ctx, pts);
    if (!g.fx.low && e.gen === 0) {
      ctx.shadowColor = e.material === 'glass' ? e.color + '45' : '#277D9540';
      ctx.shadowBlur = e.material === 'glass' ? 11 : 7;
      ctx.shadowOffsetY = e.material === 'glass' ? 0 : 4;
    }
    ctx.fillStyle = grad;
    if (e.material === 'glass') ctx.globalAlpha *= 0.83;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle =
      e.material === 'glass' ? '#F4FFFFC0' : blend(e.color, '#FFFFFF', 0.38);
    ctx.lineWidth = e.gen ? 1 : 1.6;
    ctx.stroke();
    ctx.save();
    path(ctx, pts);
    ctx.clip();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const r = Math.sqrt(b.area),
      lw = b.circle
        ? b.circle * 2
        : Math.max(...b.local.map((p) => p.x)) -
          Math.min(...b.local.map((p) => p.x)),
      lh = b.circle
        ? b.circle * 2
        : Math.max(...b.local.map((p) => p.y)) -
          Math.min(...b.local.map((p) => p.y));
    if (e.material === 'glass') {
      ctx.fillStyle = '#FFFFFF23';
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(-r * 0.3, -r);
      ctx.lineTo(r, r);
      ctx.lineTo(r * 0.3, r);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF70';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-lw * 0.3, -lh * 0.31);
      ctx.lineTo(lw * 0.08, -lh * 0.31);
      ctx.moveTo(-lw * 0.3, -lh * 0.31);
      ctx.lineTo(-lw * 0.3, -lh * 0.06);
      ctx.stroke();
      if (e.gen === 0 && lw > 28) {
        ctx.fillStyle = '#FFFFFFCC';
        star(ctx, lw * 0.2, -lh * 0.18, 3);
      }
    } else if (e.material === 'wood') {
      ctx.strokeStyle = '#442F3928';
      ctx.lineWidth = 1.8;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-lw, i * lh * 0.2);
        ctx.quadraticCurveTo(
          0,
          i * lh * 0.2 + Math.sin(i) * 5,
          lw,
          i * lh * 0.2,
        );
        ctx.stroke();
      }
    } else if (e.material === 'rubber' || e.material === 'superball') {
      ctx.strokeStyle = '#FFFFFF24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, lw * 0.34), 0.1, Math.PI * 1.55);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#FFFFFF38';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-lw * 0.34, lh * 0.26);
      ctx.lineTo(-lw * 0.34, -lh * 0.29);
      ctx.lineTo(lw * 0.27, -lh * 0.29);
      ctx.stroke();
      if (e.detail === 'stud') {
        ctx.fillStyle = '#FFFFFF26';
        ctx.beginPath();
        ctx.arc(0, 0, lw * 0.21, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF28';
        ctx.stroke();
      }
    }
    if (e.detail === 'window') {
      ctx.fillStyle = '#2D4464';
      roundRect(ctx, -lw * 0.19, -lh * 0.27, lw * 0.38, lh * 0.54, 2);
      ctx.fill();
      ctx.fillStyle = '#BCEFFF';
      roundRect(ctx, -lw * 0.16, -lh * 0.25, lw * 0.14, lh * 0.24, 1);
      ctx.fill();
    }
    if (e.detail === 'roof') {
      ctx.strokeStyle = '#453D4A29';
      ctx.lineWidth = 2;
      for (let i = -4; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-lw, i * 9);
        ctx.lineTo(lw, i * 9);
        ctx.stroke();
      }
    }
    if (
      e.gen === 0 &&
      e.seed > 0.6 &&
      b.area > 500 &&
      !e.detail &&
      e.material !== 'glass'
    )
      this.face(ctx, 0, 0, Math.min(lw, lh) * 0.25, 0, false);
    const damage = clamp(1 - e.hp / e.maxHp, 0, 1);
    if (damage > 0.08) {
      ctx.strokeStyle = e.material === 'glass' ? '#EDFFFFCC' : '#3A314E8A';
      ctx.lineWidth = e.material === 'glass' ? 1 : 1.5;
      for (let i = 0; i < Math.ceil(damage * 4); i++) {
        const a = e.seed * TAU + i * 1.9;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * lw * 0.45, Math.sin(a) * lh * 0.45);
        ctx.lineTo(
          Math.cos(a + 0.3) * lw * 0.14,
          Math.sin(a + 0.3) * lh * 0.18,
        );
        ctx.lineTo(
          Math.cos(a - 0.35) * lw * 0.08,
          Math.sin(a - 0.35) * lh * 0.07,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
    if (e.flash > 0.05) {
      ctx.save();
      ctx.globalAlpha *= e.flash * 0.45;
      path(ctx, pts);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
    }
  }
  face(ctx, x, y, r, strain = 0, blink = false) {
    const eyeR = clamp(r * 0.22, 2, 5.4),
      space = r * 0.64;
    ctx.fillStyle = '#276978';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        x + d * space,
        y,
        eyeR,
        blink ? 1.3 : eyeR * (1.1 + strain * 0.2),
        0,
        0,
        TAU,
      );
      ctx.fill();
      if (!blink && eyeR > 2.5) {
        ctx.fillStyle = '#FFFFFFD0';
        ctx.beginPath();
        ctx.arc(x + d * space - 1, y - 1.5, 1, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#276978';
      }
    }
    ctx.lineWidth = Math.max(1.4, r * 0.13);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#276978';
    ctx.beginPath();
    if (strain > 0.5) {
      ctx.ellipse(x, y + r * 0.6, r * 0.18, r * 0.25, 0, 0, TAU);
      ctx.stroke();
    } else {
      ctx.moveTo(x - r * 0.23, y + r * 0.42);
      ctx.quadraticCurveTo(x, y + r * 0.68, x + r * 0.23, y + r * 0.42);
      ctx.stroke();
    }
    ctx.fillStyle = '#FF70996B';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        x + d * r * 1.03,
        y + r * 0.35,
        r * 0.32,
        r * 0.16,
        0,
        0,
        TAU,
      );
      ctx.fill();
    }
  }
  jelly(ctx, e, time) {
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
    if (!this.game.fx.low) {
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
      this.face(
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
  bomb(ctx, e, time) {
    const b = e.body;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowBlur = this.game.fx.low ? 0 : 15;
    ctx.shadowColor = '#FFAF6544';
    ctx.fillStyle = '#443C64';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#A797D2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFC968';
    roundRect(ctx, -7, -20, 14, 7, 3);
    ctx.fill();
    ctx.strokeStyle = '#FFE8B7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -20);
    ctx.quadraticCurveTo(13, -31, 16, -19);
    ctx.stroke();
    ctx.fillStyle = '#FFE8A5';
    star(ctx, 16, -19, 4 + Math.sin(time * 20) * 1.5);
    ctx.fillStyle = '#FFF0D1';
    ctx.beginPath();
    ctx.moveTo(2, -9);
    ctx.lineTo(-5, 2);
    ctx.lineTo(1, 2);
    ctx.lineTo(-1, 10);
    ctx.lineTo(7, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFBE7766';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      21,
      -Math.PI / 2,
      -Math.PI / 2 + TAU * clamp((e.detonateAt - this.game.time) / 1.45, 0, 1),
    );
    ctx.stroke();
    ctx.restore();
  }
  tools(ctx, time) {
    const g = this.game,
      p = g.pointers.get(g.primary);
    if (p && g.tool === 'knife') {
      ctx.save();
      ctx.strokeStyle = '#A1DBFF80';
      ctx.lineWidth = 17;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.start.x, p.start.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = '#F3FCFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      star(ctx, p.x, p.y, 7);
      ctx.restore();
    }
    if (g.hammerPoint && g.time - g.lastHammer < 0.22) {
      const p = g.hammerPoint,
        t = (g.time - g.lastHammer) / 0.22;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.65 + Math.sin(t * Math.PI) * 0.45);
      ctx.fillStyle = '#EFAD74';
      roundRect(ctx, -5, -12, 10, 43, 4);
      ctx.fill();
      ctx.strokeStyle = '#683D46';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFE79A';
      roundRect(ctx, -28, -29, 54, 24, 7);
      ctx.fill();
      ctx.strokeStyle = '#B48A56';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF5C';
      roundRect(ctx, -22, -25, 39, 5, 2);
      ctx.fill();
      ctx.restore();
    }
    if (p && g.tool === 'laser') {
      const origin = { x: g.W / 2, y: g.H - 23 },
        dx = p.x - origin.x,
        dy = p.y - origin.y,
        d = Math.max(1, Math.hypot(dx, dy));
      const end = {
        x: origin.x + (dx / d) * 2200,
        y: origin.y + (dy / d) * 2200,
      };
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [w, color] of [
        [27, '#FF6BC918'],
        [13, '#FF71B948'],
        [5, '#FF8ACC'],
        [1.6, '#FFFFFF'],
      ]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF';
      star(ctx, p.x, p.y, 12 + Math.sin(time * 20) * 2);
      ctx.restore();
      ctx.save();
      ctx.translate(origin.x, origin.y);
      ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
      ctx.fillStyle = '#EAB2F5';
      roundRect(ctx, -15, -16, 30, 31, 8);
      ctx.fill();
      ctx.fillStyle = '#875DAF';
      roundRect(ctx, -8, -30, 16, 25, 4);
      ctx.fill();
      ctx.fillStyle = '#FFE3F2';
      roundRect(ctx, -5, -30, 10, 4, 2);
      ctx.fill();
      ctx.restore();
    }
    if (p && g.tool === 'vortex') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 2);
      const grad = ctx.createRadialGradient(0, 0, 5, 0, 0, 82);
      grad.addColorStop(0, '#120D29');
      grad.addColorStop(0.24, '#26143FF0');
      grad.addColorStop(0.45, '#A47DFF80');
      grad.addColorStop(1, '#BA93FF00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle =
          config.palette[(k + 2) % config.palette.length] + 'AC';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 55; i++) {
          const a = i * 0.1 + (k * Math.PI) / 2,
            r = 13 + i * 0.9;
          const x = Math.cos(a) * r,
            y = Math.sin(a) * r * 0.77;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#16142D';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#D8BCFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
  grips(ctx) {
    ctx.save();
    for (const g of this.game.grips.values()) {
      ctx.strokeStyle = '#D9FFEF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.target.x, g.target.y, 11, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#C4FFE71A';
      ctx.fill();
    }
    ctx.restore();
  }
}

export { Renderer };
