// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.
import { math, config } from './config.js';
import { compactLivingParticles } from '../../../lib/particle-buffer';
import { paintWorkshopPowers } from './power-paint.js';
const { rand, pick, clamp } = math;
class Effects {
  constructor(maxParticles = config.maxParticles) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.lines = [];
    this.smears = [];
    this.blooms = [];
    this.winds = [];
    this.low = false;
    this.shake = 0;
  }
  burst(x, y, color, kind = 'candy', count = 15, power = 1) {
    count = Math.ceil(count * (this.low ? 0.55 : 1));
    const cap = this.maxParticles;
    count = Math.min(count, cap);
    if (this.particles.length + count > cap)
      this.particles.splice(0, this.particles.length + count - cap);
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2),
        v = rand(60, 270) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 70 * power,
        r: rand(2, kind === 'jelly' ? 8 : 5),
        angle: a,
        spin: rand(-9, 9),
        color: kind === 'rainbow' ? pick(config.palette) : color,
        kind,
        life: rand(0.35, 1.1),
        max: 1.1,
      });
    }
    if (kind === 'jelly')
      for (let i = 0; i < 3; i++)
        this.smears.push({
          x: x + rand(-24, 24),
          y: y + rand(-20, 20),
          r: rand(12, 25),
          color,
          life: 1.5,
        });
  }
  ring(x, y, color, r = 90) {
    this.rings.push({ x, y, color, r, t: 0, life: 0.44 });
    if (this.rings.length > 35) this.rings.shift();
  }
  bloom(x, y, radius, limit = 12) {
    this.blooms.push({
      x,
      y,
      radius,
      phase: rand(0, Math.PI * 2),
      life: 1.15,
      max: 1.15,
    });
    const maximum = Math.max(1, Math.min(32, limit));
    if (this.blooms.length > maximum)
      this.blooms.splice(0, this.blooms.length - maximum);
  }
  wind(x, y, radius, phase) {
    this.winds.push({ x, y, radius, phase: phase * 3, life: 0.6, max: 0.6 });
    if (this.winds.length > 24) this.winds.shift();
  }
  line(a, b, color = '#B7E9FF', width = 7, life = 0.25) {
    this.lines.push({
      a: { ...a },
      b: { ...b },
      color,
      width,
      life,
      max: life,
    });
    if (this.lines.length > 20) this.lines.shift();
  }
  kick(n) {
    this.shake = Math.min(3, Math.max(n * 0.4, this.shake));
  }
  update(dt, h) {
    const drag = Math.exp(-1.4 * dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
      p.vx *= drag;
      p.angle += p.spin * dt;
      if (p.y > h - 17 && p.vy > 0) {
        p.y = h - 17;
        p.vy *= -0.25;
        p.vx *= 0.6;
      }
    }
    compactLivingParticles(this.particles);
    for (const r of this.rings) {
      r.t += dt;
      r.life -= dt;
    }
    compactLivingParticles(this.rings);
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 33 * dt;
    }
    compactLivingParticles(this.texts);
    for (const l of this.lines) l.life -= dt;
    compactLivingParticles(this.lines);
    for (const s of this.smears) s.life -= dt;
    compactLivingParticles(this.smears, 25);
    for (const bloom of this.blooms) bloom.life -= dt;
    for (const wind of this.winds) wind.life -= dt;
    compactLivingParticles(this.blooms);
    compactLivingParticles(this.winds);
    this.shake *= Math.exp(-14 * dt);
  }
  clear() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.lines = [];
    this.smears = [];
    this.blooms = [];
    this.winds = [];
    this.shake = 0;
  }
  draw(ctx) {
    ctx.save();
    paintWorkshopPowers(ctx, this.blooms, this.winds);
    for (const s of this.smears) {
      ctx.globalAlpha = clamp(s.life / 1.5, 0, 1) * 0.12;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.56, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const k = clamp(r.t / 0.44, 0, 1);
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + r.r * (1 - (1 - k) ** 3), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const l of this.lines) {
      ctx.globalAlpha = l.life / l.max;
      ctx.lineCap = 'round';
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * 2.6;
      ctx.globalAlpha *= 0.17;
      ctx.beginPath();
      ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.b.x, l.b.y);
      ctx.stroke();
      ctx.globalAlpha = l.life / l.max;
      ctx.lineWidth = l.width;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = l.width * 0.32;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'glass') {
        ctx.beginPath();
        ctx.moveTo(0, -p.r * 1.4);
        ctx.lineTo(p.r, p.r);
        ctx.lineTo(-p.r * 0.7, p.r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFFFFFA0';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (p.kind === 'jelly') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'rainbow' || p.kind === 'spark') {
        const r = p.r;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.5);
        ctx.lineTo(r * 0.35, -r * 0.3);
        ctx.lineTo(r * 1.5, 0);
        ctx.lineTo(r * 0.35, r * 0.3);
        ctx.lineTo(0, r * 1.5);
        ctx.lineTo(-r * 0.35, r * 0.3);
        ctx.lineTo(-r * 1.5, 0);
        ctx.lineTo(-r * 0.35, -r * 0.3);
        ctx.closePath();
        ctx.fill();
      } else ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.restore();
  }
}
export { Effects };
