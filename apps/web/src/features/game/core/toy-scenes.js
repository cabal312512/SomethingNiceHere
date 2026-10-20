import { objectHealth } from '@snh/contracts/entity-attributes';
import { Physics } from './physics.js';
const { Body } = Physics;
import { math } from './config.js';
const { clamp, pick, rand } = math;
import { config } from './config.js';
const TAU = Math.PI * 2;
import { sceneColors as colors, shapePoints } from './toy-shapes.js';
export function buildCastle(game) {
  const sx = (game.W - 28) / 1000,
    sy = Math.min(sx * 1.65, (game.H - 48) / 760),
    cx = game.W / 2,
    floor = game.H - 17,
    group = 'castle-' + game.time,
    parts = [];
  const stone = ['#B6DFEE', '#A7D5EC', '#C1C9F0', '#CDE6F2'],
    roofs = ['#A99BDD', '#84BCD8', '#B4A4E9'];
  const add = (
    body,
    color,
    role = 'stone',
    material = 'candy',
    variant = 0,
  ) => {
    const e = game.addRigid(body, material, {
      color,
      hp: objectHealth.balloon,
      maxHp: objectHealth.balloon,
      detail: 'castle',
      face: false,
      buildDetail: { role, variant },
    });
    if (e) {
      e.structure = group;
      e.sceneCastle = true;
      body.group = group;
      // Each block stays in its authored position until a real interaction releases it.
      e.sceneAnchored = true;
      body._sceneInvInertia = body.invInertia;
      body.static = true;
      body.invMass = body.invInertia = 0;
      body.sleeping = true;
      body.sleep = 2;
      body.bounce = 0.12;
      parts.push(e);
    }
    return e;
  };
  const box = (x, y, w, h, color, role = 'stone', material = 'candy', v = 0) =>
    add(
      Body.rectangle(cx + x * sx, floor - y * sy, w * sx, h * sy, {
        density: 1.05,
      }),
      color,
      role,
      material,
      v,
    );
  const poly = (pts, color, role = 'roof', material = 'wood', v = 0) =>
    add(
      Body.fromPolygon(
        pts.map(([x, y]) => ({ x: cx + x * sx, y: floor - y * sy })),
        { density: 0.85 },
      ),
      color,
      role,
      material,
      v,
    );
  const wall = (x, width, bottom, height, cols, rows, tone) => {
    const bw = width / cols,
      bh = height / rows;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const window =
          (row === 1 || row === rows - 2) &&
          ((cols === 2 && col === row % 2) ||
            (cols === 4 && (col === 0 || col === 3)));
        box(
          x - width / 2 + (col + 0.5) * bw,
          bottom + (row + 0.5) * bh,
          bw - 0.8,
          bh - 0.8,
          stone[(tone + row + col) % stone.length],
          window ? 'window' : 'stone',
          'candy',
          row + col,
        );
      }
  };
  // Rear palace and tall inner towers, followed by the lower curtain wall.
  wall(0, 236, 170, 388, 4, 5, 2);
  box(0, 566, 256, 18, '#DBD5F4', 'cornice');
  poly(
    [
      [-137, 575],
      [0, 692],
      [137, 575],
    ],
    roofs[2],
    'roof',
  );
  box(0, 700, 6, 49, '#DAAE82', 'pole', 'wood');
  poly(
    [
      [3, 727],
      [66, 715],
      [3, 700],
    ],
    '#F3AEC9',
    'flag',
  );
  for (const sign of [-1, 1]) {
    const x = sign * 186;
    wall(x, 142, 24, 481, 2, 6, sign + 1);
    box(x, 514, 164, 20, '#D8E4F3', 'cornice');
    poly(
      [
        [x - 87, 525],
        [x, 636],
        [x + 87, 525],
      ],
      roofs[sign + 1],
      'roof',
    );
    box(x, 645, 5, 47, '#DAB783', 'pole', 'wood');
    poly(
      [
        [x + 3, 670],
        [x + 53, 657],
        [x + 3, 641],
      ],
      sign < 0 ? '#A5E7D3' : '#F5C488',
      'flag',
    );
  }
  for (const sign of [-1, 1]) {
    const x = sign * 398;
    wall(x, 132, 4, 299, 2, 4, sign < 0 ? 0 : 1);
    box(x, 312, 156, 18, '#DDEDF4', 'cornice');
    poly(
      [
        [x - 82, 321],
        [x, 409],
        [x + 82, 321],
      ],
      roofs[1],
      'roof',
    );
    box(x, 419, 5, 41, '#E6C198', 'pole', 'wood');
    poly(
      [
        [x + 3, 441],
        [x + 49, 431],
        [x + 3, 416],
      ],
      sign < 0 ? '#F3B0CB' : '#A8E4D9',
      'flag',
    );
  }
  for (const sign of [-1, 1]) {
    wall(sign * 273, 164, 5, 157, 3, 3, sign < 0 ? 0 : 2);
    box(sign * 273, 171, 178, 16, '#C3D9ED', 'cornice');
    for (let i = 0; i < 4; i++)
      box(sign * 273 + (i - 1.5) * 45, 193, 24, 29, '#AECEDF', 'battlement');
  }
  // A genuine open gateway with individual wedge stones and a small bridge.
  for (const sign of [-1, 1]) wall(sign * 80, 41, 4, 92, 1, 2, 2);
  const inner = 58,
    outer = 100,
    cy = 92;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI,
      b = ((i + 1) / 9) * Math.PI,
      gap = 0.004;
    poly(
      [
        [Math.cos(a + gap) * inner, cy + Math.sin(a + gap) * inner],
        [Math.cos(a + gap) * outer, cy + Math.sin(a + gap) * outer],
        [Math.cos(b - gap) * outer, cy + Math.sin(b - gap) * outer],
        [Math.cos(b - gap) * inner, cy + Math.sin(b - gap) * inner],
      ],
      i % 2 ? '#EBD8BD' : '#F0E3CB',
      'arch',
      'candy',
      i,
    );
  }
  box(0, 10, 142, 16, '#C0AAD6', 'bridge', 'wood');
  for (const x of [-47, -23, 0, 23, 47]) box(x, 27, 15, 18, '#DDC3D7', 'tile');
  for (const sign of [-1, 1]) {
    box(sign * 109, 161, 19, 42, '#C6B3EC', 'banner');
    box(sign * 109, 186, 27, 6, '#F6DEB5', 'cornice');
  }
  game.actorSpawns = [
    {
      x: cx - inner * sx * 0.4,
      floor: floor - 36 * sy,
      maxWidth: inner * sx * 0.88,
    },
    {
      x: cx + inner * sx * 0.4,
      floor: floor - 36 * sy,
      maxWidth: inner * sx * 0.88,
    },
  ];
  if (
    Math.abs(game.world.gravityX) > 0.5 ||
    Math.abs(game.world.gravity - 850) > 0.5
  )
    game.releaseKit(group);
  return parts;
}

export function buildOrbit(game) {
  const count = game.W > 600 ? 3 : 2,
    planets = [];
  for (let i = 0; i < count; i++) {
    const e = game.spawnRingPlanet();
    if (!e) continue;
    const b = e.body;
    b.x = game.W * (count === 2 ? (i ? 0.73 : 0.28) : 0.23 + i * 0.27);
    b.y = game.H * (i % 2 ? 0.53 : 0.36);
    b.vx = i % 2 ? -35 : 35;
    b.vy = -40;
    b.sync();
    e.planet.lastVX = b.vx;
    e.planet.lastVY = b.vy;
    planets.push(e);
  }
  const n = game.W > 600 ? 37 : 25;
  for (let i = 0; i < n; i++) {
    const p = planets[i % planets.length];
    if (!p) break;
    const a = i * 2.399963,
      orb = p.body.circle + 34 + (i % 4) * 17,
      r = rand(12, 23),
      x = clamp(p.body.x + Math.cos(a) * orb, r + 8, game.W - r - 8),
      y = clamp(p.body.y + Math.sin(a) * orb, r + 23, game.H - r - 22),
      e = game.spawn(
        i % 4 === 0 ? 'superball' : i % 3 ? 'glass' : 'candy',
        x,
        y,
        r,
        pick(['triangle', 'circle', 'hexagon']),
        { color: pick(config.palette) },
      );
    if (e) {
      const speed = rand(190, 350),
        sign = i % 2 ? 1 : -1;
      e.body.vx = -Math.sin(a) * speed * sign;
      e.body.vy = Math.cos(a) * speed * sign;
      e.body.omega = rand(-4, 4);
    }
  }
  const ship = game.spawnFlyingSaucer();
  if (ship) {
    ship.body.x = game.W * 0.56;
    ship.body.y = Math.max(50, game.H * 0.16);
    ship.body.vx = 0;
    ship.body.sync();
  }
}

export function buildCarnival(game) {
  const W = game.W,
    H = game.H,
    unit = Math.min(W / 450, H / 510),
    r = 128 * unit,
    x = W * 0.37,
    y = H - 21 - r - 100 * unit,
    group = 'wheel-' + game.time,
    list = [];
  const add = (body, color, role, mat = 'candy', variant = 0) => {
    const e = game.addRigid(body, mat, {
      color,
      hp: objectHealth.clayToy,
      maxHp: objectHealth.clayToy,
      detail: 'carnival',
      face: false,
      buildDetail: { role, variant },
    });
    if (e) {
      e.structure = group;
      body.group = group;
      body.bounce = 0.18;
      list.push(e);
    }
    return e;
  };
  const anchor = (e) => {
    if (!e) return;
    e.sceneAnchored = true;
    const b = e.body;
    b._sceneInvInertia = b.invInertia;
    b.static = true;
    b.invMass = b.invInertia = 0;
  };
  const root = add(
    Body.circle(x, y, 14 * unit, { density: 1.5 }),
    '#F2C985',
    'hub',
    'wood',
  );
  if (!root) return;
  anchor(root);
  root.sceneMotor = { radius: r, speed: 0.38, group, unit };
  const support = [];
  for (const sign of [-1, 1]) {
    const footX = x + sign * r * 0.56,
      footY = H - 27,
      dx = x - footX,
      dy = y - footY,
      len = Math.hypot(dx, dy),
      b = Body.rectangle((x + footX) / 2, (y + footY) / 2, 12 * unit, len, {
        density: 1.2,
      });
    b.angle = Math.atan2(dy, dx) + Math.PI / 2;
    b.sync();
    const e = add(b, '#9CD5D3', 'support', 'wood');
    anchor(e);
    if (e) support.push(e);
  }
  const feet = add(
    Body.rectangle(x, H - 22, r * 1.48, 11 * unit),
    '#ADCBDC',
    'platform',
    'wood',
  );
  anchor(feet);
  if (feet) support.push(feet);
  const links = [],
    colors = [
      '#F1B5D2',
      '#91DCD1',
      '#AFBDEB',
      '#F4CD92',
      '#96CDEE',
      '#C6ADE8',
      '#F5BCA9',
      '#AFDEB2',
    ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU,
      dx = Math.cos(a),
      dy = Math.sin(a),
      b = Body.rectangle(x + dx * r * 0.5, y + dy * r * 0.5, 5 * unit, r, {
        density: 0.65,
      });
    b.angle = a - Math.PI / 2;
    b.sync();
    const arm = add(b, i % 2 ? '#B5BDDF' : '#E9CFA2', 'spoke', 'wood');
    if (arm)
      links.push({
        e: arm,
        dx: dx * r * 0.5,
        dy: dy * r * 0.5,
        angle: b.angle,
      });
    const bx = x + dx * r,
      by = y + dy * r,
      cabin = add(
        Body.rectangle(bx, by + 13 * unit, 37 * unit, 29 * unit, {
          density: 0.6,
        }),
        colors[i],
        'cabin',
        'candy',
        i,
      );
    if (cabin)
      links.push({
        e: cabin,
        dx: dx * r,
        dy: dy * r + 13 * unit,
        angle: 0,
        upright: true,
        orbitDX: dx * r,
        orbitDY: dy * r,
        drop: 13 * unit,
      });
    const lid = add(
      Body.rectangle(bx, by - 3 * unit, 43 * unit, 5 * unit),
      colors[(i + 3) % 8],
      'canopy',
      'wood',
      i,
    );
    if (lid)
      links.push({
        e: lid,
        dx: dx * r,
        dy: dy * r - 3 * unit,
        angle: 0,
        upright: true,
        orbitDX: dx * r,
        orbitDY: dy * r,
        drop: -3 * unit,
      });
  }
  (game.eggAssemblies ??= []).push({ root, links, group, motor: true });
  const settle = (list) => {
    if (
      Math.abs(game.world.gravityX) < 0.5 &&
      Math.abs(game.world.gravity - 850) < 0.5
    )
      for (const e of list || []) {
        e.body.sleeping = true;
        e.body.sleep = 2;
      }
  };
  settle(
    game.buildToy(
      'train',
      W * 0.79,
      H - 49 * unit,
      Math.min(W * 0.32, 190 * unit),
    ),
  );
  settle(
    game.makeEggToy('mushroom', W * 0.87, H * 0.38, 68 * unit, 2, 0, [
      '#F0B9CD',
      '#FAE0DC',
      '#A7D9D0',
    ]),
  );
  settle(
    game.makeEggToy('flower', W * 0.11, H * 0.26, 70 * unit, 3, 0.12, [
      '#C0ACEA',
      '#EDDFFB',
      '#F3D18F',
    ]),
  );
  for (let i = 0; i < 6; i++) {
    const size = Math.max(9, 14 * unit);
    const e = game.spawn(
      'rubber',
      10 + size * 0.5 + (i % 2) * (size + 2),
      H - 16 - size * 0.5 - Math.floor(i / 2) * (size + 2),
      size,
      'circle',
      { color: colors[i % 8] },
    );
    if (e) settle([e]);
  }
}

export function buildWelcomeStudio(game) {
  const { W, H } = game,
    // Match the assembly boundary so the first step never nudges the village.
    floor = H - 18;
  const unit = Math.min(W / 470, (H - 65) / 330, 1.45);
  const displays = new Map();
  const add = (body, material, color, group, part = '') => {
    const e = game.addRigid(body, material, {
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
  const stand = 'village-stand-' + game.time,
    rotor = 'village-rotor-' + game.time;
  game.villageConnections = new Map([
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
    house = 'village-house-' + game.time;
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
    bridge = 'village-bridge-' + game.time;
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
  const cloud = game.addSoft(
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
  const sky = 'village-sun-' + game.time;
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
    kite = 'village-kite-' + game.time;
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

  const balloon = 'village-balloon-' + game.time,
    ax = W * 0.62,
    ay = H * 0.43;
  const balloonEnvelope = add(
    Body.fromPolygon(
      Array.from({ length: 28 }, (_, n) => {
        const a = (n / 28) * TAU,
          v = Math.sin(a),
          taper = v > 0.3 ? 1 - (v - 0.3) * 0.35 : 1;
        return {
          x: ax + Math.cos(a) * 28 * unit * taper,
          y: ay + v * 35 * unit,
        };
      }),
      { density: 0.16 },
    ),
    'candy',
    '#AF8AE5',
    balloon,
    'balloon',
  );
  if (balloonEnvelope) balloonEnvelope.fragmentDensity = 0.13;
  box(
    ax,
    ay + 66 * unit,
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
      ay + 48 * unit,
      2 * unit,
      22 * unit,
      'wood',
      '#D4E5D9',
      balloon,
      'cord',
    );

  for (const [i, x] of [W * 0.09, W * 0.35, W * 0.63].entries()) {
    const size = 18 * unit;
    const e = game.spawn('rubber', x, floor - size / 2, size, 'circle', {
      color: colors[(i + 2) % colors.length],
      sceneToy: 'village-marble',
      face: false,
    });
    if (e) {
      e.body.sleeping = true;
      e.body.sleep = 2;
    }
  }
  for (const [group, parts] of displays) game.linkAssembly(parts, group);
}

export function buildGlassStudio(game) {
  const { W, H } = game,
    floor = H - 16;
  const radius = Math.min(W * 0.205, 135, (H - 65) * 0.52),
    width = radius * 2;
  const stem = Math.min(H * 0.3, 145),
    spring = floor - stem;
  const group = 'glass-pavilion-' + game.time;
  const displays = new Map();
  const anchor = (body, color, structure = group) => {
    const e = game.addRigid(body, 'glass', {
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
    const e = game.addRigid(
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
      const e = game.spawn(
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
    const pendant = 'glass-pendant-' + i + '-' + game.time;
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
    const e = game.spawn(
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
    game.linkAssembly(parts, structure);
}

export function buildFloatingStudio(game) {
  const { W, H } = game,
    unit = Math.min(W / 430, (H - 65) / 400, 1.4);
  game.sceneLinks = [];
  const moon = game.spawn('jelly', W * 0.5, H * 0.47, 115 * unit, 'circle', {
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
      const e = game.spawn(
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
        game.sceneLinks.push({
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
    const e = game.spawn(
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
}

export function buildClayStudio(game) {
  const { W, H } = game,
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
    const e = game.addSoft(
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
    if (e && (i === 0 || i === 2)) {
      game.actorSpawns ??= [];
      const support = e.soft.nodes
        .filter((node) => Math.abs(node.x - W * px) < r * 0.35)
        .reduce((best, node) => (node.y < best.y ? node : best));
      game.actorSpawns.push({
        x: support.x,
        floor: support.y - support.circle,
      });
    }
  }
  const rollerWidth = Math.min(W * 0.29, 140);
  const e = game.addRigid(
    Body.rectangle(W * 0.5, H - 38, rollerWidth, 20),
    'wood',
    { color: '#EACAA2', detail: 'roller', sceneToy: 'roller', face: false },
  );
  if (e) {
    e.body.sleeping = true;
    e.body.sleep = 2;
  }
  for (const [i, px] of [0.15, 0.85].entries()) {
    const e = game.addSoft(shapePoints(W * px, H * 0.79, r * 0.38, 'star'), {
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
  for (const [shape, px, py, color] of narrow
    ? [
        ['drop', 0.16, 0.55, '#84cfee'],
        ['pillow', 0.84, 0.55, '#f3bf89'],
        ['heart', 0.5, 0.16, '#ef9cbd'],
      ]
    : [
        ['drop', 0.35, 0.79, '#84cfee'],
        ['pillow', 0.65, 0.79, '#f3bf89'],
        ['heart', 0.5, 0.2, '#ef9cbd'],
      ]) {
    const e = game.addSoft(shapePoints(W * px, H * py, r * 0.4, shape), {
      material: 'clay',
      color,
      sceneToy: 'clay',
      clayShape: shape,
    });
    if (e)
      for (const b of e.soft.bodies) {
        b.sleeping = true;
        b.sleep = 2;
      }
  }
  // Hollow, physical cutters can be moved, or tapped to stamp another soft shape.
  for (const [n, shape] of ['star', 'heart'].entries()) {
    const radius = Math.min(20, W * 0.045, H * 0.05),
      points = shapePoints(0, 0, radius, shape).filter((_, n) => n % 2 === 0),
      inner = points.map((p) => ({ x: p.x * 0.7, y: p.y * 0.7 })),
      parts = points.map((p, i) => [
        p,
        points[(i + 1) % points.length],
        inner[(i + 1) % points.length],
        inner[i],
      ]),
      body = Body.compound(W * (n ? 0.78 : 0.22), H - 18 - radius, parts),
      e = game.addRigid(body, 'glass', {
        color: n ? '#eaaacb' : '#8bd8d4',
        sceneToy: 'clay-stamp',
        clayShape: shape,
        face: false,
      });
    if (e) {
      body.sleeping = true;
      body.sleep = 2;
    }
  }
}
