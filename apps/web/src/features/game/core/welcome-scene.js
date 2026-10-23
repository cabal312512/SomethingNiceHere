import { Physics } from './physics.js';
import { oval } from './assembly-geometry.js';

import { playroomPalette as palette } from './playroom-palette.js';

const TAU = Math.PI * 2;

/** All assembled silhouettes are actual pieces; the shared release/link path owns interaction. */
export function buildWelcomeStudio(game) {
  const { W, H } = game,
    top = game.world.ceiling,
    floor = H - 18,
    height = floor - top,
    portrait = W / Math.max(1, height) < 1.1,
    u = Math.min(W / (portrait ? 475 : 650), height / 410),
    displays = new Map(),
    p = palette;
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
    add(Physics.Body.rectangle(x, y, w, h), material, color, group, part);
  const poly = (points, material, color, group, part = '') =>
    add(Physics.Body.fromPolygon(points), material, color, group, part);
  const disk = (x, y, r, material, color, group, part = '') =>
    add(Physics.Body.circle(x, y, r), material, color, group, part);
  const group = (name) => 'village-' + name + '-' + game.time;

  // A broad cream windmill, with a small open doorway under its glass sails.
  const mx = W * 0.17,
    my = floor - 204 * u,
    stand = group('stand'),
    rotor = group('rotor');
  game.villageConnections = new Map([
    [stand, rotor],
    [rotor, stand],
  ]);
  box(mx, floor - 4.5 * u, 82 * u, 9 * u, 'wood', p.wood, stand, 'plinth');
  for (const side of [-1, 1]) {
    box(
      mx + side * 25 * u,
      floor - 47 * u,
      25 * u,
      84 * u,
      'candy',
      p.cream,
      stand,
      'mill-wall',
    );
    box(
      mx + side * 25 * u,
      floor - 55 * u,
      14 * u,
      25 * u,
      'glass',
      p.glass,
      stand,
      'window',
    );
  }
  box(mx, floor - 90 * u, 72 * u, 12 * u, 'wood', p.wood, stand, 'lintel');
  poly(
    [
      { x: mx - 43 * u, y: floor - 96 * u },
      { x: mx, y: floor - 126 * u },
      { x: mx + 43 * u, y: floor - 96 * u },
    ],
    'candy',
    p.mint,
    stand,
    'roof',
  );
  box(mx, floor - 165 * u, 8 * u, 80 * u, 'wood', p.wood, stand, 'stem');
  const hub = disk(mx, my, 10 * u, 'candy', p.honey, rotor, 'hub');
  if (hub) hub.villageRotor = 0.32;
  for (let n = 0; n < 4; n++) {
    const a = (n * TAU) / 4,
      point = (r, t) => ({
        x: mx + Math.cos(a + t) * r * u,
        y: my + Math.sin(a + t) * r * u,
      });
    poly(
      [point(10, -0.2), point(49, -0.48), point(65, -0.07), point(43, 0.3)],
      'glass',
      n % 2 ? p.glass : p.aqua,
      rotor,
      'blade',
    );
  }

  // A low arched footbridge: the deck and its handrail share the same gentle curve.
  const bx = W * 0.475,
    bw = (portrait ? 139 : 150) * u,
    bridge = group('bridge');
  const edge = Array.from({ length: 6 }, (_, n) => ({
      x: bx + ((n - 2.5) * bw) / 5,
      y: floor - (24 + Math.sin((n * Math.PI) / 5) * 16) * u,
    })),
    deck = edge.slice(0, 5).map((a, n) => ({
      x: (a.x + edge[n + 1].x) / 2,
      y: (a.y + edge[n + 1].y) / 2,
    }));
  for (const side of [-1, 1])
    box(
      bx + side * bw * 0.41,
      floor - 16 * u,
      13 * u,
      32 * u,
      'wood',
      p.wood,
      bridge,
      'foot',
    );
  for (const [index, point] of deck.entries()) {
    const a = edge[index],
      b = edge[index + 1];
    poly(
      [
        { x: a.x, y: a.y - 5 * u },
        { x: b.x, y: b.y - 5 * u },
        { x: b.x, y: b.y + 5 * u },
        { x: a.x, y: a.y + 5 * u },
      ],
      'glass',
      p.aqua,
      bridge,
      'slat',
    );
    box(
      point.x,
      point.y - 21 * u,
      4 * u,
      34 * u,
      'wood',
      p.ivory,
      bridge,
      'post',
    );
  }
  for (let n = 0; n < 4; n++) {
    const a = deck[n],
      b = deck[n + 1],
      rail = box(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2 - 38 * u,
        Math.hypot(b.x - a.x, b.y - a.y) + 3 * u,
        4 * u,
        'wood',
        p.mint,
        bridge,
        'rail',
      );
    if (rail) {
      rail.body.angle = Math.atan2(b.y - a.y, b.x - a.x);
      rail.body.sync();
    }
  }
  for (const point of [deck[0], deck[4]])
    disk(point.x, point.y - 39 * u, 4 * u, 'candy', p.honey, bridge, 'finial');

  // A cream cottage with a single warm roof, rather than a rainbow of separate blocks.
  const hx = W * 0.8,
    house = group('house'),
    hw = (portrait ? 136 : 145) * u;
  for (const side of [-1, 1]) {
    box(
      hx + side * hw * 0.3,
      floor - 54 * u,
      hw * 0.27,
      98 * u,
      'candy',
      p.cream,
      house,
      'wall',
    );
    box(
      hx + side * hw * 0.3,
      floor - 63 * u,
      hw * 0.19,
      28 * u,
      'glass',
      p.glass,
      house,
      'window',
    );
    box(
      hx + side * hw * 0.15,
      floor - 48 * u,
      5 * u,
      90 * u,
      'wood',
      p.ivory,
      house,
      'door-frame',
    );
  }
  box(hx, floor - 101 * u, hw * 1.05, 20 * u, 'wood', p.ivory, house, 'lintel');
  poly(
    [
      { x: hx - hw * 0.61, y: floor - 109 * u },
      { x: hx, y: floor - 160 * u },
      { x: hx + hw * 0.61, y: floor - 109 * u },
    ],
    'candy',
    p.coral,
    house,
    'roof',
  );
  disk(hx, floor - 128 * u, 12 * u, 'glass', p.glass, house, 'round-window');
  box(hx, floor - 4 * u, hw * 0.43, 8 * u, 'wood', p.wood, house, 'step');
  box(hx, floor - 112 * u, hw * 1.22, 5 * u, 'wood', p.ivory, house, 'eave');

  // Two small garden beds connect the three larger silhouettes.
  for (const [index, x] of [
    W * (portrait ? 0.3 : 0.315),
    W * (portrait ? 0.64 : 0.635),
  ].entries()) {
    const q = u * (portrait ? 0.55 : 1),
      planter = group('planter-' + index),
      y = floor - 11 * q;
    box(
      x,
      y,
      38 * q,
      20 * q,
      'candy',
      index ? p.cream : p.mint,
      planter,
      'planter',
    );
    box(x, y - 10 * q, 43 * q, 5 * q, 'wood', p.ivory, planter, 'planter-rim');
    for (const side of [-1, 1]) {
      const px = x + side * 9 * q,
        py = floor - (index ? 55 : 48) * q - side * 5 * q;
      box(
        px,
        (py + y - 10 * q) / 2,
        3 * q,
        y - 10 * q - py,
        'wood',
        p.teal,
        planter,
        'stalk',
      );
      const leaf = add(
        oval(px + side * 7 * q, py + (portrait ? 23 : 17) * q, 9 * q, 4 * q),
        'candy',
        p.mint,
        planter,
        'leaf',
      );
      if (leaf) {
        leaf.body.angle = side * 0.45;
        leaf.body.sync();
      }
      for (let n = 0; n < 5; n++) {
        const a = (n * TAU) / 5;
        disk(
          px + Math.cos(a) * 6 * q,
          py + Math.sin(a) * 6 * q,
          4.7 * q,
          'candy',
          index ? p.ivory : p.honey,
          planter,
          'petal',
        );
      }
      disk(
        px,
        py,
        3.5 * q,
        'candy',
        index ? p.honey : p.ivory,
        planter,
        'pollen',
      );
    }
  }

  const cloudRadius = 64 * u,
    cloudY = top + height * (portrait ? 0.2 : 0.17);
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
      x: W * 0.43 + x * cloudRadius,
      y: cloudY + y * cloudRadius,
    })),
    {
      material: 'foam',
      color: '#e4f8fc',
      sceneToy: 'village-cloud',
      clayShape: 'cloud',
    },
  );
  if (cloud)
    for (const body of cloud.soft.bodies) {
      body.sleeping = true;
      body.sleep = 2;
    }

  disk(
    W * 0.14,
    top + height * 0.115,
    25 * u,
    'candy',
    p.honey,
    group('sun'),
    'sun',
  );
  const kx = W * 0.87,
    ky = top + height * 0.16,
    kr = 27 * u,
    kite = group('kite');
  poly(
    [
      { x: kx, y: ky - kr },
      { x: kx + kr * 0.65, y: ky },
      { x: kx, y: ky + kr * 1.15 },
      { x: kx - kr * 0.65, y: ky },
    ],
    'glass',
    p.aqua,
    kite,
    'kite',
  );

  const balloon = group('balloon'),
    ax = W * (portrait ? 0.65 : 0.645),
    ay = top + height * (portrait ? 0.4 : 0.31);
  const envelope = add(
    Physics.Body.fromPolygon(
      Array.from({ length: 28 }, (_, n) => {
        const a = (n / 28) * TAU,
          v = Math.sin(a),
          taper = v > 0.3 ? 1 - (v - 0.3) * 0.35 : 1;
        return { x: ax + Math.cos(a) * 35 * u * taper, y: ay + v * 44 * u };
      }),
      { density: 0.16 },
    ),
    'candy',
    '#88d8c5',
    balloon,
    'balloon',
  );
  if (envelope) envelope.fragmentDensity = 0.13;
  // Wicker stays light enough that the opening's falling basket does not topple the garden.
  add(
    Physics.Body.rectangle(ax, ay + 79 * u, 27 * u, 17 * u, { density: 0.14 }),
    'wood',
    p.wood,
    balloon,
    'basket',
  );
  for (const side of [-1, 1])
    box(
      ax + side * 10 * u,
      ay + 55.75 * u,
      2 * u,
      30.5 * u,
      'wood',
      p.ivory,
      balloon,
      'cord',
    );

  for (const [name, parts] of displays) game.linkAssembly(parts, name);
}
