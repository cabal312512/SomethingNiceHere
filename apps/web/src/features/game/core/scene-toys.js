import { Physics } from './physics.js';
import { math } from './config.js';

const { Body } = Physics;
const { clamp } = math;
const TAU = Math.PI * 2;
const colors = ['#38D7E8', '#B67AFF', '#FF658F', '#38DCA8', '#FFD43B'];

function shade(color, amount) {
  const rgb = parseInt(color.slice(1), 16),
    target = amount > 0 ? 255 : 0;
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255].map((value) =>
    Math.round(value + (target - value) * Math.abs(amount)),
  );
  return `rgb(${channels.join(',')})`;
}

function outline(c, points) {
  const first = points[0],
    last = points.at(-1);
  c.beginPath();
  c.moveTo((first.x + last.x) / 2, (first.y + last.y) / 2);
  for (let i = 0; i < points.length; i++) {
    const p = points[i],
      q = points[(i + 1) % points.length];
    c.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  c.closePath();
}

function shapePoints(x, y, size, shape) {
  return Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * TAU - Math.PI / 2;
    let r = 1;
    if (shape === 'flower') r = 0.88 + 0.18 * Math.cos(5 * (a + Math.PI / 2));
    if (shape === 'star') r = 0.84 + 0.2 * Math.cos(5 * (a + Math.PI / 2));
    if (shape === 'cloud')
      r = Math.sin(a) < 0 ? 0.94 + 0.13 * Math.cos(6 * a) : 0.84;
    if (shape === 'cat') {
      const ear = (angle) =>
        Math.exp(
          -((Math.atan2(Math.sin(a - angle), Math.cos(a - angle)) / 0.3) ** 2),
        );
      r = 0.85 + 0.62 * (ear(-2.25) + ear(-0.89));
    }
    return {
      x: x + Math.cos(a) * size * r,
      y: y + Math.sin(a) * size * r * (shape === 'cloud' ? 0.68 : 0.88),
    };
  });
}

export function installSceneToys(Game, Renderer) {
  const G = Game.prototype,
    R = Renderer.prototype;

  G.buildWelcomeStudio = function () {
    const { W, H } = this,
      // Match the assembly boundary so the first step never nudges the village.
      floor = H - 18;
    const unit = Math.min(W / 470, (H - 65) / 330, 1.45);
    const displays = new Map();
    const add = (body, material, color, group, part = '') => {
      const e = this.addRigid(body, material, {
        color,
        structure: group,
        detail: 'village',
        sceneToy: 'village',
        villagePart: part,
        face: false,
      });
      if (!e) return null;
      body.group = group;
      body._sceneInvInertia = body.invInertia;
      body.static = true;
      body.invMass = body.invInertia = 0;
      e.sceneAnchored = true;
      if (!displays.has(group)) displays.set(group, []);
      displays.get(group).push(e);
      return e;
    };
    const box = (x, y, w, h, material, color, group, part = '') =>
      add(Body.rectangle(x, y, w, h), material, color, group, part);

    // A little pinwheel with four real glass blades, separate from its steady stand.
    const mx = W * 0.19,
      radius = 49 * unit,
      my = floor - 113 * unit;
    const stand = 'village-stand-' + this.time,
      rotor = 'village-rotor-' + this.time;
    this.villageConnections = new Map([
      [stand, rotor],
      [rotor, stand],
    ]);
    box(
      mx,
      floor - 52 * unit,
      10 * unit,
      104 * unit,
      'wood',
      '#56CFAF',
      stand,
      'stem',
    );
    box(
      mx,
      floor - 5 * unit,
      57 * unit,
      9 * unit,
      'wood',
      '#A078FF',
      stand,
      'plinth',
    );
    const hub = add(
      Body.circle(mx, my, 9 * unit),
      'candy',
      '#FFD43B',
      rotor,
      'hub',
    );
    if (hub) hub.villageRotor = 0.32;
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4;
      const point = (r, t) => ({
        x: mx + Math.cos(a + t) * r,
        y: my + Math.sin(a + t) * r,
      });
      add(
        Body.fromPolygon([
          point(radius * 0.16, -0.25),
          point(radius * 0.82, -0.53),
          point(radius * 1.11, -0.09),
          point(radius * 0.68, 0.32),
        ]),
        'glass',
        colors[i],
        rotor,
        'blade',
      );
    }

    // The doorway is open. Every wall, window and roof piece belongs to the toy.
    const hx = W * 0.78,
      hw = 115 * unit,
      house = 'village-house-' + this.time;
    for (const sign of [-1, 1])
      for (let row = 0; row < 3; row++) {
        box(
          hx + sign * hw * 0.36,
          floor - hw * (0.09 + row * 0.18),
          hw * 0.25,
          hw * 0.175,
          row === 1 ? 'glass' : 'candy',
          row === 1 ? '#3CD8F1' : sign < 0 ? '#38DCA8' : '#A477FF',
          house,
          row === 1 ? 'window' : 'wall',
        );
      }
    box(
      hx,
      floor - hw * 0.6,
      hw * 1.07,
      hw * 0.11,
      'wood',
      '#F0DFC3',
      house,
      'lintel',
    );
    add(
      Body.fromPolygon([
        { x: hx - hw * 0.61, y: floor - hw * 0.665 },
        { x: hx, y: floor - hw * 1.02 },
        { x: hx + hw * 0.61, y: floor - hw * 0.665 },
      ]),
      'candy',
      '#FF658F',
      house,
      'roof',
    );
    box(
      hx,
      floor - 3 * unit,
      hw * 0.43,
      6 * unit,
      'glass',
      '#38D7E8',
      house,
      'step',
    );

    // Five coloured bridge slats and tiny rails invite the first nudge.
    const bx = W * 0.49,
      bw = 103 * unit,
      bridge = 'village-bridge-' + this.time;
    for (const sign of [-1, 1]) {
      box(
        bx + sign * bw * 0.39,
        floor - 10 * unit,
        13 * unit,
        20 * unit,
        'wood',
        '#56CFAF',
        bridge,
        'foot',
      );
      box(
        bx + sign * bw * 0.46,
        floor - 31 * unit,
        5 * unit,
        37 * unit,
        'wood',
        '#38DCA8',
        bridge,
        'post',
      );
      add(
        Body.circle(bx + sign * bw * 0.46, floor - 51 * unit, 4 * unit),
        'candy',
        '#EFCEAA',
        bridge,
        'finial',
      );
    }
    for (let i = 0; i < 5; i++)
      box(
        bx + (i - 2) * bw * 0.19,
        floor - 23 * unit,
        bw * 0.183,
        10 * unit,
        'glass',
        colors[i],
        bridge,
        'slat',
      );
    box(
      bx,
      floor - 43 * unit,
      bw * 0.9,
      4 * unit,
      'wood',
      '#71DBC2',
      bridge,
      'rail',
    );

    // Sleeping soft bodies stay intact until they are picked up or bumped.
    const cloudRadius = 61 * unit,
      cloudY = Math.max(70, H * 0.28);
    const cloud = this.addSoft(
      [
        [-0.83, 0.29],
        [-1, 0.12],
        [-0.98, -0.15],
        [-0.78, -0.33],
        [-0.64, -0.33],
        [-0.65, -0.57],
        [-0.45, -0.81],
        [-0.18, -0.78],
        [0, -0.63],
        [0.19, -0.88],
        [0.45, -0.84],
        [0.64, -0.61],
        [0.63, -0.35],
        [0.87, -0.31],
        [1.04, -0.08],
        [1.02, 0.15],
        [0.83, 0.31],
        [0.5, 0.38],
        [0.13, 0.4],
        [-0.29, 0.4],
        [-0.58, 0.37],
      ].map(([x, y]) => ({
        x: W * 0.49 + x * cloudRadius,
        y: cloudY + y * cloudRadius,
      })),
      {
        material: 'foam',
        color: '#DFF6FF',
        sceneToy: 'village-cloud',
        clayShape: 'cloud',
      },
    );
    if (cloud)
      for (const b of cloud.soft.bodies) {
        b.sleeping = true;
        b.sleep = 2;
      }
    const sky = 'village-sun-' + this.time;
    add(
      Body.circle(W * 0.82, Math.max(58, H * 0.19), 19 * unit),
      'candy',
      '#FFD43B',
      sky,
      'sun',
    );
    const kx = W * 0.23,
      ky = Math.max(60, H * 0.2),
      kr = 18 * unit,
      kite = 'village-kite-' + this.time;
    add(
      Body.fromPolygon([
        { x: kx, y: ky - kr },
        { x: kx + kr * 0.67, y: ky },
        { x: kx, y: ky + kr * 1.2 },
        { x: kx - kr * 0.67, y: ky },
      ]),
      'glass',
      '#49B7FF',
      kite,
      'kite',
    );

    const balloon = 'village-balloon-' + this.time,
      ax = W * 0.52,
      ay = H * 0.53;
    add(Body.circle(ax, ay, 23 * unit), 'glass', '#A078FF', balloon, 'balloon');
    box(
      ax,
      ay + 38 * unit,
      20 * unit,
      12 * unit,
      'wood',
      '#E7CDA7',
      balloon,
      'basket',
    );
    for (const sign of [-1, 1])
      box(
        ax + sign * 8 * unit,
        ay + 25 * unit,
        2 * unit,
        18 * unit,
        'wood',
        '#D4E5D9',
        balloon,
        'cord',
      );

    for (const [i, x] of [W * 0.09, W * 0.35, W * 0.63].entries()) {
      const size = 18 * unit;
      const e = this.spawn('rubber', x, floor - size / 2, size, 'circle', {
        color: colors[(i + 2) % colors.length],
        sceneToy: 'village-marble',
        face: false,
      });
      if (e) {
        e.body.sleeping = true;
        e.body.sleep = 2;
      }
    }
    for (const [group, parts] of displays) this.linkAssembly(parts, group);
  };

  G.buildGlassStudio = function () {
    const { W, H } = this,
      floor = H - 16;
    const radius = Math.min(W * 0.205, 135, (H - 65) * 0.52),
      width = radius * 2;
    const stem = Math.min(H * 0.3, 145),
      spring = floor - stem;
    const group = 'glass-pavilion-' + this.time;
    const displays = new Map();
    const anchor = (body, color, structure = group) => {
      const e = this.addRigid(body, 'glass', {
        color,
        sceneToy: 'glass',
        structure,
        face: false,
      });
      if (e) {
        body.group = structure;
        body._sceneInvInertia = body.invInertia;
        body.static = true;
        body.invMass = body.invInertia = 0;
        e.sceneAnchored = true;
        if (!displays.has(structure)) displays.set(structure, []);
        displays.get(structure).push(e);
      }
      return e;
    };
    // A real open arch: every coloured pane can be grabbed, cut or smashed.
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        anchor(
          Body.rectangle(
            W / 2 + sign * radius * 0.86,
            floor - ((row + 0.5) * stem) / 4,
            radius * 0.26,
            stem / 4 - 1.5,
          ),
          colors[(row + (sign > 0 ? 1 : 0)) % colors.length],
        );
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 9) * Math.PI + 0.012;
      const b = Math.PI + ((i + 1) / 9) * Math.PI - 0.012;
      anchor(
        Body.fromPolygon([
          { x: W / 2 + Math.cos(a) * radius, y: spring + Math.sin(a) * radius },
          { x: W / 2 + Math.cos(b) * radius, y: spring + Math.sin(b) * radius },
          {
            x: W / 2 + Math.cos(b) * radius * 0.73,
            y: spring + Math.sin(b) * radius * 0.73,
          },
          {
            x: W / 2 + Math.cos(a) * radius * 0.73,
            y: spring + Math.sin(a) * radius * 0.73,
          },
        ]),
        colors[i % colors.length],
      );
    }
    // Tall, narrow panes topple in sequence instead of another solid square wall.
    const step = Math.min(W * 0.036, 29),
      pane = Math.min(12, step * 0.38);
    for (let i = 0; i < 6; i++) {
      const height = Math.min(H * 0.3, 134) * (0.55 + i * 0.085);
      const e = this.addRigid(
        Body.rectangle(
          W * 0.15 + (i - 2.5) * step,
          floor - height / 2,
          pane,
          height,
        ),
        'glass',
        { color: colors[i % colors.length], sceneToy: 'glass', face: false },
      );
      if (e) {
        e.body.sleeping = true;
        e.body.sleep = 2;
      }
    }
    const tile = Math.min(W * 0.059, 42);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 3 - row; i++) {
        const e = this.spawn(
          'glass',
          W * 0.85 + (i - (2 - row) / 2) * (tile + 2),
          floor - tile * 0.46 - row * (tile * 0.92 + 2),
          tile,
          'square',
          {
            color: colors[(i + row + 2) % colors.length],
            sceneToy: 'glass',
            face: false,
          },
        );
        if (e) {
          e.body.sleeping = true;
          e.body.sleep = 2;
        }
      }
    // Faceted sun catchers fill the upper space without adding a backdrop scene.
    for (const [i, x] of [W * 0.28, W * 0.72].entries()) {
      const y = Math.max(65, Math.min(H * 0.22, spring - radius - 45));
      const r = Math.min(W * 0.065, H * 0.095, 48);
      const pendant = 'glass-pendant-' + i + '-' + this.time;
      anchor(
        Body.fromPolygon([
          { x, y: y - r },
          { x: x + r * 0.6, y },
          { x, y: y + r },
          { x: x - r * 0.6, y },
        ]),
        colors[i * 2],
        pendant,
      );
      anchor(Body.circle(x, y - r - 12, 5), '#DBF6F2', pendant);
    }
    for (const [i, color] of ['#FF658F', '#38DCA8'].entries()) {
      const size = Math.min(width * 0.2, 37);
      const e = this.spawn(
        'superball',
        W / 2 + (i ? 1 : -1) * width * 0.16,
        floor - size / 2,
        size,
        'circle',
        { color },
      );
      if (e) {
        e.body.sleeping = true;
        e.body.sleep = 2;
      }
    }
    for (const [structure, parts] of displays)
      this.linkAssembly(parts, structure);
  };

  G.buildFloatingStudio = function () {
    const { W, H } = this,
      unit = Math.min(W / 430, (H - 65) / 400, 1.4);
    this.sceneLinks = [];
    const moon = this.spawn('jelly', W * 0.5, H * 0.47, 115 * unit, 'circle', {
      color: '#62E999',
      sceneToy: 'moon',
    });
    if (moon) moon.seed = 0.7;
    const chains = [
      [
        [0.12, 0.22],
        [0.23, 0.17],
        [0.34, 0.22],
        [0.42, 0.15],
      ],
      [
        [0.62, 0.21],
        [0.75, 0.26],
        [0.86, 0.2],
        [0.9, 0.33],
      ],
      [
        [0.15, 0.73],
        [0.28, 0.8],
        [0.4, 0.73],
        [0.52, 0.81],
        [0.64, 0.74],
        [0.79, 0.8],
      ],
    ];
    for (const [row, points] of chains.entries()) {
      let previous;
      for (const [i, [px, py]] of points.entries()) {
        const e = this.spawn(
          i % 3 === 0 ? 'rubber' : 'glass',
          W * px,
          Math.max(55, H * py),
          (i % 2 ? 30 : 24) * unit,
          i % 2 ? 'hexagon' : 'circle',
          {
            color: colors[(row + i) % colors.length],
            sceneToy: 'bead',
            face: false,
          },
        );
        if (!e) continue;
        e.body.vx = (row % 2 ? -1 : 1) * 6;
        e.body.vy = row === 2 ? -3 : 3;
        e.body.omega = (i % 2 ? -1 : 1) * 0.16;
        if (previous)
          this.sceneLinks.push({
            a: previous,
            b: e,
            rest: math.dist(previous.body, e.body),
          });
        previous = e;
      }
    }
    for (const [i, [px, py]] of [
      [0.13, 0.48],
      [0.85, 0.53],
      [0.5, 0.18],
      [0.51, 0.89],
    ].entries()) {
      const e = this.spawn(
        'glass',
        W * px,
        Math.max(55, H * py),
        (21 + i * 2) * unit,
        'triangle',
        {
          color: colors[(i + 1) % colors.length],
          sceneToy: 'bead',
          face: false,
        },
      );
      if (e) {
        e.body.vx = i % 2 ? 8 : -8;
        e.body.vy = i % 2 ? -4 : 4;
        e.body.omega = 0.22;
      }
    }
  };

  G.buildClayStudio = function () {
    const { W, H } = this,
      narrow = W < 550;
    const r = Math.min(
      W * (narrow ? 0.19 : 0.13),
      H * (narrow ? 0.135 : 0.24),
      105,
    );
    const toys = narrow
      ? [
          [0.28, 0.31],
          [0.72, 0.32],
          [0.5, 0.61],
        ]
      : [
          [0.22, 0.49],
          [0.5, 0.47],
          [0.78, 0.49],
        ];
    for (const [i, [px, py]] of toys.entries()) {
      const shape = ['cat', 'flower', 'cloud'][i];
      const e = this.addSoft(
        shapePoints(W * px, Math.max(70, H * py), r, shape),
        {
          material: i === 2 ? 'foam' : 'clay',
          color: ['#B67AFF', '#FF658F', '#38DCA8'][i],
          sceneToy: 'clay',
          clayShape: shape,
        },
      );
      if (e)
        for (const b of e.soft.bodies) {
          b.sleeping = true;
          b.sleep = 2;
        }
    }
    const rollerWidth = Math.min(W * 0.29, 140);
    const e = this.addRigid(
      Body.rectangle(W * 0.5, H - 38, rollerWidth, 20),
      'wood',
      { color: '#EACAA2', detail: 'roller', sceneToy: 'roller', face: false },
    );
    if (e) {
      e.body.sleeping = true;
      e.body.sleep = 2;
    }
    for (const [i, px] of [0.15, 0.85].entries()) {
      const e = this.addSoft(shapePoints(W * px, H * 0.79, r * 0.38, 'star'), {
        material: 'clay',
        color: colors[i + 2],
        sceneToy: 'clay',
        clayShape: 'star',
      });
      if (e)
        for (const b of e.soft.bodies) {
          b.sleeping = true;
          b.sleep = 2;
        }
    }
  };

  const wake = G.wakeStructure;
  G.wakeStructure = function (e) {
    if (['glass', 'village'].includes(e?.sceneToy) && e.sceneAnchored)
      this.releaseKit(e.structure);
    return wake.call(this, e);
  };
  const releaseKit = G.releaseKit;
  G.releaseKit = function (group) {
    releaseKit.call(this, group);
    const connected = this.villageConnections?.get(group);
    if (connected) releaseKit.call(this, connected);
  };
  const setGravity = G.setGravity;
  G.setGravity = function (x, y) {
    if (
      this.preset === 'welcome' &&
      Number.isFinite(x + y) &&
      Math.abs(this.gravityVector.x - x) + Math.abs(this.gravityVector.y - y) >
        3
    ) {
      const groups = new Set(
        [...this.entities.values()]
          .filter((e) => e.sceneToy === 'village' && e.sceneAnchored)
          .map((e) => e.structure),
      );
      for (const group of groups) this.releaseKit(group);
    }
    return setGravity.call(this, x, y);
  };
  const clear = G.clear;
  G.clear = function () {
    this.sceneLinks = [];
    this.villageConnections = null;
    return clear.call(this);
  };

  const bindInput = G.bindInput;
  G.bindInput = function () {
    bindInput.call(this);
    const taps = new Map();
    this.listen(this.canvas, 'pointerdown', (event) => {
      if (
        event.button > 0 ||
        this.paused ||
        this.tool !== 'hand' ||
        !['space', 'clay'].includes(this.preset)
      )
        return;
      const r = this.canvas.getBoundingClientRect();
      const p = { x: event.clientX - r.left, y: event.clientY - r.top };
      if (!this.pick(p))
        taps.set(event.pointerId, {
          ...p,
          at: performance.now(),
          preset: this.preset,
        });
    });
    this.listen(this.canvas, 'pointercancel', (event) =>
      taps.delete(event.pointerId),
    );
    this.listen(this.canvas, 'pointerup', (event) => {
      const tap = taps.get(event.pointerId);
      taps.delete(event.pointerId);
      if (
        !tap ||
        this.paused ||
        this.tool !== 'hand' ||
        tap.preset !== this.preset ||
        performance.now() - tap.at > 350
      )
        return;
      const r = this.canvas.getBoundingClientRect();
      if (
        Math.hypot(
          event.clientX - r.left - tap.x,
          event.clientY - r.top - tap.y,
        ) > 9
      )
        return;
      this.sceneTap(tap);
    });
  };
  G.sceneTap = function (p) {
    if (this.preset === 'space') {
      for (const e of this.entities.values())
        for (const b of this.bodies(e)) {
          const dx = b.x - p.x,
            dy = b.y - p.y,
            d = Math.hypot(dx, dy);
          if (d > 0.1 && d < 240 && !b.static) {
            const kick = 78 * (1 - d / 240);
            b.vx += (dx / d) * kick;
            b.vy += (dy / d) * kick;
            b.wake();
          }
        }
      this.fx.ring(p.x, p.y, '#DBFFF2', 76);
      this.audio.play('jelly', 0.2);
    } else if (this.preset === 'clay' && this.world.soft.length < 9) {
      const size = clamp(Math.min(this.W, this.H) * 0.065, 16, 28);
      const e = this.addSoft(
        shapePoints(
          clamp(p.x, size + 10, this.W - size - 10),
          clamp(p.y, this.world.ceiling + size + 8, this.H - size - 22),
          size,
          'star',
        ),
        {
          material: 'clay',
          color: colors[this.world.soft.length % colors.length],
          sceneToy: 'clay',
          clayShape: 'star',
        },
      );
      if (e) this.fx.ring(p.x, p.y, e.color, 25);
    }
  };
  const step = G.step;
  G.step = function (dt) {
    if (this.paused) return;
    for (const e of this.entities.values()) {
      if (e.villageRotor && e.sceneAnchored && e.body.group === e.structure) {
        e.body.angle += e.villageRotor * dt;
        e.body.sync();
      }
    }
    this.sceneLinks = (this.sceneLinks || []).filter(
      (link) => this.entities.has(link.a.id) && this.entities.has(link.b.id),
    );
    for (const link of this.sceneLinks) {
      const a = link.a.body,
        b = link.b.body,
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.max(1, Math.hypot(dx, dy));
      if (d > link.rest * 2.5) {
        link.broken = true;
        this.fx.ring((a.x + b.x) / 2, (a.y + b.y) / 2, '#DFFFF5', 18);
        continue;
      }
      const relative = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / d;
      const acceleration = clamp(
        (d - link.rest) * 8 + relative * 1.4,
        -200,
        200,
      );
      a.force(
        (dx / d) * acceleration * a.mass,
        (dy / d) * acceleration * a.mass,
      );
      b.force(
        (-dx / d) * acceleration * b.mass,
        (-dy / d) * acceleration * b.mass,
      );
      if (Math.abs(d - link.rest) > 0.3) {
        a.wake();
        b.wake();
      }
    }
    this.sceneLinks = this.sceneLinks.filter((link) => !link.broken);
    step.call(this, dt);
    if (this.preset === 'space')
      for (const e of this.entities.values()) {
        if (e.kind !== 'rigid' || !e.sceneToy) continue;
        e.trail ??= [];
        if (!e.lastTrail || this.time - e.lastTrail > 0.075) {
          e.lastTrail = this.time;
          e.trail.push({ x: e.body.x, y: e.body.y });
          if (e.trail.length > 7) e.trail.shift();
        }
      }
  };

  const backdrop = R.eggBackdrop;
  R.eggBackdrop = function (c, time) {
    backdrop.call(this, c, time);
    const g = this.game;
    if (g.preset !== 'space') return;
    c.save();
    c.lineWidth = 1.3;
    for (const { a, b, rest } of g.sceneLinks || []) {
      const p = a.body,
        q = b.body,
        mid = {
          x: (p.x + q.x) / 2,
          y: (p.y + q.y) / 2 + Math.min(10, rest * 0.08),
        };
      c.strokeStyle = '#F0FFFFA0';
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.quadraticCurveTo(mid.x, mid.y, q.x, q.y);
      c.stroke();
      const t = (time * 0.16 + a.seed) % 1;
      c.fillStyle = '#D5FFECCC';
      c.beginPath();
      c.arc(
        (1 - t) ** 2 * p.x + 2 * (1 - t) * t * mid.x + t * t * q.x,
        (1 - t) ** 2 * p.y + 2 * (1 - t) * t * mid.y + t * t * q.y,
        2,
        0,
        TAU,
      );
      c.fill();
    }
    for (const e of g.entities.values())
      for (const [i, p] of (e.trail || []).entries()) {
        c.globalAlpha = i / 32;
        c.fillStyle = e.color;
        c.beginPath();
        c.arc(p.x, p.y, 1 + i * 0.35, 0, TAU);
        c.fill();
      }
    c.restore();
  };
  const jelly = R.jelly;
  R.jelly = function (c, e, time) {
    if (!['clay', 'village-cloud'].includes(e.sceneToy))
      return jelly.call(this, c, e, time);
    const points = e.soft.polygon(),
      center = Physics.centroid(points);
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const r = Math.min(right - left, bottom - top) * 0.5;
    c.save();
    const grad = c.createLinearGradient(left, top, right, bottom);
    const cloud = e.sceneToy === 'village-cloud';
    grad.addColorStop(0, cloud ? '#FCFFFF' : shade(e.color, 0.22));
    grad.addColorStop(0.38, cloud ? '#E5F8FF' : e.color);
    grad.addColorStop(1, cloud ? '#BDE8F4' : shade(e.color, -0.12));
    outline(c, points);
    c.fillStyle = grad;
    c.shadowColor = '#49869435';
    c.shadowBlur = 9;
    c.shadowOffsetY = 4;
    c.fill();
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.strokeStyle = '#FFFFFFA0';
    c.lineWidth = 2;
    c.stroke();
    c.save();
    outline(c, points);
    c.clip();
    c.fillStyle = '#FFFFFF42';
    c.beginPath();
    c.ellipse(
      center.x - r * 0.25,
      top + (bottom - top) * 0.24,
      r * 0.24,
      Math.max(2, r * 0.06),
      -0.3,
      0,
      TAU,
    );
    c.fill();
    if (e.clayShape === 'flower') {
      c.fillStyle = '#FFF0C363';
      c.beginPath();
      c.arc(center.x, center.y, r * 0.39, 0, TAU);
      c.fill();
    }
    if (e.clayShape !== 'star')
      this.face(
        c,
        center.x,
        center.y,
        r * 0.2,
        e.soft.molding ? 0.6 : 0,
        Math.sin(time * 0.8 + e.seed * 10) > 0.998,
      );
    else {
      c.strokeStyle = '#FFFFFF70';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(center.x - r * 0.2, center.y);
      c.lineTo(center.x + r * 0.2, center.y);
      c.moveTo(center.x, center.y - r * 0.2);
      c.lineTo(center.x, center.y + r * 0.2);
      c.stroke();
    }
    c.restore();
    c.restore();
  };
  const texture = R.texture;
  R.texture = function (c, e, time) {
    if (['clay', 'village-cloud', 'roller'].includes(e.sceneToy)) return;
    texture.call(this, c, e, time);
    if (e.sceneToy !== 'village') return;
    const b = e.body,
      { w, h } = b.visualMetrics(),
      part = e.villagePart;
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    c.lineWidth = 1.4;
    if (part === 'window') {
      const r = Math.min(w, h) * 0.31;
      c.fillStyle = '#6DA4BC80';
      c.strokeStyle = '#F6FFFFDC';
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-r, 0);
      c.lineTo(r, 0);
      c.moveTo(0, -r);
      c.lineTo(0, r);
      c.stroke();
    } else if (part === 'roof') {
      c.strokeStyle = '#FFFFFF63';
      for (let i = 0; i < 3; i++) {
        const y = -h * 0.2 + i * h * 0.19,
          span = w * (0.18 + i * 0.12);
        c.beginPath();
        c.moveTo(-span, y);
        c.quadraticCurveTo(0, y + 2, span, y);
        c.stroke();
      }
    } else if (part === 'sun') {
      c.strokeStyle = '#FFF8DC8C';
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        c.beginPath();
        c.moveTo(Math.cos(a) * w * 0.35, Math.sin(a) * w * 0.35);
        c.lineTo(Math.cos(a) * w * 0.42, Math.sin(a) * w * 0.42);
        c.stroke();
      }
      this.face(
        c,
        0,
        0,
        w * 0.12,
        0,
        Math.sin(time * 0.7 + e.seed * 10) > 0.998,
      );
    } else if (part === 'kite') {
      c.strokeStyle = '#F5FFFFB8';
      c.beginPath();
      c.moveTo(0, -h * 0.47);
      c.lineTo(0, h * 0.49);
      c.moveTo(-w * 0.47, 0);
      c.lineTo(w * 0.47, 0);
      c.stroke();
      c.strokeStyle = '#DFFCF399';
      c.beginPath();
      c.moveTo(0, h * 0.5);
      c.bezierCurveTo(-w * 0.4, h * 0.9, w * 0.4, h * 1.1, 0, h * 1.4);
      c.stroke();
    } else if (part === 'balloon') {
      c.strokeStyle = '#F9FFFF8C';
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.ellipse(
          0,
          0,
          w * 0.23,
          h * 0.47,
          0,
          sign < 0 ? Math.PI / 2 : -Math.PI / 2,
          sign < 0 ? Math.PI * 1.5 : Math.PI / 2,
        );
        c.stroke();
      }
    }
    c.restore();
  };
  const rigid = R.rigid;
  R.rigid = function (c, e, time) {
    if (e.sceneToy !== 'roller') return rigid.call(this, c, e, time);
    const b = e.body,
      { w, h } = b.visualMetrics();
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    c.fillStyle = '#CDAA80';
    c.strokeStyle = '#FFFFFF9C';
    c.lineWidth = 1.3;
    c.beginPath();
    c.roundRect(-w / 2, -h * 0.2, w, h * 0.4, h * 0.2);
    c.fill();
    c.stroke();
    const barrel = c.createLinearGradient(0, -h / 2, 0, h / 2);
    barrel.addColorStop(0, '#FFF1D9');
    barrel.addColorStop(0.4, '#F1D2AA');
    barrel.addColorStop(1, '#D6AE82');
    c.fillStyle = barrel;
    c.beginPath();
    c.roundRect(-w * 0.32, -h * 0.49, w * 0.64, h * 0.98, 5);
    c.fill();
    c.stroke();
    c.strokeStyle = '#BA997741';
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * w * 0.11, -h * 0.3);
      c.lineTo(i * w * 0.11, h * 0.3);
      c.stroke();
    }
    c.restore();
  };

  // Keep sculpted shapes when rotating the device; scale their material constraints too.
  const resize = G.resize;
  G.resize = function () {
    const oldW = this.W,
      oldH = this.H;
    resize.call(this);
    if (
      !this.entities.size ||
      (Math.abs(oldW - this.W) < 2 && Math.abs(oldH - this.H) < 2)
    )
      return;
    for (const e of this.entities.values()) {
      if (
        !['clay', 'moon', 'village-cloud'].includes(e.sceneToy) ||
        e.kind !== 'soft'
      )
        continue;
      e.sizeReference ??= { width: oldW, height: oldH, scale: 1 };
      const reference = e.sizeReference;
      const next = Math.min(
        this.W / reference.width,
        (this.H - this.world.ceiling - 20) /
          Math.max(1, reference.height - this.world.ceiling - 20),
      );
      const scale = next / reference.scale;
      reference.scale = next;
      const s = e.soft,
        center = s.center;
      for (const b of s.bodies) {
        b.x = center.x + (b.x - center.x) * scale;
        b.y = center.y + (b.y - center.y) * scale;
        b.circle *= scale;
        b.area *= scale ** 2;
        b.mass *= scale ** 2;
        b.invMass = 1 / b.mass;
        b.invInertia /= scale ** 4;
        b.sync();
        this.world.contain(b);
      }
      s.radius *= scale;
      s.restArea *= scale ** 2;
      for (const link of s.links) link.rest *= scale;
    }
    for (const link of this.sceneLinks || [])
      link.rest = math.dist(link.a.body, link.b.body);
    for (const e of this.entities.values()) if (e.trail) e.trail = [];
    this.renderer?.draw(this.time);
  };
}
