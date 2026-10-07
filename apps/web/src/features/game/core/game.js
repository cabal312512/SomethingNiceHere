// Adapted from the owner-provided puchi-workshop. No platform integration.
import { math, config } from './config.js';
import { Physics } from './physics.js';
import { Sound } from './audio.js';
import { Effects } from './effects.js';
import { Renderer } from './render.js';
import { installGameExtras } from './game-extras.js';

const { Body, World, SoftBody, area, centroid, pointIn, hull, split } = Physics;
const { rand, pick, clamp, dist } = math;
const TAU = Math.PI * 2;
let entityID = 1;
class Game {
  constructor(canvas, settings = {}) {
    this.canvas = canvas;
    this.settings = {
      sound: false,
      reducedMotion: false,
      lowPower: false,
      ...settings,
    };
    this.lifecycle = new AbortController();
    this.audio = new Sound();
    this.fx = new Effects();
    this.entities = new Map();
    this.grips = new Map();
    this.pointers = new Map();
    this.spawnQueue = [];
    this.damageQueue = new Map();
    this.time = 0;
    this.tool = 'hand';
    this.preset = 'welcome';
    this.pauseReasons = new Set();
    this.W = 400;
    this.H = 550;
    this.world = new World(this.W, this.H);
    this.world.onImpact = (...args) => this.onImpact(...args);
    this.onChange = () => {};
    this.generator = {
      material: 'candy',
      shape: 'square',
      size: 'medium',
      count: 10,
    };
    this.primary = null;
    this.hammerPoint = null;
    this.lastHammer = -10;
    this.lastLaser = -10;
    this.lastBomb = -10;
    this.lastVortex = -10;
    this.gravityVector = { x: 0, y: 850 };
    this.autoSpawn = false;
    this.slow = false;
    this.nextAuto = 0;
    this.lastCrowd = 0;
    this.audio.setEnabled(this.settings.sound);
    this.fx.reduced = this.settings.reducedMotion;
    this.fx.low = this.settings.lowPower;
    this.bindInput();
    this.resize();
    this.renderer = new Renderer(canvas, this);
    this.loadPreset('welcome');
    this.waitingForInput = false;
    this.lastFrame = performance.now();
    this.accumulator = 0;
    this.running = true;
    this.loop = this.loop.bind(this);
    this.frame = requestAnimationFrame(this.loop);
    // Canvas sizing follows its container; rotation preserves the current scene.
    this._resizeFrame = 0;
    this._scheduleResize = () => {
      if (this._resizeFrame) return;
      this._resizeFrame = requestAnimationFrame(() => {
        this._resizeFrame = 0;
        this.resize();
      });
    };
    if (typeof ResizeObserver === 'function') {
      this._observer = new ResizeObserver(this._scheduleResize);
      this._observer.observe(canvas.parentElement);
    }
    this.listen(window, 'resize', this._scheduleResize);
    this.listen(window, 'orientationchange', this._scheduleResize);
    if (window.visualViewport)
      this.listen(window.visualViewport, 'resize', this._scheduleResize);
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) this.pause('hidden');
      else this.resume('hidden');
    });
    this.listen(window, 'pagehide', () => {
      this.pause('pagehide');
    });
    this.listen(window, 'pageshow', () => this.resume('pagehide'));
  }
  get paused() {
    return this.pauseReasons.size > 0;
  }
  pause(reason) {
    this.pauseReasons.add(reason);
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.cancelPointers();
    this.audio.setBlocked(true);
  }
  resume(reason) {
    this.pauseReasons.delete(reason);
    this.lastFrame = performance.now();
    this.accumulator = 0;
    this.audio.setBlocked(this.paused);
    if (this.running && !this.paused && this.frame === null)
      this.frame = requestAnimationFrame(this.loop);
  }
  resize() {
    // Canvas 的 CSS 尺寸不包含场景外框，保持物理坐标与触摸坐标一致。
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const oldW = this.W,
      oldH = this.H;
    this.W = r.width;
    this.H = r.height;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      this.settings.lowPower ? 1.25 : 2,
    );
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.dpr = dpr;
    this.world.resize(this.W, this.H);
    // 旋转屏幕时保留当前桌面，移动现有实体而不是重新生成场景。
    if (
      this.entities.size &&
      (Math.abs(oldW - this.W) > 2 || Math.abs(oldH - this.H) > 2)
    ) {
      for (const e of this.entities.values()) {
        const p = this.position(e),
          x = clamp((p.x / oldW) * this.W, 20, this.W - 20),
          y = clamp((p.y / oldH) * this.H, 20, this.H - 45);
        for (const b of this.bodies(e)) {
          b.x += x - p.x;
          b.y += y - p.y;
          b.wake();
          b.sync();
        }
      }
      this.cancelPointers();
    }
    if (this.renderer) {
      this.renderer.invalidateBackground();
      this.renderer.draw(this.time);
    }
  }
  bodies(e) {
    return e.kind === 'soft' ? e.soft.bodies : [e.body];
  }
  position(e) {
    return e.kind === 'soft' ? e.soft.center : e.body;
  }
  polygon(e) {
    return e.kind === 'soft' ? hull(e.soft.polygon()) : e.body.polygon();
  }
  limitOK(extra = 1, soft = false) {
    if (
      this.entities.size < config.maxEntities &&
      this.world.bodies.length + extra <= config.maxPhysicsBodies &&
      (!soft || this.world.soft.length < config.maxSoftBodies)
    )
      return true;
    // 优先回收旧碎片，绝不偷偷移除完整原物体。
    for (const e of [...this.entities.values()])
      if (e.gen > 0) {
        this.remove(e);
        if (
          this.entities.size < config.maxEntities &&
          this.world.bodies.length + extra <= config.maxPhysicsBodies
        )
          break;
      }
    return (
      this.entities.size < config.maxEntities &&
      this.world.bodies.length + extra <= config.maxPhysicsBodies &&
      (!soft || this.world.soft.length < config.maxSoftBodies)
    );
  }
  addRigid(body, material = 'candy', options = {}) {
    if (!this.limitOK()) return null;
    const m = config.materials[material] || config.materials.candy;
    const e = {
      id: entityID++,
      kind: 'rigid',
      body,
      material,
      color: options.color || pick(config.palette),
      born: this.time,
      hp: options.hp ?? m.toughness,
      maxHp: m.toughness,
      gen: options.gen || 0,
      detail: options.detail || '',
      seed: Math.random(),
      lastImpact: -10,
      heat: 0,
      flash: 0,
      originalArea: body.area,
      ttl: options.ttl ?? (options.gen ? config.fragmentLife : Infinity),
      ...options,
    };
    body.entity = e;
    body.bounce = m.bounce;
    body.friction = m.friction;
    this.world.add(body);
    this.entities.set(e.id, e);
    return e;
  }
  addSoft(poly, options = {}) {
    if (!this.limitOK(options.preparedSoft?.bodies.length ?? 21, true))
      return null;
    if (area(poly) < 0) poly = poly.slice().reverse();
    const material = options.material || 'jelly',
      m = config.materials[material];
    const soft =
        options.preparedSoft || new SoftBody(poly, { plastic: m.plastic }),
      e = {
        id: entityID++,
        kind: 'soft',
        soft,
        material,
        color: options.color || pick(config.palette),
        born: this.time,
        hp: options.hp ?? m.toughness,
        maxHp: m.toughness,
        gen: options.gen || 0,
        seed: Math.random(),
        lastImpact: -10,
        heat: 0,
        flash: 0,
        ttl: options.gen ? config.fragmentLife + 12 : Infinity,
        ...options,
      };
    for (const b of soft.bodies) {
      b.entity = e;
      b.bounce = m.bounce;
      b.friction = m.friction;
    }
    this.world.addSoft(soft);
    this.entities.set(e.id, e);
    return e;
  }
  spawn(material, x, y, size = 36, shape = 'square', options = {}) {
    const s = Math.max(12, size),
      m = config.materials[material] || config.materials.candy;
    if (material === 'house') {
      this.house(x, y, s * 2.2);
      return null;
    }
    if (m.soft) {
      const pts = [];
      const n = shape === 'triangle' ? 3 : shape === 'hexagon' ? 6 : 20;
      if (shape === 'square') {
        const k = s * 0.55;
        pts.push(
          { x: x - k, y: y - k },
          { x: x + k, y: y - k },
          { x: x + k, y: y + k },
          { x: x - k, y: y + k },
        );
      } else
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU - Math.PI / 2;
          pts.push({
            x: x + Math.cos(a) * s * 0.6,
            y: y + Math.sin(a) * s * 0.58,
          });
        }
      return this.addSoft(pts, { ...options, material });
    }
    const opt = { density: m.density, bounce: m.bounce, friction: m.friction };
    let body;
    if (shape === 'circle' || material === 'rubber' || m.round)
      body = Body.circle(x, y, s * 0.5, opt);
    else if (shape === 'triangle') {
      const pts = [];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU - Math.PI / 2;
        pts.push({
          x: x + Math.cos(a) * s * 0.65,
          y: y + Math.sin(a) * s * 0.65,
        });
      }
      body = Body.fromPolygon(pts, opt);
    } else if (shape === 'hexagon') {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        pts.push({
          x: x + Math.cos(a) * s * 0.55,
          y: y + Math.sin(a) * s * 0.55,
        });
      }
      body = Body.fromPolygon(pts, opt);
    } else body = Body.rectangle(x, y, s, s * 0.92, opt);
    body.angle = options.angle || 0;
    body.sync();
    return this.addRigid(body, material, options);
  }
  house(x, bottom, width = 100, settled = false) {
    const before = new Set(this.entities.keys()),
      structure = 'house-' + entityID;
    const w = Math.min(width, this.W * 0.4),
      bh = w * 0.135,
      col = w * 0.28,
      gap = w * 0.38,
      color = pick(config.palette);
    for (let row = 0; row < 4; row++)
      for (const sign of [-1, 1]) {
        const b = Body.rectangle(
          x + sign * gap,
          bottom - bh * (row + 0.5),
          col,
          bh * 0.97,
          { density: 0.9 },
        );
        this.addRigid(b, 'candy', {
          color,
          detail: row === 2 ? 'window' : 'wall',
          face: false,
        });
      }
    this.addRigid(
      Body.rectangle(x, bottom - bh * 4.4, w * 1.08, bh * 0.85),
      'wood',
      { color: '#FFE2AC', detail: 'beam' },
    );
    const base = bottom - bh * 4.82;
    this.addRigid(
      Body.fromPolygon([
        { x: x - w * 0.64, y: base },
        { x, y: base - w * 0.4 },
        { x: x + w * 0.64, y: base },
      ]),
      'wood',
      {
        color: pick(['#FF658F', '#A477FF', '#49B7FF', '#FFAB40']),
        detail: 'roof',
      },
    );
    // 门口是一块可移动的小垫子，不创建隐藏碰撞墙。
    this.addRigid(Body.rectangle(x, bottom - 4, w * 0.43, 7), 'wood', {
      color: '#849EBB',
      detail: 'beam',
    });
    for (const e of this.entities.values())
      if (!before.has(e.id)) {
        e.structure = structure;
        if (settled) {
          e.body.sleeping = true;
          e.body.sleep = 2;
        }
      }
  }
  wakeStructure(e) {
    if (e?.structure)
      for (const q of this.entities.values())
        if (q.structure === e.structure)
          for (const b of this.bodies(q)) b.wake();
  }
  remove(e) {
    if (!e || !this.entities.has(e.id)) return;
    for (const [id, g] of this.grips)
      if (g.entity === e) {
        this.grips.delete(id);
        const p = this.pointers.get(id);
        if (p) p.entity = null;
      }
    if (e.kind === 'soft') this.world.removeSoft(e.soft);
    else this.world.remove(e.body);
    this.entities.delete(e.id);
    this.damageQueue.delete(e.id);
  }
  clear() {
    this.autoSpawn = false;
    this.cancelPointers();
    this.hammerPoint = null;
    this.entities.clear();
    this.world.clear();
    this.spawnQueue = [];
    this.damageQueue.clear();
    this.fx.clear();
    this.renderer?.draw(this.time);
    this.onChange();
  }
  loadPreset(id) {
    this.clear();
    this.waitingForInput = false;
    this.preset = id;
    this.setTool('hand');
    this.updateGravity();
    const W = this.W,
      H = this.H,
      floor = H - 16,
      s = clamp(W / 420, 0.8, 1.25);
    if (id === 'welcome') {
      this.house(W * 0.73, floor, 92 * s, true);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 3; col++) {
          const q = this.spawn(
            row % 2 ? 'glass' : 'candy',
            W * 0.19 + (col - 1) * 27 * s,
            floor - 14 * s - row * 26 * s,
            26 * s,
            'square',
            { color: config.palette[(row * 3 + col) % config.palette.length] },
          );
          if (q) q.detail = row % 2 ? '' : 'stud';
        }
      this.spawn(
        'jelly',
        W * 0.5,
        H * 0.36,
        Math.min(145 * s, H * 0.36),
        'circle',
        { color: '#FF69B4' },
      );
      this.spawn('jelly', W * 0.2, H * 0.23, 53 * s, 'circle', {
        color: '#62E999',
      });
      this.spawn('rubber', W * 0.8, H * 0.3, 39 * s, 'circle', {
        color: '#A078FF',
      });
      this.spawn('glass', W * 0.68, H * 0.14, 38 * s, 'hexagon', {
        color: '#3CD8F1',
      });
      this.spawn('candy', W * 0.35, H * 0.19, 36 * s, 'triangle', {
        color: '#FFD43B',
      });
      this.spawn('rubber', W * 0.4, H * 0.72, 29 * s, 'circle', {
        color: '#409CFF',
      });
    } else if (id === 'glass') {
      const cols = 10,
        sz = Math.min((W - 48) / cols, (H * 0.69) / 10, 36),
        startX = (W - (cols - 1) * (sz + 2)) / 2;
      for (let row = 0; row < 10; row++)
        for (let col = 0; col < 10; col++)
          this.spawn(
            'glass',
            startX + col * (sz + 2),
            floor - sz * 0.47 - row * (sz + 2),
            sz,
            'square',
            { color: config.palette[(col + row * 3) % config.palette.length] },
          );
    } else if (id === 'jelly') {
      const rx = (W - 36) * 0.5,
        ry = Math.max(20, (H - this.world.ceiling - 35) * 0.5),
        cy = (H + this.world.ceiling - 15) * 0.5;
      this.addSoft(
        Array.from({ length: 32 }, (_, i) => ({
          x: W * 0.5 + Math.cos((i / 32) * TAU) * rx,
          y: cy + Math.sin((i / 32) * TAU) * ry,
        })),
        { material: 'jelly', color: '#FF69B4', hp: 9, maxHp: 9 },
      );
    } else if (id === 'balls') {
      const count = W > 600 ? 108 : 68,
        positions = [];
      for (let i = 0; i < count; i++) {
        const size = rand(12, 25);
        let x, y;
        for (let attempt = 0; attempt < 24; attempt++) {
          x = rand(size + 8, W - size - 8);
          y = rand(this.world.ceiling + size, H - size - 23);
          if (
            !positions.some(
              (p) =>
                (p.x - x) ** 2 + (p.y - y) ** 2 < ((p.size + size) * 0.54) ** 2,
            )
          )
            break;
        }
        positions.push({ x, y, size });
        const e = this.spawn(
          i % 4 ? 'rubber' : 'superball',
          x,
          y,
          size,
          'circle',
          { color: config.palette[i % config.palette.length] },
        );
        if (e) {
          const angle = i * 2.399963 + rand(-0.45, 0.45),
            speed = rand(190, 630);
          e.body.vx = Math.cos(angle) * speed;
          e.body.vy = Math.sin(angle) * speed;
          e.body.omega = rand(-8, 8);
        }
      }
    } else if (id === 'orbit') {
      this.buildOrbit();
    } else if (id === 'carnival') {
      this.buildCarnival();
    } else if (id === 'castle') {
      this.buildCastle();
    } else if (id === 'clay') {
      for (const [i, material] of ['clay', 'clay', 'foam', 'jelly'].entries())
        this.spawn(
          material,
          W * (i % 2 ? 0.7 : 0.3),
          H * (i < 2 ? 0.3 : 0.65),
          Math.min(W * 0.34, H * 0.25),
          'circle',
        );
    } else if (id === 'space') {
      for (let i = 0; i < 22; i++) {
        const x = 35 + Math.random() * (W - 70),
          y = 35 + Math.random() * (H - 100),
          e = this.spawn(
            i % 7 === 0 ? 'jelly' : i % 3 === 0 ? 'rubber' : 'glass',
            x,
            y,
            rand(24, 45),
            pick(['circle', 'hexagon', 'triangle']),
          );
        if (e)
          for (const b of this.bodies(e)) {
            b.vx = rand(-65, 65);
            b.vy = rand(-65, 65);
            b.omega = rand(-2, 2);
          }
      }
    }
    this.renderer?.draw(this.time);
    this.onChange();
  }
  setTool(id) {
    if (!config.tools.some((tool) => tool.id === id) && id !== 'spawn')
      return false;
    this.cancelPointers();
    this.tool = id;
    this.onChange();
    return true;
  }
  queueSpawn(options, point = null) {
    this.waitingForInput = false;
    this.generator = { ...this.generator, ...options };
    const g = this.generator;
    const count = Math.max(1, Math.min(30, Math.floor(Number(g.count) || 1)));
    if (this.spawnQueue.length + count > 200) {
      return;
    }
    const size0 =
      typeof g.size === 'number' && Number.isFinite(g.size)
        ? clamp(g.size, 25, 180)
        : { small: 25, medium: 47, large: 115 }[g.size] || 47;
    const columns = Math.ceil(
        Math.sqrt((count * this.W) / Math.max(250, this.H)),
      ),
      rows = Math.ceil(count / columns);
    const size = Math.min(size0, this.W * 0.65, (this.H - 60) * 0.65);
    for (let i = 0; i < count; i++) {
      const spacing = Math.min(
        size * 0.86,
        (this.W - size - 20) / Math.max(1, columns - 1),
      );
      const x = point
        ? point.x
        : this.W / 2 + ((i % columns) - (columns - 1) / 2) * spacing;
      const y = point
        ? point.y
        : 55 +
          size * 0.6 +
          Math.floor(i / columns) * Math.min(size * 0.8, (this.H * 0.5) / rows);
      this.spawnQueue.push({
        material: g.material,
        x: clamp(x, size * 0.6 + 5, this.W - size * 0.6 - 5),
        y: clamp(y, 36 + size * 0.6, this.H - size * 0.6 - 15),
        size,
        shape: g.shape,
      });
    }
    this.audio.play('spawn');
  }
  setAutoSpawn(enabled) {
    this.autoSpawn = Boolean(enabled);
    this.nextAuto = this.time + 1.1;
    this.waitingForInput = false;
    this.onChange();
  }
  randomSpawn(count = Math.floor(rand(4, 10))) {
    this.waitingForInput = false;
    for (let i = 0; i < count && this.spawnQueue.length < 200; i++) {
      const material = pick([...Object.keys(config.materials), 'house']),
        size = rand(25, 75);
      this.spawnQueue.push({
        material,
        size,
        shape: pick(['circle', 'square', 'triangle', 'hexagon']),
        x: rand(size * 0.7 + 6, this.W - size * 0.7 - 6),
        y: rand(45 + size * 0.7, Math.max(46 + size * 0.7, this.H * 0.6)),
      });
    }
  }
  crowdPop(e) {
    const p = this.position(e);
    this.fx.burst(p.x, p.y, e.color, 'jelly', 16, 0.8);
    this.audio.play(e.material);
    this.remove(e);
  }
  makeRoom(material) {
    const soft = !!config.materials[material]?.soft,
      extra = soft ? 21 : material === 'house' ? 11 : 1;
    while (
      this.entities.size &&
      (this.entities.size + extra > config.maxEntities ||
        this.world.bodies.length + extra > config.maxPhysicsBodies ||
        (soft && this.world.soft.length >= config.maxSoftBodies))
    ) {
      const candidates = [...this.entities.values()].filter(
        (e) => ![...this.grips.values()].some((g) => g.entity === e),
      );
      const e =
        soft && this.world.soft.length >= config.maxSoftBodies
          ? candidates.find((e) => e.kind === 'soft')
          : candidates[0];
      if (!e) return false;
      this.crowdPop(e);
    }
    return true;
  }
  onImpact(a, b, speed, p) {
    for (const body of [a, b]) {
      const e = body.entity;
      if (!e || !this.entities.has(e.id) || e.bomb) continue;
      if (speed > 160) this.wakeStructure(e);
      if (speed > 110) this.audio.play('hit', Math.min(1, speed / 400));
      if (e.kind === 'soft') {
        e.flash = Math.max(e.flash, Math.min(0.6, speed / 1100));
        continue;
      }
      const m = config.materials[e.material];
      if (
        this.time - e.born < 1 ||
        this.time - e.lastImpact < 0.22 ||
        speed < m.impact
      )
        continue;
      const damage = (speed - m.impact) / 380;
      if (damage > 0.035) {
        e.lastImpact = this.time;
        const old = this.damageQueue.get(e.id);
        if (!old || old.damage < damage)
          this.damageQueue.set(e.id, {
            e,
            damage,
            p: { x: p.x, y: p.y },
            source: 'collision',
          });
      }
    }
  }
  damage(e, amount, p, source = 'hammer') {
    if (!this.entities.has(e.id)) return;
    this.wakeStructure(e);
    if (e.bomb) {
      this.explode(e.body.x, e.body.y, 1);
      this.remove(e);
      return;
    }
    e.hp -= amount;
    e.flash = 1;
    if (e.hp <= 0) {
      this.shatter(e, p, source);
      return;
    }
    if (this.time - e.lastSpark > 0.08 || e.lastSpark === undefined) {
      this.fx.burst(
        p.x,
        p.y,
        e.color,
        e.material === 'jelly' ? 'jelly' : e.material,
        source === 'laser' ? 3 : 5,
        0.45,
      );
      e.lastSpark = this.time;
    }
  }
  shatter(e, p, source = 'hammer') {
    if (!this.entities.has(e.id)) return;
    const pos = { x: this.position(e).x, y: this.position(e).y },
      color = e.color,
      poly = this.polygon(e),
      vel = this.averageVelocity(e);
    const size = Math.sqrt(Math.abs(area(poly)));
    this.remove(e);
    this.fx.burst(
      p.x,
      p.y,
      color,
      e.kind === 'soft' ? 'jelly' : e.material,
      e.kind === 'soft' ? 32 : 22,
      source === 'bomb' ? 1.6 : 1,
    );
    this.fx.ring(pos.x, pos.y, color, e.kind === 'soft' ? size * 0.85 : 48);
    this.audio.play(e.material);
    this.fx.kick(e.kind === 'soft' ? 2 : 1.3);
    if (e.kind === 'soft') {
      if (e.gen < 1 && size > 85) {
        for (let i = 0; i < 2; i++) {
          const angle = (i / 2) * TAU + rand(-0.2, 0.2),
            r = Math.max(24, size * 0.24),
            x = pos.x + Math.cos(angle) * r * 0.9,
            y = pos.y + Math.sin(angle) * r * 0.9;
          const c = this.spawn(e.material, x, y, r * 2, 'circle', {
            color,
            gen: 1,
            hp: 3,
          });
          if (c)
            for (const b of this.bodies(c)) {
              b.vx = vel.x + Math.cos(angle) * 140;
              b.vy = vel.y + Math.sin(angle) * 140 - 60;
            }
        }
      }
    } else if (e.gen < 2 && Math.abs(area(poly)) > 180) {
      let parts = [poly];
      for (let k = 0; k < 2; k++) {
        const next = [];
        for (const part of parts) {
          const c = centroid(part),
            angle = rand(0, TAU),
            d = { x: Math.cos(angle) * 800, y: Math.sin(angle) * 800 };
          const cut = split(
            part,
            { x: c.x - d.x, y: c.y - d.y },
            { x: c.x + d.x, y: c.y + d.y },
            45,
          );
          next.push(...(cut || [part]));
        }
        parts = next;
      }
      for (const part of parts.slice(0, config.maxFragmentsPerEvent)) {
        if (this.world.bodies.length >= config.maxPhysicsBodies) break;
        const c = centroid(part),
          m = config.materials[e.material],
          body = Body.fromPolygon(part, { density: m.density });
        const child = this.addRigid(body, e.material, {
          color,
          gen: e.gen + 1,
          hp: m.toughness * 0.65,
          detail: 'shard',
        });
        if (child) {
          const dx = c.x - p.x,
            dy = c.y - p.y,
            len = Math.max(10, Math.hypot(dx, dy));
          body.x += (dx / len) * 2;
          body.y += (dy / len) * 2;
          body.vx = clamp(vel.x + (dx / len) * rand(60, 170), -800, 800);
          body.vy = clamp(vel.y + (dy / len) * rand(60, 170) - 50, -800, 800);
          body.omega = rand(-7, 7);
          body.sync();
        }
      }
    }
  }
  averageVelocity(e) {
    const b = this.bodies(e);
    return {
      x: b.reduce((s, p) => s + p.vx, 0) / b.length,
      y: b.reduce((s, p) => s + p.vy, 0) / b.length,
    };
  }
  slice(a, b, laser = false) {
    if (dist(a, b) < 12) return 0;
    let count = 0;
    for (const e of [...this.entities.values()]) {
      if (count >= (laser ? 3 : 10) || e.bomb || this.time - e.born < 0.12)
        continue;
      const poly = this.polygon(e),
        min = e.kind === 'soft' ? 190 : 55,
        parts = split(poly, a, b, min);
      if (!parts) continue;
      if (
        e.kind === 'soft' &&
        (this.world.soft.length >= config.maxSoftBodies || e.gen >= 2)
      ) {
        this.shatter(e, centroid(poly), 'knife');
        count++;
        continue;
      }
      if (!this.limitOK(e.kind === 'soft' ? 21 : 1, e.kind === 'soft'))
        continue;
      this.wakeStructure(e);
      const vel = this.averageVelocity(e),
        pos = centroid(poly),
        color = e.color;
      this.remove(e);
      const normal = {
        x: -(b.y - a.y) / dist(a, b),
        y: (b.x - a.x) / dist(a, b),
      };
      parts.forEach((part, i) => {
        const sign = i === 0 ? 1 : -1,
          shift = part.map((p) => ({
            x: p.x + normal.x * 2 * sign,
            y: p.y + normal.y * 2 * sign,
          }));
        let child;
        if (e.kind === 'soft')
          child = this.addSoft(shift, {
            color,
            material: e.material,
            gen: e.gen + 1,
            hp: 3,
          });
        else
          child = this.addRigid(
            Body.fromPolygon(shift, {
              density: config.materials[e.material].density,
            }),
            e.material,
            {
              color,
              gen: e.gen + 1,
              detail: 'shard',
              hp: Math.max(0.3, e.hp * 0.8),
            },
          );
        if (child)
          for (const body of this.bodies(child)) {
            body.vx = vel.x + normal.x * 100 * sign;
            body.vy = vel.y + normal.y * 100 * sign;
            body.omega = e.kind === 'rigid' ? e.body.omega : 0;
          }
      });
      this.fx.burst(pos.x, pos.y, color, e.material, laser ? 7 : 16, 0.7);
      this.fx.ring(pos.x, pos.y, color, 36);
      this.audio.play(e.material, 0.7);
      count++;
    }
    if (count && !laser) {
      this.audio.play('knife');
      this.fx.kick(1.5);
    }
    if (!laser) this.fx.line(a, b, '#AEDEFF', count ? 6 : 3);
    return count;
  }
  hammer(p, power = 1) {
    if (this.time - this.lastHammer < 0.17) return;
    this.lastHammer = this.time;
    this.hammerPoint = { ...p, t: this.time };
    this.fx.ring(p.x, p.y, '#FFD674', 65);
    this.fx.burst(p.x, p.y, '#FFE4A1', 'spark', 9, 0.7);
    this.fx.kick(3);
    this.audio.play('hammer');
    for (const e of [...this.entities.values()]) {
      const pos = this.position(e),
        radius =
          e.kind === 'soft' ? e.soft.radius : Math.sqrt(e.body.area) * 0.6,
        d = dist(pos, p);
      if (d > 48 * power + radius) continue;
      const inside =
        e.kind === 'soft'
          ? pointIn(this.polygon(e), p)
          : pointIn(e.body.polygon(), p);
      if (!inside && d > 46 * power + radius * 0.6) continue;
      for (const body of this.bodies(e)) {
        const dx = body.x - p.x,
          dy = body.y - p.y,
          l = Math.max(18, Math.hypot(dx, dy));
        body.impulse((dx / l) * 200, (dy / l) * 180 + 80);
        body.omega += rand(-2, 2);
      }
      this.damage(e, (e.kind === 'soft' ? 0.62 : 1.15) * power, p, 'hammer');
    }
  }
  dropBomb(p) {
    if (
      this.time - this.lastBomb < 0.3 ||
      [...this.entities.values()].filter((e) => e.bomb).length >= 4
    )
      return;
    this.lastBomb = this.time;
    const e = this.addRigid(Body.circle(p.x, p.y, 17), 'rubber', {
      color: '#453B64',
      bomb: true,
      detonateAt: this.time + 1.45,
      ttl: 4,
      detail: 'bomb',
    });
    if (e) {
      e.body.bounce = 0.55;
      e.body.vx = rand(-30, 30);
      this.audio.play('spawn');
    }
  }
  explode(x, y, power = 1) {
    const r = 160 * power;
    this.fx.burst(x, y, '#FFE595', 'rainbow', 58, 1.65);
    this.fx.burst(x, y, '#FF925D', 'spark', 28, 2.1);
    this.fx.ring(x, y, '#FFBE77', r);
    this.fx.ring(x, y, '#FFF9D1', r * 0.65);
    this.fx.kick(8);
    this.audio.play('bomb');

    const targets = [...this.entities.values()]
      .filter((e) => !e.bomb)
      .sort(
        (a, b) =>
          dist(this.position(a), { x, y }) - dist(this.position(b), { x, y }),
      );
    let n = 0;
    for (const e of targets) {
      const pos = this.position(e),
        d = Math.hypot(pos.x - x, pos.y - y);
      if (d > r) continue;
      for (const body of this.bodies(e)) {
        const dx = body.x - x,
          dy = body.y - y,
          l = Math.max(15, Math.hypot(dx, dy)),
          f = (1 - clamp(l / (r * 1.2), 0, 1)) * 650 * power;
        body.impulse((dx / l) * f, (dy / l) * f - 140);
        body.omega += rand(-4, 4);
      }
      if (n++ < 20 * power)
        this.damage(e, (1 - d / r) * 4 * power, { x: pos.x, y: pos.y }, 'bomb');
    }
  }
  pick(p) {
    const ents = [...this.entities.values()].reverse();
    for (const e of ents) {
      if (e.abduction || (e.bomb && this.tool !== 'hand')) continue;
      const poly = this.polygon(e);
      if (pointIn(poly, p)) return e;
    }
    let best = null,
      bestD = 24;
    for (const e of ents) {
      if (e.abduction) continue;
      const b = this.position(e),
        r = e.kind === 'soft' ? e.soft.radius : Math.sqrt(e.body.area) * 0.4,
        d = dist(b, p) - r;
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }
  bindInput() {
    const c = this.canvas;
    const point = (e) => {
      const r = c.getBoundingClientRect();
      return {
        x: clamp(e.clientX - r.left, 5, this.W - 5),
        y: clamp(e.clientY - r.top, this.world.ceiling, this.H - 17),
      };
    };
    this.listen(c, 'contextmenu', (e) => e.preventDefault());
    this.listen(
      c,
      'pointerdown',
      (e) => {
        if (e.button > 0 || this.paused) return;
        this.waitingForInput = false;
        e.preventDefault();
        this.audio.init();
        c.setPointerCapture?.(e.pointerId);
        const p = point(e),
          state = {
            id: e.pointerId,
            x: p.x,
            y: p.y,
            start: { ...p },
            points: [{ ...p }],
            born: this.time,
            tool: this.tool,
          };
        this.pointers.set(e.pointerId, state);
        if (this.primary === null) this.primary = e.pointerId;
        if (this.tool === 'hand') {
          const ent = this.pick(p);
          if (ent) {
            if (ent.detail === 'carnival') this.releaseKit(ent.structure);
            this.wakeStructure(ent);
            let body;
            if (ent.kind === 'soft') {
              body = ent.soft.nodes.reduce((a, b) =>
                dist(a, p) < dist(b, p) ? a : b,
              );
            } else body = ent.body;
            const ca = Math.cos(-body.angle),
              sa = Math.sin(-body.angle),
              dx = p.x - body.x,
              dy = p.y - body.y;
            const local = { x: dx * ca - dy * sa, y: dx * sa + dy * ca };
            this.grips.set(e.pointerId, {
              entity: ent,
              body,
              local,
              weights: ent.kind === 'soft' ? ent.soft.gripAt(p) : null,
              target: { ...p },
              lastTarget: { ...p },
              velocity: { x: 0, y: 0 },
              origin: { ...p },
              born: this.time,
            });
            state.entity = ent;
            body.wake();
            ent.flash = 0.4;
            this.audio.play(ent.material, 0.3);
            // 桌面端用 Shift 固定软糖另一端，模拟第二根手指。
            if (e.shiftKey && ent.kind === 'soft') {
              const ns = ent.soft.nodes,
                idx = ns.indexOf(body),
                other = ns[(idx + Math.floor(ns.length / 2)) % ns.length],
                origin = { x: other.x, y: other.y };
              this.grips.set('anchor-' + e.pointerId, {
                entity: ent,
                body: other,
                local: { x: 0, y: 0 },
                weights: [{ body: other, w: 1 }],
                target: { ...origin },
                lastTarget: { ...origin },
                velocity: { x: 0, y: 0 },
                origin: { ...origin },
                born: this.time,
              });
            }
          } else this.fx.ring(p.x, p.y, '#91DACA', 25);
        } else if (this.tool === 'hammer') this.hammer(p);
        else if (this.tool === 'bomb') this.dropBomb(p);
        else if (this.tool === 'megabomb' && this.time - this.lastBomb > 0.3) {
          this.lastBomb = this.time;
          this.explode(p.x, p.y, 1.8);
        } else if (this.tool === 'crusher') this.hammer(p, 2.5);
        else if (this.tool === 'spawn') this.queueSpawn({ count: 1 }, p);
      },
      { passive: false },
    );
    this.listen(
      c,
      'pointermove',
      (e) => {
        const s = this.pointers.get(e.pointerId);
        if (!s) return;
        e.preventDefault();
        const p = point(e);
        s.x = p.x;
        s.y = p.y;
        if (s.points.length < 80 && dist(p, s.points.at(-1)) > 3)
          s.points.push({ ...p });
        const g = this.grips.get(e.pointerId);
        if (g) g.target = { ...p };
      },
      { passive: false },
    );
    const end = (e, cancel) => {
      const s = this.pointers.get(e.pointerId);
      if (!s) return;
      if (!cancel && !this.paused) {
        if (s.tool === 'knife') this.slice(s.start, { x: s.x, y: s.y });
        else if (s.tool === 'vortex') this.releaseVortex({ x: s.x, y: s.y });
      }
      this.grips.delete(e.pointerId);
      this.grips.delete('anchor-' + e.pointerId);
      this.pointers.delete(e.pointerId);
      if (this.primary === e.pointerId)
        this.primary = this.pointers.keys().next().value ?? null;
      if (c.hasPointerCapture?.(e.pointerId))
        c.releasePointerCapture(e.pointerId);
    };
    this.listen(c, 'pointerup', (e) => end(e, false));
    this.listen(c, 'pointercancel', (e) => end(e, true));
    this.listen(c, 'lostpointercapture', (e) => end(e, true));
    this.listen(window, 'blur', () => this.cancelPointers());
    this.listen(c, 'keydown', (e) => {
      if (e.target.matches('input,textarea,select') || this.paused) return;
      const keys = {
        q: 'hand',
        w: 'knife',
        e: 'hammer',
        r: 'bomb',
        t: 'laser',
        y: 'vortex',
      };
      if (keys[e.key.toLowerCase()]) this.setTool(keys[e.key.toLowerCase()]);
    });
  }
  cancelPointers() {
    this.grips.clear();
    this.pointers.clear();
    this.primary = null;
    for (const s of this.world.soft) {
      s.grips = [];
      s.molding = false;
    }
  }
  pinRigid(g) {
    const b = g.body,
      c = Math.cos(b.angle),
      s = Math.sin(b.angle);
    b.x = g.target.x - g.local.x * c + g.local.y * s;
    b.y = g.target.y - g.local.x * s - g.local.y * c;
    b.vx = g.velocity.x;
    b.vy = g.velocity.y;
    b.omega *= 0.7;
    b.wake();
    b.sync();
  }
  releaseVortex(p) {
    for (const b of this.world.bodies) {
      const dx = b.x - p.x,
        dy = b.y - p.y,
        d = Math.max(12, Math.hypot(dx, dy));
      if (d < 240) b.impulse((dx / d) * 210, (dy / d) * 210 - 40);
    }
    this.fx.ring(p.x, p.y, '#D1B6FF', 170);
    this.audio.play('jelly');
  }
  step(dt) {
    this.time += dt;
    this.updateGravity();
    if (this.autoSpawn && this.time >= this.nextAuto) {
      this.nextAuto = this.time + 1.1;
      this.randomSpawn(Math.floor(rand(1, 3)));
    }
    if (this.spawnQueue.length) {
      for (let i = 0; i < 3 && this.spawnQueue.length; i++) {
        const q = this.spawnQueue[0];
        if (!this.makeRoom(q.material)) break;
        this.spawnQueue.shift();
        this.spawn(q.material, q.x, q.y, q.size, q.shape);
      }
    }
    for (const s of this.world.soft) {
      s.grips = [];
      s.molding = false;
    }
    for (const g of this.grips.values()) {
      g.velocity.x = clamp((g.target.x - g.lastTarget.x) / dt, -1000, 1000);
      g.velocity.y = clamp((g.target.y - g.lastTarget.y) / dt, -1000, 1000);
      g.lastTarget = { ...g.target };
      if (g.entity.kind === 'soft') {
        g.entity.soft.grips.push(g);
        g.entity.soft.molding = true;
      } else this.pinRigid(g);
    }
    // 两个手指抓住同一块软糖，挤到较小或拉得过长就爆开。
    const softGrips = new Map();
    for (const g of this.grips.values())
      if (g.entity.kind === 'soft') {
        const a = softGrips.get(g.entity.id) || [];
        a.push(g);
        softGrips.set(g.entity.id, a);
      }
    for (const gs of softGrips.values()) {
      const e = gs[0].entity;
      if (!this.entities.has(e.id)) continue;
      let strain = false;
      if (gs.length > 1) {
        const a = gs[0],
          b = gs[1],
          start = dist(a.origin, b.origin);
        if (start > 20) {
          const ratio = dist(a.target, b.target) / start;
          strain = ratio < 0.12 || ratio > 4.5;
        }
      }
      const maxR = Math.max(...e.soft.nodes.map((n) => dist(n, e.soft.center)));
      if (maxR > e.soft.radius * 4.8) strain = true;
      e.soft.popStrain = strain
        ? e.soft.popStrain + dt
        : Math.max(0, e.soft.popStrain - dt * 2);
      if (!e.soft.plastic && e.soft.popStrain > 0.85)
        this.shatter(e, { x: e.soft.center.x, y: e.soft.center.y }, 'pop');
    }
    const active = this.pointers.get(this.primary);
    if (active) {
      const p = { x: active.x, y: active.y };
      if (this.tool === 'hammer') this.hammer(p);
      if (this.tool === 'crusher') this.hammer(p, 2.5);
      if (this.tool === 'storm') {
        for (const b of this.world.bodies) {
          const dx = b.x - p.x,
            dy = b.y - p.y,
            d = Math.max(25, Math.hypot(dx, dy));
          if (d < 270)
            b.force(
              ((-dy / d) * 2600 - dx * 5 - b.vx * 0.8) * b.mass,
              ((dx / d) * 2600 - dy * 5 - b.vy * 0.8 - 500) * b.mass,
            );
        }
        if (this.time - this.lastVortex > 0.12) {
          this.lastVortex = this.time;
          this.fx.ring(p.x, p.y, '#B3FAEA', rand(45, 110));
        }
      }
      if (this.tool === 'laser') {
        if (this.time - this.lastLaser > 0.115) {
          this.lastLaser = this.time;
          const source = { x: this.W * 0.5, y: this.H - 23 },
            d = dist(source, p) || 1,
            end = {
              x: source.x + ((p.x - source.x) / d) * 2000,
              y: source.y + ((p.y - source.y) / d) * 2000,
            };
          this.slice(source, end, true);
          const hit = this.pick(p);
          if (hit) this.damage(hit, 0.34, p, 'laser');
          this.fx.burst(p.x, p.y, '#FFCEEF', 'spark', 5, 0.65);
          this.audio.play('laser');
        }
      }
      if (this.tool === 'vortex') {
        {
          for (const b of this.world.bodies) {
            const dx = p.x - b.x,
              dy = p.y - b.y,
              d = Math.max(16, Math.hypot(dx, dy));
            if (d < 320) {
              const f = (1 - d / 350) * 2100;
              b.force(
                ((dx / d) * f - (dy / d) * 600 - b.vx * 0.4) * b.mass,
                ((dy / d) * f + (dx / d) * 600 - b.vy * 0.4) * b.mass,
              );
            }
          }
          if (this.time - this.lastVortex > 0.12) {
            this.lastVortex = this.time;
            let removed = 0;
            for (const e of [...this.entities.values()])
              if (dist(this.position(e), p) < 30 && removed++ < 2) {
                this.fx.burst(p.x, p.y, e.color, 'spark', 8, 0.5);
                this.remove(e);
              }
            this.audio.play('vortex');
          }
        }
      }
    }
    this.world.step(dt);
    for (let iter = 0; iter < 3; iter++)
      for (const g of this.grips.values()) {
        if (g.entity.kind === 'soft') g.entity.soft.pin(g);
        else this.pinRigid(g);
      }
    for (const b of this.world.bodies) this.world.contain(b);
    if (this.time - this.lastCrowd > 0.6) {
      this.lastCrowd = this.time;
      const occupied = [...this.entities.values()].reduce(
        (s, e) => s + (e.kind === 'soft' ? e.soft.restArea : e.body.area),
        0,
      );
      if (occupied > this.W * (this.H - 50) * 1.15) {
        const e = [...this.entities.values()].find(
          (e) =>
            this.time - e.born > 1.5 &&
            ![...this.grips.values()].some((g) => g.entity === e),
        );
        if (e) this.crowdPop(e);
      }
    }
    let processed = 0;
    for (const [id, d] of this.damageQueue) {
      this.damageQueue.delete(id);
      this.damage(d.e, d.damage, d.p, d.source);
      if (++processed > 12) break;
    }
    for (const e of [...this.entities.values()]) {
      e.flash = Math.max(0, e.flash - dt * 5);
      e.heat = Math.max(0, e.heat - dt);
      if (e.bomb && this.time >= e.detonateAt) {
        const p = { x: e.body.x, y: e.body.y };
        this.remove(e);
        this.explode(p.x, p.y);
        continue;
      }
      if (this.time - e.born > e.ttl) {
        this.remove(e);
        continue;
      }
      const p = this.position(e);
      if (p.y > this.H + 300 || p.x < -300 || p.x > this.W + 300) {
        this.remove(e);
      }
    }
  }
  loop(now) {
    if (!this.running) return;
    const elapsed = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (!this.paused && !this.waitingForInput) {
      this.accumulator += elapsed * (this.slow ? 0.3 : 1);
      let steps = 0;
      while (this.accumulator >= config.fixedStep && steps < config.maxSteps) {
        this.step(config.fixedStep);
        this.accumulator -= config.fixedStep;
        steps++;
      }
      if (steps === config.maxSteps) this.accumulator = 0;
      this.fx.update(elapsed, this.H);
    }
    this.renderer.draw(now / 1000);
    this.frame = requestAnimationFrame(this.loop);
  }
  listen(target, event, handler, options = {}) {
    target.addEventListener(event, handler, {
      ...options,
      signal: this.lifecycle.signal,
    });
  }
  setGravity(x, y) {
    if (!Number.isFinite(x + y)) return;
    const length = Math.hypot(x, y),
      scale = length > 1700 ? 1700 / length : 1;
    this.gravityVector = { x: x * scale, y: y * scale };
    this.waitingForInput = false;
    this.updateGravity();
  }
  updateGravity() {
    const { x, y } = this.gravityVector;
    if (
      Math.abs(this.world.gravityX - x) + Math.abs(this.world.gravity - y) >
      3
    )
      for (const b of this.world.bodies) b.wake();
    this.world.gravityX = x;
    this.world.gravity = y;
  }
  dispose() {
    this.running = false;
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this._resizeFrame);
    this.lifecycle.abort();
    this._observer?.disconnect();
    this.onChange = () => {};
    this.clear();
    this.audio.setBlocked(true);
    this.audio.ctx?.close().catch(() => {});
  }
}

installGameExtras(Game, Renderer);

export { Game };
