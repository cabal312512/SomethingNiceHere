import { paintEntityBuffs } from '../../entities/buff-paint';
import * as toyArt from './toy-art.js';
import { paintSceneBackdrop, paintRoller } from './scene-art.js';
// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.
import { paintJelly } from './jelly-art.js';
import { math, config } from './config.js';
import {
  paintRigidMaterial,
  paintSoftMaterial,
  paintDamageFlash,
  paintVillageDetail,
  paintBuildingDetail,
} from './material-art.js';
const { clamp } = math;
const TAU = Math.PI * 2;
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
    x.moveTo(0, H - this.game.world.floorInset);
    x.lineTo(W, H - this.game.world.floorInset);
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
    if (g.fx.shake)
      ctx.translate(
        Math.sin(time * 137) * g.fx.shake,
        Math.cos(time * 173) * g.fx.shake * 0.6,
      );
    this.eggBackdrop?.(ctx, time);
    paintSceneBackdrop(this, ctx, time);
    for (const e of g.entities.values()) {
      if (e.workshopActor) continue;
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
      paintDamageFlash(ctx, e);
      ctx.restore();
    }
    this.currentEntity = null;
    this.eggForeground?.(ctx, time);
    if (g.press) this.drawPress?.(ctx, g.press);
    this.tools(ctx, time);
    g.fx.draw(ctx);
    this.grips(ctx);
    ctx.restore();
    g.actorWorld?.draw(ctx);
    if (!g.vitality.buffs.empty)
      paintEntityBuffs(
        ctx,
        g.vitality.buffs,
        [...g.entities.values()].map((e) => ({
          id: String(e.id),
          ...g.position(e),
          size: e.actor?.w ?? Math.sqrt(Math.max(1, e.originalArea ?? 100)),
        })),
        g.time * 1000,
      );
  }
  rigid(ctx, e, time) {
    if (e.planet) return this.ringPlanet(ctx, e, time);
    if (e.ufo) return this.flyingSaucer(ctx, e, time);
    if (e.sceneToy === 'roller') return paintRoller(this, ctx, e);
    if (e.bomb) return this.bomb(ctx, e, time);
    paintRigidMaterial(this, ctx, e, time);
  }
  face(ctx, x, y, r, strain = 0, blink = false) {
    if (this.currentEntity?.abduction) return this.cryFace(ctx, x, y, r);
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
    if (e.material === 'jelly') paintJelly(this, ctx, e, time);
    else paintSoftMaterial(this, ctx, e, time);
  }
  texture(ctx, e, time) {
    if (e.sceneToy === 'village') return paintVillageDetail(this, ctx, e, time);
    if (['clay', 'village-cloud', 'roller'].includes(e.sceneToy)) return;
    toyArt.paintToyDetail(this, ctx, e, time);
  }
  buildingDetail(ctx, entity) {
    paintBuildingDetail(ctx, entity);
  }
  bomb(ctx, e, time) {
    const b = e.body;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.scale(b.circle / 17, b.circle / 17);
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
      -Math.PI / 2 +
        TAU *
          clamp(
            (e.detonateAt - this.game.time) / this.game.profile.bomb.fuse,
            0,
            1,
          ),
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
  cracks(...args) {
    return toyArt.cracks(this, ...args);
  }
  drawPress(...args) {
    return toyArt.drawPress(this, ...args);
  }
  planetFace(...args) {
    return toyArt.planetFace(this, ...args);
  }
  cryFace(...args) {
    return toyArt.cryFace(this, ...args);
  }
  ringPlanet(...args) {
    return toyArt.ringPlanet(this, ...args);
  }
  flyingSaucer(...args) {
    return toyArt.flyingSaucer(this, ...args);
  }
  eggBackdrop(...args) {
    return toyArt.eggBackdrop(this, ...args);
  }
  eggForeground(...args) {
    return toyArt.eggForeground(this, ...args);
  }
}
export { Renderer };
