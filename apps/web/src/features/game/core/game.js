import { materialColor } from './material-style.js';
import { findSpawnPosition } from './spawn-placement.js';
import { spawnCurio } from './curio-toys.js';
import { bindGameInput } from './game-input.js';
import {
  companionAttributes,
  impactDamage,
  toolDamage,
  objectHealth,
  objectDefense,
} from '@snh/contracts/entity-attributes';
import { EntityDamage } from '../../entities/damage';
import { EntityBudget } from './entity-budget.js';
import { toyPartCounts } from './toy-kits.js';
import { resizeScene } from './scene-viewport.js';
import { desktopPresentationScale } from '../../../lib/desktop-layout';
import * as sceneInteractions from './scene-interactions.js';
import * as specialToys from './special-toys.js';
import * as toyScenes from './toy-scenes.js';
import * as toyAssemblies from './toy-assemblies.js';
import * as pressTool from './press-tool.js';
import * as cutTool from './cut-tool.js';
// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.
import { math, config } from './config.js';
import { Physics } from './physics.js';
import { Sound } from './audio.js';
import { Effects } from './effects.js';
import { Renderer } from './render.js';
import { WorkshopActorWorld } from './workshop-actors.js';
import { WorkshopCompanionRoster } from '../workshop-companion-roster';
import { gameProfiles } from './profiles.js';
import { buildEntryScene, addEntryToy, tickEntryScene } from './entry-scene.js';
import { pinRigidBody } from './rigid-grip.js';
import { EntryToolSequence } from './entry-tool-sequence.js';
import { BloomShow } from './bloom-show.js';
import {
  bloom as triggerBloom,
  storm as applyStorm,
} from './workshop-powers.js';
const { Body, World, SoftBody, area, centroid, pointIn, hull, split } = Physics;
const { rand, pick, clamp, dist } = math;
const TAU = Math.PI * 2;
let entityID = 1;
class Game {
  constructor(canvas, settings = {}) {
    this.canvas = canvas;
    this.random = settings.random ?? (() => Math.random());
    this.settings = {
      sound: false,
      lowPower: false,
      ...settings,
    };
    this.profile = gameProfiles[settings.profile || 'workshop'];
    this.limits = this.profile.limits;
    this.lifecycle = new AbortController();
    this.audio = new Sound();
    this.fx = new Effects(this.limits.particles);
    this.entities = new Map();
    this.vitality = new EntityDamage();
    this.companionRoster = new WorkshopCompanionRoster();
    this.budget = new EntityBudget(this);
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
    this.world.floorInset = this.profile.floorInset;
    this.world.ceiling = this.profile.ceiling;
    this.world.onImpact = (...args) => this.onImpact(...args);
    this.onChange = () => {};
    this.entrySequence =
      settings.profile === 'entry' ? new EntryToolSequence(this) : null;
    this.bloomShow = new BloomShow(this);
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
    this.gravityVector = { x: 0, y: this.profile.gravity };
    this.autoSpawn = false;
    this.slow = false;
    this.nextAuto = 0;
    this.lastCrowd = 0;
    this.audio.setEnabled(this.settings.sound);
    this.fx.low = this.settings.lowPower;
    this.bindInput();
    this.resize();
    this.renderer = new Renderer(canvas, this);
    this.loadPreset(this.profile.initialScene);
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
    const trackPixelDensity = () => {
      const resolution = matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      this.listen(
        resolution,
        'change',
        () => {
          this._scheduleResize();
          trackPixelDensity();
        },
        { once: true },
      );
    };
    trackPixelDensity();
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) this.pause('hidden');
      else this.resume('hidden');
    });
    this.listen(window, 'pagehide', () => {
      this.pause('pagehide');
    });
    this.listen(window, 'pageshow', () => this.resume('pagehide'));
    this._intersection = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) this.resume('offscreen');
      else this.pause('offscreen');
    });
    this._intersection.observe(canvas);
  }
  get paused() {
    return this.pauseReasons.size > 0;
  }
  renderOnce() {
    this.renderer.draw(performance.now() / 1000);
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
    this._assemblyMass?.clear();
    // Canvas 的 CSS 尺寸不包含场景外框，保持物理坐标与触摸坐标一致。
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const presentation = desktopPresentationScale();
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      this.settings.profile === 'entry'
        ? this.profile.maxPixelRatio
        : this.settings.lowPower
          ? 1.25
          : this.profile.maxPixelRatio,
    );
    const dpr = pixelRatio * presentation;
    // The bitmap uses real display pixels; simulation and DOM actors use logical units.
    if (
      this.renderer &&
      this.canvas.width === Math.round(r.width * pixelRatio) &&
      this.canvas.height === Math.round(r.height * pixelRatio) &&
      this.dpr === dpr
    )
      return;
    const oldW = this.W,
      oldH = this.H;
    this.W = r.width / presentation;
    this.H = r.height / presentation;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.dpr = dpr;
    this.world.resize(this.W, this.H);
    // 旋转屏幕时保留当前桌面，移动现有实体而不是重新生成场景。
    if (
      this.entities.size &&
      (Math.abs(oldW - this.W) > 0.01 || Math.abs(oldH - this.H) > 0.01)
    ) {
      this.actorWorld?.opening?.stop();
      for (const e of this.entities.values()) {
        const p = this.position(e),
          x = clamp((p.x / oldW) * this.W, 20, this.W - 20),
          y = clamp(
            (p.y / oldH) * this.H,
            this.world.ceiling + 2,
            this.H - this.world.floorInset - 2,
          );
        for (const b of this.bodies(e)) {
          b.x += x - p.x;
          b.y += y - p.y;
          b.wake();
          b.sync();
        }
      }
      this.cancelPointers();
      this.press = null;
      resizeScene(this, oldW, oldH);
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
    return this.budget.reserve({
      bodies: extra,
      entities: 1,
      softBodies: soft ? 1 : 0,
    });
  }
  reserveParts(bodies, soft = false) {
    return this.budget.reserve(
      { bodies, entities: soft ? 1 : bodies, softBodies: soft ? 1 : 0 },
      true,
    );
  }
  ownedBodyCount() {
    return this.budget.measure().bodies;
  }
  addRigid(body, material = 'candy', options = {}) {
    if (!this.limitOK()) return null;
    const m = config.materials[material] || config.materials.candy;
    const e = {
      id: entityID++,
      kind: 'rigid',
      body,
      material,
      color: options.color || materialColor(material),
      born: this.time,
      hp: options.hp ?? m.toughness,
      maxHp: options.maxHp ?? options.hp ?? m.toughness,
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
    this.vitality.bind(String(e.id), e, {
      maxHp: e.maxHp,
      defense: e.actorKind
        ? companionAttributes[e.actorKind].defense
        : e.planet
          ? objectDefense.planet
          : e.ufo
            ? objectDefense.ufo
            : 1,
      kind: e.actorKind,
    });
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
        color: options.color || materialColor(material),
        born: this.time,
        hp: options.hp ?? m.toughness,
        maxHp: options.maxHp ?? options.hp ?? m.toughness,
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
    this.vitality.bind(String(e.id), e, {
      maxHp: e.maxHp,
      defense: e.actorKind
        ? companionAttributes[e.actorKind].defense
        : e.planet
          ? objectDefense.planet
          : e.ufo
            ? objectDefense.ufo
            : 1,
      kind: e.actorKind,
    });
    return e;
  }
  spawn(material, x, y, size = 36, shape = 'square', options = {}) {
    if (toyPartCounts[material] && material !== 'house') {
      this.buildToy(material, x, y, size * 2);
      return null;
    }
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
    if (e?.sceneAnchored) this.releaseKit(e.structure);
    if (e?.structure)
      for (const q of this.entities.values())
        if (q.structure === e.structure)
          for (const b of this.bodies(q)) b.wake();
  }
  remove(e) {
    if (!e || !this.entities.has(e.id)) return;
    if (e.ufo)
      for (const q of this.entities.values())
        if (q.abduction?.ship === e.id) this.releaseAbduction(q);
    if (e.structure) this.releaseKit(e.structure);
    for (const [id, g] of this.grips)
      if (g.entity === e) {
        this.grips.delete(id);
        const p = this.pointers.get(id);
        if (p) p.entity = null;
      }
    if (e.kind === 'soft') this.world.removeSoft(e.soft);
    else this.world.remove(e.body);
    this.vitality.forget(String(e.id));
    this.entities.delete(e.id);
    this.damageQueue.delete(e.id);
    if (e.workshopActor) this.actorWorld?.publish(true);
  }
  clear() {
    this.bloomShow.clear();
    this.entrySequence?.clear();
    this.stormEmission = 0;
    this.actorWorld?.dispose();
    this.actorWorld = null;
    this.settings.onActors?.([]);
    this.press = null;
    this.world.bounds = this.world.bounds.filter((body) => !body.press);
    this.rainUntil = this.nextRain = 0;
    this.eggAssemblies = [];
    this.planetBlasts = [];
    this._eggSnapshot = [];
    this._eggHeld?.clear();
    this._eggClaims?.clear();
    this._eggCounts?.clear();
    this.sceneLinks = [];
    this.actorSpawns = undefined;
    this.villageConnections = null;
    this._assemblyMass = new Map();
    this.autoSpawn = false;
    this.cancelPointers();
    this.hammerPoint = null;
    this.vitality.clear();
    this.entities.clear();
    this.world.clear();
    this.spawnQueue = [];
    this.damageQueue.clear();
    this.fx.clear();
    this.renderer?.draw(this.time);
    this.onChange();
  }
  loadPreset(id) {
    for (const e of this.actorWorld?.actors || [])
      this.companionRoster.remember(
        e.actorKind,
        e.actor.expression,
        e.actor.tone,
      );
    this.companionRoster.setScene(id);
    this.clear();
    this.waitingForInput = false;
    this.preset = id;
    this.setTool('hand');
    this.updateGravity();
    const W = this.W,
      H = this.H;
    if (id === 'entry') {
      buildEntryScene(this);
    } else if (id === 'welcome') {
      this.buildWelcomeStudio();
    } else if (id === 'glass') {
      this.buildGlassStudio();
    } else if (id === 'jelly') {
      const rx = (W - 36) * 0.5,
        ry = Math.max(20, (H - this.world.ceiling - 35) * 0.5),
        cy = (H + this.world.ceiling - 15) * 0.5;
      this.addSoft(
        Array.from({ length: 32 }, (_, i) => ({
          x: W * 0.5 + Math.cos((i / 32) * TAU) * rx,
          y: cy + Math.sin((i / 32) * TAU) * ry,
        })),
        {
          material: 'jelly',
          color: '#FF69B4',
          hp: objectHealth.largeJelly,
          maxHp: objectHealth.largeJelly,
        },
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
      this.buildClayStudio();
    } else if (id === 'space') {
      this.buildFloatingStudio();
    }
    this.actorWorld = new WorkshopActorWorld(this);
    this.renderer?.invalidateBackground();
    this.renderer?.draw(this.time);
    this.onChange();
  }
  addEntryToy() {
    if (this.preset === 'entry') addEntryToy(this);
  }
  setEntryMushroom(visible) {
    if (this.preset !== 'entry') return;
    this.settings.entryMushroom = visible;
    if (!visible) {
      for (const e of [...(this.actorWorld?.actors ?? [])])
        if (e.actorKind === 'moss' && this.entities.has(e.id))
          this.actorWorld.burst(e);
    } else this.actorWorld?.spawnActor('moss', 0, true);
  }
  setTool(id) {
    if (!this.profile.tools.includes(id)) return false;
    this.cancelPointers();
    this.tool = id;
    this.movePress(1 / 120);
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
        size * 1.25 + 6,
        (this.W - size - 20) / Math.max(1, columns - 1),
      );
      const x = point
        ? point.x
        : this.W / 2 + ((i % columns) - (columns - 1) / 2) * spacing;
      const y = point
        ? point.y
        : 55 +
          size * 0.6 +
          Math.floor(i / columns) *
            Math.min(size * 1.25 + 6, (this.H * 0.5) / rows);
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
  randomSpawn(...args) {
    return toyAssemblies.randomSpawn(this, ...args);
  }
  crowdPop(e) {
    const p = this.position(e);
    this.fx.burst(p.x, p.y, e.color, 'jelly', 16, 0.8);
    this.audio.play(e.material);
    this.remove(e);
  }
  makeRoom(material) {
    const soft = !!config.materials[material]?.soft;
    return this.reserveParts(soft ? 21 : toyPartCounts[material] || 1, soft);
  }
  onImpact(a, b, speed, p) {
    this.actorWorld?.wakeOnImpact(a, b, speed);
    specialToys.impactSpecialToys(this, a, b, speed, p);
    for (const [body, other] of [
      [a, b],
      [b, a],
    ])
      if (
        body.entity?.structure &&
        body.group &&
        !this.actorWorld?.protectsScenery(body, other) &&
        this.impactStrength(body, other, speed) > 320
      )
        this.releaseKit(body.entity.structure);
    for (const body of [a, b]) {
      const other = body === a ? b : a,
        impact = this.impactStrength(body, other, speed);
      const e = body.entity;
      if (!e || !this.entities.has(e.id) || e.bomb) continue;
      if (this.actorWorld?.protectsScenery(body, other)) continue;
      if (impact > 160) this.wakeStructure(e);
      if (impact > 110) this.audio.play('hit', Math.min(1, impact / 400));
      if (e.kind === 'soft') {
        e.flash = Math.max(e.flash, Math.min(0.6, impact / 1100));
        continue;
      }
      if (this.time - e.born < 1 || this.time - e.lastImpact < 0.22) continue;
      const damage = impactDamage(
        speed,
        e.actorKind ? 'companion' : e.material,
        {
          scale: e.sizeReference?.scale ?? 1,
          sourceMass: other?.mass,
          targetMass:
            e.structure && body.group ? this.assemblyMass(body) : body.mass,
        },
      );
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
    if (speed > 280 && this.time - (this.sparkTime || 0) > 0.06) {
      this.sparkTime = this.time;
      this.fx.burst(
        p.x,
        p.y,
        a.entity?.color || b.entity?.color || '#A5DDE4',
        'spark',
        Math.min(9, Math.floor(speed / 75)),
        0.35,
      );
    }
  }
  impactStrength(body, other, speed) {
    // Light cloth or glass chips should not unlock a large assembled structure.
    if (!other?.entity || other.static) return speed;
    let mass = body.mass;
    if (body.group && body.entity?.structure) {
      this._assemblyMass ??= new Map();
      if (!this._assemblyMass.has(body.group))
        this._assemblyMass.set(
          body.group,
          [...this.entities.values()]
            .filter((e) => e.structure === body.entity.structure)
            .reduce(
              (sum, e) => sum + this.bodies(e).reduce((n, b) => n + b.mass, 0),
              0,
            ),
        );
      mass = this._assemblyMass.get(body.group);
    }
    return speed * Math.sqrt(Math.min(1, other.mass / Math.max(0.06, mass)));
  }
  assemblyMass(body) {
    if (!body.group || !body.entity?.structure) return body.mass;
    this.impactStrength(body, body, 1);
    return this._assemblyMass.get(body.group) ?? body.mass;
  }
  damage(e, amount, p, source = 'hammer') {
    if (!this.entities.has(e.id)) return;
    if (e.workshopActor && !this.actorWorld?.canHurt(e)) return;
    const result = this.vitality.settle(
      String(e.id),
      { kind: source, amount },
      this.time * 1000,
    );
    if (!result.accepted || !(amount > 0)) return;
    const applied = result.damage;
    if (e.workshopActor) this.actorWorld.hurt(e, p, source);
    if (e.structure && e.body?.group) this.releaseKit(e.structure);
    this.wakeStructure(e);
    if (e.bomb) {
      this.explode(e.body.x, e.body.y);
      this.remove(e);
      return;
    }
    if (specialToys.damageSpecialToy(this, e, applied, p, source)) return;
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
    if (e.workshopActor) return this.actorWorld?.burst(e);
    if (specialToys.shatterSpecialToy(this, e)) return;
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
            hp: objectHealth.fragment,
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
        if (this.ownedBodyCount() >= this.limits.bodies) break;
        const c = centroid(part),
          m = config.materials[e.material],
          body = Body.fromPolygon(part, {
            density: m.density * (e.fragmentDensity ?? 1),
          });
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
  slice(...args) {
    return cutTool.slice(this, ...args);
  }
  hammer(p, power = 1) {
    if (this.time - this.lastHammer < 0.17) return;
    this.lastHammer = this.time;
    this.hammerPoint = { ...p, t: this.time, heavy: power > 1 };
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
      this.damage(
        e,
        (e.kind === 'soft' ? toolDamage.softHammer : toolDamage.hammer) * power,
        p,
        'hammer',
      );
    }
  }
  dropBomb(p) {
    if (
      this.time - this.lastBomb < 0.3 ||
      [...this.entities.values()].filter((e) => e.bomb).length >=
        this.profile.bomb.count
    )
      return;
    this.lastBomb = this.time;
    if (!this.makeRoom('rubber')) return;
    const bomb = this.profile.bomb;
    const e = this.addRigid(Body.circle(p.x, p.y, bomb.radius), 'rubber', {
      color: '#453B64',
      bomb: true,
      detonateAt: this.time + bomb.fuse,
      ttl: 4,
      detail: 'bomb',
    });
    if (e) {
      e.body.bounce = 0.55;
      e.body.vx = rand(-30, 30);
      this.audio.play('spawn');
    }
  }
  bloom(p) {
    triggerBloom(this, p);
  }
  get entryEffects() {
    return this.entrySequence?.active ?? { megabomb: false, storm: false };
  }
  triggerEntryEffect(tool) {
    return this.entrySequence?.start(tool) ?? false;
  }
  explode(x, y, power = this.profile.bomb.power) {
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
        this.damage(
          e,
          (1 - d / r) * toolDamage.bomb * power,
          { x: pos.x, y: pos.y },
          'bomb',
        );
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
    bindGameInput(this);
  }
  cancelPointers() {
    for (const id of this.pointers.keys())
      if (this.canvas.hasPointerCapture?.(id))
        this.canvas.releasePointerCapture(id);
    this.grips.clear();
    this.pointers.clear();
    this.primary = null;
    for (const s of this.world.soft) {
      s.grips = [];
      s.molding = false;
    }
  }
  pinRigid(g) {
    pinRigidBody(g);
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
    if (this.paused) return;
    this.actorWorld?.beforeStep(dt);
    sceneInteractions.beforeSceneStep(this, dt);
    this.updateGravity();
    this.movePress(dt);
    this.tickEggs(dt);
    this.time += dt;
    this.bloomShow.step();
    this.vitality.step(this.time * 1000);
    for (const id of this.vitality.takeChanges()) {
      const e = this.entities.get(Number(id));
      if (e && e.hp <= 0) this.shatter(e, this.position(e), 'burning');
    }
    if (this.preset === 'entry') {
      tickEntryScene(this);
      this.entrySequence?.step(dt);
    }
    this.updateGravity();
    if (this.autoSpawn && this.time >= this.nextAuto) {
      this.nextAuto = this.time + 1.1;
      this.randomSpawn(Math.floor(rand(1, 3)));
    }
    if (this.spawnQueue.length) {
      for (let i = 0; i < 3 && this.spawnQueue.length; i++) {
        const q = this.spawnQueue[0];
        if (q.retryAt > this.time) break;
        const position = findSpawnPosition(this, q);
        if (!position) {
          q.retryAt = this.time + 0.15;
          break;
        }
        if (!this.makeRoom(q.material)) break;
        this.spawnQueue.shift();
        this.spawn(q.material, position.x, position.y, q.size, q.shape);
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
        applyStorm(this, p, dt);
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
          if (hit) this.damage(hit, toolDamage.laser, p, 'laser');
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
            !e.workshopActor &&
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
    this.solveEggAssemblies();
    this.enforcePress(dt);
    sceneInteractions.afterSceneStep(this);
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
  setLocale(locale) {
    this.settings.locale = locale;
  }
  bindActor(id, node) {
    this.actorWorld?.bind(id, node);
  }
  getActorPositions() {
    const rect = this.canvas.getBoundingClientRect();
    return (this.actorWorld?.actors || [])
      .filter((e) => this.entities.has(e.id))
      .map((e) => ({
        kind: e.actorKind,
        x: rect.x + (e.body.x / this.W) * rect.width,
        y: rect.y + (e.body.y / this.H) * rect.height,
      }));
  }
  bindActorBubble(id, node) {
    this.actorWorld?.bindBubble(id, node);
  }
  nudgeActor(id, key) {
    this.actorWorld?.nudge(id, key);
  }
  setGravity(x, y) {
    if (!Number.isFinite(x + y)) return;
    if (
      ['welcome', 'castle'].includes(this.preset) &&
      Math.abs(this.gravityVector.x - x) + Math.abs(this.gravityVector.y - y) >
        3
    ) {
      const groups = new Set(
        [...this.entities.values()]
          .filter(
            (e) =>
              (e.sceneToy === 'village' || e.sceneCastle) && e.sceneAnchored,
          )
          .map((e) => e.structure),
      );
      for (const group of groups) this.releaseKit(group);
    }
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
  setSlow(enabled) {
    this.slow = Boolean(enabled);
    this.onChange();
  }
  dispose() {
    this.running = false;
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this._resizeFrame);
    this.lifecycle.abort();
    this._observer?.disconnect();
    this._intersection?.disconnect();
    this.onChange = () => {};
    this.clear();
    this.audio.setBlocked(true);
    this.audio.ctx?.close().catch(() => {});
  }
  movePress(...args) {
    return pressTool.movePress(this, ...args);
  }
  enforcePress(...args) {
    return pressTool.enforcePress(this, ...args);
  }
  crushClosedPress(...args) {
    return pressTool.crushClosedPress(this, ...args);
  }
  releaseKit(...args) {
    return toyAssemblies.releaseKit(this, ...args);
  }
  buildToy(...args) {
    return toyAssemblies.buildToy(this, ...args);
  }
  startToyRain(...args) {
    return toyAssemblies.startToyRain(this, ...args);
  }
  emitToyRain(...args) {
    return toyAssemblies.emitToyRain(this, ...args);
  }
  makeEggToy(...args) {
    return toyAssemblies.makeEggToy(this, ...args);
  }
  spawnEggBatch(...args) {
    return toyAssemblies.spawnEggBatch(this, ...args);
  }
  solveEggAssemblies(...args) {
    return toyAssemblies.solveEggAssemblies(this, ...args);
  }
  linkAssembly(...args) {
    return toyAssemblies.linkAssembly(this, ...args);
  }
  buildCastle(...args) {
    return toyScenes.buildCastle(this, ...args);
  }
  buildOrbit(...args) {
    return toyScenes.buildOrbit(this, ...args);
  }
  buildCarnival(...args) {
    return toyScenes.buildCarnival(this, ...args);
  }
  buildWelcomeStudio(...args) {
    return toyScenes.buildWelcomeStudio(this, ...args);
  }
  buildGlassStudio(...args) {
    return toyScenes.buildGlassStudio(this, ...args);
  }
  buildFloatingStudio(...args) {
    return toyScenes.buildFloatingStudio(this, ...args);
  }
  buildClayStudio(...args) {
    return toyScenes.buildClayStudio(this, ...args);
  }
  updatePlanetExpression(...args) {
    return specialToys.updatePlanetExpression(this, ...args);
  }
  chooseSaucerTarget(...args) {
    return specialToys.chooseSaucerTarget(this, ...args);
  }
  rayHitsSpecial(...args) {
    return specialToys.rayHitsSpecial(this, ...args);
  }
  tickEggs(...args) {
    return specialToys.tickEggs(this, ...args);
  }
  spawnRingPlanet(...args) {
    return specialToys.spawnRingPlanet(this, ...args);
  }
  spawnCurio(kind) {
    return spawnCurio(this, kind);
  }
  startBloomShow() {
    return this.bloomShow.start();
  }
  get bloomShowActive() {
    return this.bloomShow.active;
  }
  breakPlanetRing(...args) {
    return specialToys.breakPlanetRing(this, ...args);
  }
  detonatePlanet(...args) {
    return specialToys.detonatePlanet(this, ...args);
  }
  spawnFlyingSaucer(...args) {
    return specialToys.spawnFlyingSaucer(this, ...args);
  }
  releaseAbduction(...args) {
    return specialToys.releaseAbduction(this, ...args);
  }
  captureEntity(...args) {
    return specialToys.captureEntity(this, ...args);
  }
  sceneTap(...args) {
    return sceneInteractions.sceneTap(this, ...args);
  }
}
export { Game };
